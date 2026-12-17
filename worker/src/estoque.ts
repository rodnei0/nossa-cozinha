/**
 * Domingo (roteiro, timers, finalizar) e estoque de porções: comer o que a roleta sorteou dá baixa,
 * desfazer devolve.
 */
import { and, asc, desc, eq, gt, gte, inArray } from 'drizzle-orm';
import { dataNoFuso, proximaSegunda, segundaDe, somaDias, somaMeses } from '../../comum/datas.js';
import { duracaoDoRoteiro, lotesDaBaixa, montarRoteiro, porcoesDosBlocos, quemCome, unidadeDaPorcao } from '../../comum/regras.js';
import {
  LOCAIS, MOMENTOS, PESSOAS, UNIDADES_PORCAO,
  type Comida, type ComidaNova, type Domingo, type Equipamento, type Local, type Lote, type PassoDoRoteiro, type PorcaoPrevista,
  type Receita, type UnidadePorcao,
} from '../../comum/tipos.js';
import { Invalido, escolha, listarReceitas } from './cardapio.js';
import { emPedacos, type Db } from './db/index.js';
import { baixas, comidas, porcoes, receitas, roteiro, semanas } from './db/schema.js';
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
  return [...porcoesDosBlocos(semana.blocos)].flatMap(([id, quantidade]) => {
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
    const ids = [...porcoesDosBlocos(semana.blocos).keys()];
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
async function comandosDeBaixa(db: Db, pedidos: Map<number, number>, comidaId: number, agora: Date) {
  const lotes = await lotesDe(db, [...pedidos.keys()]);
  const comandos = [];
  for (const [receitaId, n] of pedidos) {
    const daReceita = lotes.filter((l) => l.receitaId === receitaId);
    for (const b of lotesDaBaixa(daReceita, n)) {
      const lote = daReceita.find((l) => l.id === b.id)!;
      const resta = lote.quantidade - b.quantidade;
      comandos.push(
        db.update(porcoes).set({ quantidade: resta, status: resta > 0 ? 'ativa' : 'acabou' }).where(eq(porcoes.id, b.id)),
        db.insert(baixas).values({ comidaId, porcaoId: b.id, quantidade: b.quantidade, em: agora.toISOString() }),
      );
    }
  }
  return comandos;
}

const ids = (json: string): number[] => {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch { return []; }
};

export function lerComidaNova(corpo: unknown): ComidaNova {
  const c = (corpo ?? {}) as Record<string, unknown>;
  if (!Array.isArray(c.receitas) || !c.receitas.length || c.receitas.length > 8 || !c.receitas.every(Number.isInteger)) {
    throw new Invalido('Escolha o que vai no prato.');
  }
  return {
    momento: escolha(MOMENTOS, c.momento, 'Momento'),
    pessoa: escolha(PESSOAS, c.pessoa ?? 'ambos', 'Pessoa'),
    receitas: [...new Set(c.receitas as number[])],
  };
}

/** Comer o que a roleta sorteou: registra a refeição e dá baixa de uma porção por pessoa de cada receita. */
export async function comer(db: Db, nova: ComidaNova, fuso: string, agora: Date): Promise<Comida> {
  const recs = await listarReceitas(db, nova.receitas, true);
  if (recs.length !== nova.receitas.length) throw new Invalido('Receita não encontrada.');
  const [c] = await db.insert(comidas).values({
    data: dataNoFuso(fuso, agora), momento: nova.momento, pessoa: nova.pessoa, receitas: JSON.stringify(nova.receitas), em: agora.toISOString(),
  }).returning();
  const n = quemCome(nova.pessoa).length;
  const baixa = await comandosDeBaixa(db, new Map(nova.receitas.map((id) => [id, n])), c!.id, agora);
  if (baixa.length) await db.batch(baixa as [never, ...never[]]);
  return (await comidasPor(db, [c!.id]))[0]!;
}

/** Desfazer: devolve ao estoque o que saiu e apaga a refeição. */
export async function desfazerComida(db: Db, id: number): Promise<boolean> {
  const [c] = await db.select({ id: comidas.id }).from(comidas).where(eq(comidas.id, id));
  if (!c) return false;
  const feitas = await db.select({ porcaoId: baixas.porcaoId, quantidade: baixas.quantidade, atual: porcoes.quantidade })
    .from(baixas).innerJoin(porcoes, eq(porcoes.id, baixas.porcaoId)).where(eq(baixas.comidaId, id));
  await db.batch([
    db.delete(baixas).where(eq(baixas.comidaId, id)),
    db.delete(comidas).where(eq(comidas.id, id)),
    ...feitas.map((b) => db.update(porcoes).set({ quantidade: b.atual + b.quantidade, status: 'ativa' }).where(eq(porcoes.id, b.porcaoId))),
  ]);
  return true;
}

async function paraComida(db: Db, linhas: (typeof comidas.$inferSelect)[]): Promise<Comida[]> {
  const todas = [...new Set(linhas.flatMap((l) => ids(l.receitas)))];
  const nomes = new Map((todas.length ? await db.select({ id: receitas.id, nome: receitas.nome }).from(receitas).where(inArray(receitas.id, todas)) : [])
    .map((r) => [r.id, r.nome]));
  return linhas.map((l) => ({
    id: l.id, data: l.data, momento: escolha(MOMENTOS, l.momento, 'Momento'), pessoa: escolha(PESSOAS, l.pessoa, 'Pessoa'),
    receitas: ids(l.receitas).map((receitaId) => ({ receitaId, nome: nomes.get(receitaId) ?? '?' })),
  }));
}

const comidasPor = async (db: Db, lista: number[]) => paraComida(db, await db.select().from(comidas).where(inArray(comidas.id, lista)));

export async function comidasDoDia(db: Db, data: string): Promise<Comida[]> {
  return paraComida(db, await db.select().from(comidas).where(eq(comidas.data, data)).orderBy(asc(comidas.em)));
}

/** Receitas comidas de ontem para cá: a roleta evita repetir a proteína e o lanche de ontem. */
export async function recentes(db: Db, hoje: string): Promise<number[]> {
  const linhas = await db.select({ receitas: comidas.receitas }).from(comidas)
    .where(gte(comidas.data, somaDias(hoje, -1))).orderBy(desc(comidas.em)).limit(6);
  return [...new Set(linhas.flatMap((l) => ids(l.receitas)))];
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
