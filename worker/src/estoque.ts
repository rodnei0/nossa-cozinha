/**
 * Domingo (roteiro, timers, finalizar) e estoque de porções: baixa ao comer, aviso de descongelar,
 * montar refeição com o que tem.
 */
import { and, asc, eq, gt, inArray, isNull } from 'drizzle-orm';
import { dataNoFuso, diaDaGrade, proximaSegunda, segundaDe, somaDias, somaMeses } from '../../comum/datas.js';
import {
  PAPEIS_DA_MONTAGEM, duracaoDoRoteiro, lotesDaBaixa, montagemPossivel, montarRoteiro, porcoesDaSemana, quemCome, unidadeDaPorcao,
} from '../../comum/regras.js';
import {
  LOCAIS, UNIDADES_PORCAO,
  type Descongelar, type Domingo, type Equipamento, type Local, type Lote, type PassoDoRoteiro, type PorcaoPrevista,
  type Receita, type UnidadePorcao,
} from '../../comum/tipos.js';
import { Invalido, escolha, listarReceitas } from './cardapio.js';
import { emPedacos, type Db } from './db/index.js';
import { baixas, porcoes, receitas, refeicoes, roteiro, semanas } from './db/schema.js';
import { lerSemana } from './semana.js';

/* ---------- domingo ---------- */

/** A semana do domingo de hoje: a próxima; se ela não foi aprovada, a atual ainda não preparada. */
export async function segundaDoDomingo(db: Db, fuso: string, agora: Date): Promise<string> {
  const hoje = dataNoFuso(fuso, agora);
  const proxima = proximaSegunda(hoje);
  const atual = segundaDe(hoje);
  const linhas = await db.select({ segunda: semanas.segunda, status: semanas.status }).from(semanas)
    .where(inArray(semanas.segunda, [proxima, atual]));
  const de = (s: string) => linhas.find((l) => l.segunda === s)?.status;
  if (de(proxima) && de(proxima) !== 'rascunho') return proxima;
  if (de(atual) === 'aprovada') return atual;
  return proxima;
}

function previstas(semana: Awaited<ReturnType<typeof lerSemana>>): PorcaoPrevista[] {
  const porId = new Map(semana.receitas.map((r) => [r.id, r]));
  return [...porcoesDaSemana(semana.refeicoes, semana.doceReceitaId)].flatMap(([id, quantidade]) => {
    const r = porId.get(id);
    if (!r) return [];
    return [{ receitaId: id, nome: r.nome, quantidade, unidade: unidadeDaPorcao(r), local: localDe(r) }];
  });
}

/** O que não congela vai para a geladeira. */
const localDe = (r: Pick<Receita, 'congela'>): Local => (r.congela === 'nao' ? 'geladeira' : 'congelador');

export async function lerDomingo(db: Db, segunda: string): Promise<Domingo> {
  const semana = await lerSemana(db, segunda);
  if (semana.id === null || semana.status === 'rascunho') {
    return { segunda, status: semana.status, domingoFeitoEm: null, passos: [], porcoes: [], minutosPrevistos: 0 };
  }
  let linhas = await db.select().from(roteiro).where(eq(roteiro.semanaId, semana.id)).orderBy(asc(roteiro.posicao));
  if (!linhas.length && semana.status === 'aprovada') {
    // Primeira vez: monta o roteiro com os passos das receitas da semana.
    const ids = [...porcoesDaSemana(semana.refeicoes, semana.doceReceitaId).keys()];
    const recs = await listarReceitas(db, ids, true);
    const ordem = montarRoteiro(recs.flatMap((r) => r.passos.map((p, i) => ({
      receitaId: r.id, ordem: i, equipamento: p.equipamento, minutos: p.minutos, podeParalelo: p.podeParalelo,
    }))));
    const texto = new Map(recs.flatMap((r) => r.passos.map((p, i) => [`${r.id}:${i}`, p.texto] as const)));
    const novas = ordem.map((x, posicao) => ({
      semanaId: semana.id!, posicao, receitaId: x.passo.receitaId, texto: texto.get(`${x.passo.receitaId}:${x.passo.ordem}`)!,
      equipamento: x.passo.equipamento, minutos: x.passo.minutos, podeParalelo: x.passo.podeParalelo,
    }));
    if (novas.length) {
      // Dois celulares abrindo juntos: o índice único (semana, posição) impede roteiro duplicado.
      await db.batch(emPedacos(novas, roteiro).map((p) => db.insert(roteiro).values(p).onConflictDoNothing()) as [never, ...never[]]);
      linhas = await db.select().from(roteiro).where(eq(roteiro.semanaId, semana.id)).orderBy(asc(roteiro.posicao));
    }
  }
  const nomes = new Map(semana.receitas.map((r) => [r.id, r.nome]));
  const passos: PassoDoRoteiro[] = linhas.map((l) => ({
    id: l.id, posicao: l.posicao, receitaId: l.receitaId, receita: nomes.get(l.receitaId) ?? '', texto: l.texto,
    equipamento: l.equipamento as Equipamento, minutos: l.minutos, podeParalelo: l.podeParalelo,
    inicioEm: l.inicioEm, fimEm: l.fimEm, feitoEm: l.feitoEm,
  }));
  return {
    segunda, status: semana.status, domingoFeitoEm: semana.domingoFeitoEm, passos, porcoes: previstas(semana),
    minutosPrevistos: duracaoDoRoteiro(montarRoteiro(passos.map((p) => ({ ...p, ordem: p.posicao })))),
  };
}

async function passoEditavel(db: Db, id: number) {
  const [p] = await db.select({ id: roteiro.id, minutos: roteiro.minutos, status: semanas.status })
    .from(roteiro).innerJoin(semanas, eq(semanas.id, roteiro.semanaId)).where(eq(roteiro.id, id));
  if (!p) return null;
  if (p.status !== 'aprovada') throw new Invalido('Este domingo já foi finalizado.');
  return p;
}

/** Inicia (ou zera) o timer do passo. */
export async function iniciarPasso(db: Db, id: number, agora: Date, iniciar: boolean): Promise<boolean> {
  const p = await passoEditavel(db, id);
  if (!p) return false;
  await db.update(roteiro).set(iniciar
    ? { inicioEm: agora.toISOString(), fimEm: new Date(agora.getTime() + p.minutos * 60_000).toISOString() }
    : { inicioEm: null, fimEm: null }).where(eq(roteiro.id, id));
  return true;
}

export async function concluirPasso(db: Db, id: number, agora: Date, feito: boolean): Promise<boolean> {
  if (!(await passoEditavel(db, id))) return false;
  await db.update(roteiro).set({ feitoEm: feito ? agora.toISOString() : null }).where(eq(roteiro.id, id));
  return true;
}

/** Finalizar: marca o domingo (conta na sequência) e põe as porções no estoque, tudo junto. */
export async function finalizarDomingo(db: Db, segunda: string, fuso: string, agora: Date): Promise<Domingo> {
  const semana = await lerSemana(db, segunda);
  if (semana.id === null || semana.status !== 'aprovada') {
    throw new Invalido(semana.status === 'preparada' ? 'Este domingo já foi finalizado.' : 'Aprove o cardápio da semana antes do domingo.');
  }
  const hoje = dataNoFuso(fuso, agora);
  const porId = new Map(semana.receitas.map((r) => [r.id, r]));
  const lotes = previstas(semana).map((p) => {
    const r = porId.get(p.receitaId)!;
    return {
      receitaId: p.receitaId, semanaId: semana.id, quantidade: p.quantidade, unidade: p.unidade, feitaEm: hoje, local: p.local,
      // Prazo só do guia (prazo_meses da receita); sem prazo, fica em branco.
      venceEm: p.local === 'congelador' && r.prazoMeses ? somaMeses(hoje, r.prazoMeses) : null,
    };
  });
  const r = await db.batch([
    db.update(semanas).set({ status: 'preparada', domingoFeitoEm: agora.toISOString() })
      .where(and(eq(semanas.id, semana.id), eq(semanas.status, 'aprovada'))).returning({ id: semanas.id }),
    ...emPedacos(lotes, porcoes).map((p) => db.insert(porcoes).values(p)),
  ]);
  if (!(r[0] as unknown[]).length) throw new Invalido('Este domingo já foi finalizado.');
  return lerDomingo(db, segunda);
}

/* ---------- estoque ---------- */

export async function listarEstoque(db: Db): Promise<Lote[]> {
  const linhas = await db.select({
    id: porcoes.id, receitaId: porcoes.receitaId, nome: receitas.nome, tipo: receitas.tipo, papel: receitas.papel,
    finalizacao: receitas.finalizacao, congelaNota: receitas.congelaNota, quantidade: porcoes.quantidade, unidade: porcoes.unidade,
    feitaEm: porcoes.feitaEm, venceEm: porcoes.venceEm, local: porcoes.local,
  }).from(porcoes).innerJoin(receitas, eq(receitas.id, porcoes.receitaId))
    .where(gt(porcoes.quantidade, 0)).orderBy(asc(porcoes.feitaEm), asc(porcoes.id));
  return linhas as Lote[];
}

/** Lotes com porção de cada receita, para escolher de onde sai a baixa. */
async function lotesDe(db: Db, ids: number[]) {
  if (!ids.length) return [];
  return db.select({ id: porcoes.id, receitaId: porcoes.receitaId, quantidade: porcoes.quantidade, venceEm: porcoes.venceEm, feitaEm: porcoes.feitaEm })
    .from(porcoes).where(and(inArray(porcoes.receitaId, ids), gt(porcoes.quantidade, 0)));
}

/** Comandos de baixa (diminui o lote e registra de onde saiu) para `pedidos` = receita → quantidade. */
async function comandosDeBaixa(db: Db, pedidos: Map<number, number>, refeicaoId: number | null, agora: Date) {
  const lotes = await lotesDe(db, [...pedidos.keys()]);
  const comandos = [];
  for (const [receitaId, n] of pedidos) {
    const daReceita = lotes.filter((l) => l.receitaId === receitaId);
    for (const b of lotesDaBaixa(daReceita, n)) {
      const lote = daReceita.find((l) => l.id === b.id)!;
      const resta = lote.quantidade - b.quantidade;
      comandos.push(
        db.update(porcoes).set({ quantidade: resta, status: resta > 0 ? 'ativa' : 'acabou' }).where(eq(porcoes.id, b.id)),
        db.insert(baixas).values({ refeicaoId, porcaoId: b.id, quantidade: b.quantidade, em: agora.toISOString() }),
      );
    }
  }
  return comandos;
}

/**
 * Marcar como comido dá baixa de uma porção por pessoa de cada receita da refeição; desmarcar
 * devolve o que saiu. Refeição sem estoque só fica marcada.
 */
export async function marcarComida(db: Db, id: number, comida: boolean, agora: Date): Promise<boolean> {
  const [r] = await db.select().from(refeicoes).where(eq(refeicoes.id, id));
  if (!r) return false;
  if (!!r.comidaEm === comida) return true;
  if (comida) {
    const n = quemCome(r.pessoa as never).length;
    const ids = [r.receitaId, ...(JSON.parse(r.acompanhamentos) as number[])].filter((x): x is number => x !== null);
    const baixa = await comandosDeBaixa(db, new Map(ids.map((x) => [x, n])), id, agora);
    await db.batch([db.update(refeicoes).set({ comidaEm: agora.toISOString() }).where(and(eq(refeicoes.id, id), isNull(refeicoes.comidaEm))), ...baixa]);
  } else {
    const feitas = await db.select({ id: baixas.id, porcaoId: baixas.porcaoId, quantidade: baixas.quantidade, atual: porcoes.quantidade })
      .from(baixas).innerJoin(porcoes, eq(porcoes.id, baixas.porcaoId)).where(eq(baixas.refeicaoId, id));
    await db.batch([
      db.update(refeicoes).set({ comidaEm: null }).where(eq(refeicoes.id, id)),
      ...feitas.map((b) => db.update(porcoes).set({ quantidade: b.atual + b.quantidade, status: 'ativa' }).where(eq(porcoes.id, b.porcaoId))),
      db.delete(baixas).where(eq(baixas.refeicaoId, id)),
    ]);
  }
  return true;
}

/** Ajustar a quantidade de um lote (contagem na mão). */
export async function ajustarLote(db: Db, id: number, quantidade: unknown): Promise<boolean> {
  if (!Number.isInteger(quantidade) || (quantidade as number) < 0 || (quantidade as number) > 200) throw new Invalido('Quantidade inválida.');
  const q = quantidade as number;
  const r = await db.update(porcoes).set({ quantidade: q, status: q > 0 ? 'ativa' : 'acabou' }).where(eq(porcoes.id, id)).returning({ id: porcoes.id });
  return r.length > 0;
}

/** Pôr no estoque o que foi feito fora do domingo. */
export async function adicionarLote(db: Db, corpo: unknown, fuso: string, agora: Date): Promise<Lote[]> {
  const c = (corpo ?? {}) as Record<string, unknown>;
  const receitaId = Number(c.receitaId);
  const quantidade = Number(c.quantidade);
  if (!Number.isInteger(receitaId) || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 200) throw new Invalido('Diga a receita e quantas porções (1 a 200).');
  const [r] = await listarReceitas(db, [receitaId]);
  if (!r) throw new Invalido('Receita não encontrada.');
  const hoje = dataNoFuso(fuso, agora);
  const local = c.local === undefined ? localDe(r) : escolha(LOCAIS, c.local, 'Local');
  const unidade: UnidadePorcao = c.unidade === undefined ? unidadeDaPorcao(r) : escolha(UNIDADES_PORCAO, c.unidade, 'Unidade');
  await db.insert(porcoes).values({
    receitaId, quantidade, unidade, local, feitaEm: hoje,
    venceEm: local === 'congelador' && r.prazoMeses ? somaMeses(hoje, r.prazoMeses) : null,
  });
  return listarEstoque(db);
}

/** Montar refeição com o que tem: uma porção por pessoa de cada base escolhida. */
export async function montarComEstoque(db: Db, corpo: unknown, agora: Date): Promise<Lote[]> {
  const c = (corpo ?? {}) as { receitas?: unknown; pessoas?: unknown };
  const pessoas = Number(c.pessoas);
  if (pessoas !== 1 && pessoas !== 2) throw new Invalido('A refeição é para 1 ou 2 pessoas.');
  if (!Array.isArray(c.receitas) || !c.receitas.every(Number.isInteger)) throw new Invalido('Escolha as porções.');
  const ids = [...new Set(c.receitas as number[])];
  const estoque = await listarEstoque(db);
  const { opcoes } = montagemPossivel(estoque, pessoas);
  const papelDe = new Map(estoque.map((l) => [l.receitaId, l.papel]));
  const usados = PAPEIS_DA_MONTAGEM.map((p) => ids.filter((id) => papelDe.get(id) === p));
  if (ids.length !== PAPEIS_DA_MONTAGEM.length || usados.some((u) => u.length !== 1)) {
    throw new Invalido('O almoço montado leva um de cada: arroz, feijão ou lentilha, proteína e legume.');
  }
  for (const [i, p] of PAPEIS_DA_MONTAGEM.entries()) {
    if (!opcoes[p].some((o) => o.receitaId === usados[i]![0])) throw new Invalido('Não há porções suficientes de uma das bases.');
  }
  const comandos = await comandosDeBaixa(db, new Map(ids.map((id) => [id, pessoas])), null, agora);
  await db.batch(comandos as [never, ...never[]]);
  return listarEstoque(db);
}

/** Para as refeições de amanhã (segunda a sexta): o que está no congelador e sai hoje à noite. */
export async function paraDescongelar(db: Db, hoje: string): Promise<Descongelar[]> {
  const amanha = somaDias(hoje, 1);
  const dia = diaDaGrade(amanha);
  if (!dia) return [];
  const semana = await lerSemana(db, segundaDe(amanha));
  if (semana.status !== 'aprovada' && semana.status !== 'preparada') return [];
  const pedidos = porcoesDaSemana(semana.refeicoes.filter((r) => r.dia === dia && !r.comidaEm), null);
  if (!pedidos.size) return [];
  const estoque = (await listarEstoque(db)).filter((l) => l.local === 'congelador' && pedidos.has(l.receitaId));
  const saida = new Map<number, Descongelar>();
  for (const l of estoque) {
    const x = saida.get(l.receitaId) ?? { receitaId: l.receitaId, nome: l.nome, quantidade: 0, unidade: l.unidade };
    x.quantidade = Math.min(pedidos.get(l.receitaId)!, x.quantidade + l.quantidade);
    saida.set(l.receitaId, x);
  }
  return [...saida.values()];
}

