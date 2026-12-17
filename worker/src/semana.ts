/** Semana por blocos (o que se faz no domingo), roleta da semana e lista de compras. */
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { dataNoFuso, ehSegunda, segundaDe, sequenciaDeDomingos, somaDias } from '../../comum/datas.js';
import {
  BLOCOS_POR_CATEGORIA, categoriaDaReceita, impedimentosDeAprovar, nomeNaLista, porcoesDosBlocos, porcoesSugeridas,
  somarCompras, sortearSemana, sortearTroca, validarBlocos, type Aleatorio,
} from '../../comum/regras.js';
import {
  LACTOSES, LOJAS, NOMES_CATEGORIA, SECOES, STATUS_SEMANA,
  type Bloco, type Hoje, type ItemAvulso, type ItemDeCompra, type Morador, type Semana,
} from '../../comum/tipos.js';
import { Invalido, escolha, listarReceitas } from './cardapio.js';
import { emPedacos, type Db } from './db/index.js';
import { blocos, compras, ingredientes, moradores, porcoes, semanas } from './db/schema.js';
import { comidasDoDia, recentes } from './estoque.js';

/** Limite inicial de refeições "contém lactose" por semana. Depois de criado o morador, vale o do banco. */
export const LIMITE_INICIAL: Record<string, number> = { rodnei: 1 };

/** Porções de um bloco: de 1 a 40. */
const MAX_PORCOES = 40;

export function lerSegunda(v: string | undefined): string {
  if (!v || !ehSegunda(v)) throw new Invalido('A semana é indicada pela data da segunda-feira (AAAA-MM-DD).');
  return v;
}

const textos = (json: string): string[] => {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
};

async function limites(db: Db): Promise<Record<Morador, number | null>> {
  const linhas = await db.select().from(moradores);
  const de = (id: Morador) => {
    const m = linhas.find((l) => l.id === id);
    return m ? m.limiteLactose : (LIMITE_INICIAL[id] ?? null);
  };
  return { rodnei: de('rodnei'), erika: de('erika') };
}

async function blocosDe(db: Db, semanaId: number | undefined): Promise<Bloco[]> {
  if (semanaId === undefined) return [];
  const linhas = await db.select().from(blocos).where(eq(blocos.semanaId, semanaId)).orderBy(asc(blocos.receitaId));
  return linhas.map((b) => ({ receitaId: b.receitaId, porcoes: b.porcoes, fixado: b.fixado }));
}

/** A semana da segunda indicada. Se ainda não existe, volta um rascunho vazio (nada é gravado). */
export async function lerSemana(db: Db, segunda: string): Promise<Semana & { id: number | null }> {
  const [[s], [antes]] = await Promise.all([
    db.select().from(semanas).where(eq(semanas.segunda, segunda)),
    db.select({ id: semanas.id }).from(semanas).where(eq(semanas.segunda, somaDias(segunda, -7))),
  ]);
  const [meus, passados, lim] = await Promise.all([blocosDe(db, s?.id), blocosDe(db, antes?.id), limites(db)]);
  return {
    id: s?.id ?? null,
    segunda,
    status: s ? escolha(STATUS_SEMANA, s.status, 'Status') : 'rascunho',
    aprovadaEm: s?.aprovadaEm ?? null,
    domingoFeitoEm: s?.domingoFeitoEm ?? null,
    blocos: meus,
    receitas: await listarReceitas(db, meus.map((b) => b.receitaId), true),
    limites: lim,
    semanaPassada: passados.map((b) => b.receitaId),
  };
}

/** Tira o `id` interno antes de mandar para a tela. */
export const publica = ({ id: _id, ...s }: Semana & { id: number | null }): Semana => s;

async function garantirSemana(db: Db, segunda: string): Promise<number> {
  await db.insert(semanas).values({ segunda }).onConflictDoNothing();
  const [s] = await db.select({ id: semanas.id }).from(semanas).where(eq(semanas.segunda, segunda));
  return s!.id;
}

const soRascunho = (s: { status: string }) => {
  if (s.status !== 'rascunho') throw new Invalido('O cardápio desta semana já foi aprovado. Reabra para mudar.');
};

/** Porções no congelador por receita (o sorteio pula o que já tem bastante). */
async function estoquePorReceita(db: Db): Promise<Map<number, number>> {
  const linhas = await db.select({ receitaId: porcoes.receitaId, quantidade: porcoes.quantidade }).from(porcoes)
    .where(and(eq(porcoes.status, 'ativa'), eq(porcoes.local, 'congelador')));
  const m = new Map<number, number>();
  for (const l of linhas) m.set(l.receitaId, (m.get(l.receitaId) ?? 0) + l.quantidade);
  return m;
}

/** Grava a lista de blocos da semana inteira de uma vez. */
async function gravarBlocos(db: Db, semanaId: number, lista: Bloco[]): Promise<void> {
  await db.batch([
    db.delete(blocos).where(eq(blocos.semanaId, semanaId)),
    ...emPedacos(lista.map((b) => ({ semanaId, ...b })), blocos).map((p) => db.insert(blocos).values(p)),
  ]);
}

/** "Gerar semana": a roleta sorteia os blocos que não estão fixados. */
export async function gerarSemana(db: Db, segunda: string, aleatorio: Aleatorio = Math.random): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const [todas, estoque] = await Promise.all([listarReceitas(db), estoquePorReceita(db)]);
  const lista = sortearSemana({ receitas: todas, atuais: s.blocos, semanaPassada: s.semanaPassada, estoque }, aleatorio);
  await gravarBlocos(db, s.id ?? await garantirSemana(db, segunda), lista);
  return publica(await lerSemana(db, segunda));
}

/** Troca um bloco por outro da mesma categoria, sorteado. As porções ficam. */
export async function trocarBloco(db: Db, segunda: string, receitaId: number, aleatorio: Aleatorio = Math.random): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const bloco = s.blocos.find((b) => b.receitaId === receitaId);
  if (!bloco || s.id === null) throw new Invalido('Esse bloco não está na semana.');
  const todas = await listarReceitas(db, undefined);
  const daSemana = s.receitas.filter((r) => !todas.some((t) => t.id === r.id));
  const novo = sortearTroca(receitaId, { receitas: [...todas, ...daSemana], atuais: s.blocos, semanaPassada: s.semanaPassada }, aleatorio);
  if (novo === null) throw new Invalido('Não há outra receita dessa categoria para trocar.');
  await gravarBlocos(db, s.id, s.blocos.map((b) => (b.receitaId === receitaId ? { receitaId: novo, porcoes: b.porcoes, fixado: false } : b)));
  return publica(await lerSemana(db, segunda));
}

export function lerBlocoNovo(corpo: unknown): { receitaId: number; porcoes: number | null } {
  const c = (corpo ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(c.receitaId)) throw new Invalido('Receita inválida.');
  const p = c.porcoes;
  if (p !== undefined && p !== null && !(Number.isInteger(p) && (p as number) >= 1 && (p as number) <= MAX_PORCOES)) {
    throw new Invalido(`As porções vão de 1 a ${MAX_PORCOES}.`);
  }
  return { receitaId: c.receitaId as number, porcoes: (p as number | null | undefined) ?? null };
}

/**
 * Põe um bloco na semana (ou muda as porções de um que já está). Sem porções, usa as sugeridas.
 * Recusa o que a semana não comporta: receita sem categoria, bloqueada, arquivada ou categoria cheia.
 */
export async function salvarBloco(db: Db, segunda: string, novo: { receitaId: number; porcoes: number | null }): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const [r] = await listarReceitas(db, [novo.receitaId], true);
  if (!r) throw new Invalido('Receita não encontrada.');
  const categoria = categoriaDaReceita(r);
  if (!categoria) throw new Invalido(`"${r.nome}" é ingrediente de outras receitas, não um bloco da semana.`);
  if (r.arquivada) throw new Invalido(`"${r.nome}" foi arquivada.`);
  if (r.itens.some((i) => i.bloqueado)) throw new Invalido(`"${r.nome}" leva um ingrediente bloqueado.`);
  const existente = s.blocos.find((b) => b.receitaId === r.id);
  const daCategoria = s.blocos.filter((b) => {
    const x = s.receitas.find((y) => y.id === b.receitaId);
    return x && categoriaDaReceita(x) === categoria;
  });
  if (!existente && daCategoria.length >= BLOCOS_POR_CATEGORIA[categoria].max) {
    throw new Invalido(`Já tem ${daCategoria.length} em ${NOMES_CATEGORIA[categoria].toLowerCase()}. Tire um antes.`);
  }
  const porcoes = novo.porcoes ?? existente?.porcoes ?? porcoesSugeridas(categoria, daCategoria.length + 1);
  const semanaId = s.id ?? await garantirSemana(db, segunda);
  await db.insert(blocos).values({ semanaId, receitaId: r.id, porcoes, fixado: existente?.fixado ?? false })
    .onConflictDoUpdate({ target: [blocos.semanaId, blocos.receitaId], set: { porcoes } });
  return publica(await lerSemana(db, segunda));
}

export async function tirarBloco(db: Db, segunda: string, receitaId: number): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  if (s.id !== null) await db.delete(blocos).where(and(eq(blocos.semanaId, s.id), eq(blocos.receitaId, receitaId)));
  return publica(await lerSemana(db, segunda));
}

/** Fixar: "Gerar semana" não troca o bloco. */
export async function fixarBloco(db: Db, segunda: string, receitaId: number, fixado: boolean): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const r = s.id === null ? [] : await db.update(blocos).set({ fixado })
    .where(and(eq(blocos.semanaId, s.id), eq(blocos.receitaId, receitaId))).returning({ id: blocos.receitaId });
  if (!r.length) throw new Invalido('Esse bloco não está na semana.');
  return publica(await lerSemana(db, segunda));
}

/**
 * Aprovar: confere as regras e gera a lista de compras dos blocos × porções.
 * Itens que já estavam marcados como comprados continuam marcados; os avulsos ficam.
 */
export async function aprovarSemana(db: Db, segunda: string, agora: Date): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const impedimentos = impedimentosDeAprovar(s.blocos, validarBlocos(s.blocos, s.receitas, s.semanaPassada, s.limites));
  if (impedimentos.length || s.id === null) throw new Invalido(impedimentos[0] ?? 'Gere ou monte a semana antes de aprovar.');
  const todos = await db.select().from(ingredientes);
  const linhas = somarCompras(porcoesDosBlocos(s.blocos), s.receitas, todos.map((i) => ({
    id: i.id, nome: i.nome, secao: escolha(SECOES, i.secao, 'Seção'), loja: escolha(LOJAS, i.loja, 'Loja'), lactose: escolha(LACTOSES, i.lactose, 'Lactose'),
  })));
  const antigas = await db.select().from(compras).where(and(eq(compras.semanaId, s.id), isNotNull(compras.ingredienteId)));
  const jaComprado = new Set(antigas.filter((a) => a.comprado).map((a) => `${a.ingredienteId}|${a.unidade ?? ''}|${a.zeroLactose}`));
  const semanaId = s.id;
  const comandos = [
    db.update(semanas).set({ status: 'aprovada', aprovadaEm: agora.toISOString() }).where(eq(semanas.id, semanaId)),
    db.delete(compras).where(and(eq(compras.semanaId, semanaId), isNotNull(compras.ingredienteId))),
  ] as const;
  const novas = linhas.map((l) => ({
    semanaId, ingredienteId: l.ingredienteId, quantidade: l.quantidade, unidade: l.unidade, secao: l.secao, loja: l.loja,
    zeroLactose: l.zeroLactose, receitas: JSON.stringify(l.receitas),
    comprado: jaComprado.has(`${l.ingredienteId}|${l.unidade ?? ''}|${l.zeroLactose}`),
  }));
  await db.batch([...comandos, ...emPedacos(novas, compras).map((p) => db.insert(compras).values(p))]);
  return publica(await lerSemana(db, segunda));
}

/** Volta a semana aprovada para rascunho. A lista fica até a próxima aprovação, que a refaz. */
export async function reabrirSemana(db: Db, segunda: string): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  if (s.status !== 'aprovada' || s.id === null) throw new Invalido('Só dá para reabrir um cardápio aprovado e ainda não preparado.');
  await db.update(semanas).set({ status: 'rascunho', aprovadaEm: null }).where(eq(semanas.id, s.id));
  return publica(await lerSemana(db, segunda));
}

/* ---------- compras ---------- */

export async function listarCompras(db: Db, segunda: string): Promise<ItemDeCompra[]> {
  const [s] = await db.select({ id: semanas.id }).from(semanas).where(eq(semanas.segunda, segunda));
  if (!s) return [];
  const linhas = await db.select({ c: compras, nome: ingredientes.nome }).from(compras)
    .leftJoin(ingredientes, eq(ingredientes.id, compras.ingredienteId))
    .where(eq(compras.semanaId, s.id)).orderBy(asc(compras.id));
  return linhas.map(({ c, nome }) => ({
    id: c.id,
    ingredienteId: c.ingredienteId,
    nome: c.ingredienteId !== null ? nomeNaLista(nome ?? '?', c.zeroLactose) : (c.texto ?? ''),
    quantidade: c.quantidade,
    unidade: c.unidade,
    secao: escolha(SECOES, c.secao, 'Seção'),
    loja: escolha(LOJAS, c.loja, 'Loja'),
    zeroLactose: c.zeroLactose,
    comprado: c.comprado,
    receitas: textos(c.receitas),
    avulso: c.ingredienteId === null,
  })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function lerAvulso(corpo: unknown): ItemAvulso {
  const c = (corpo ?? {}) as Record<string, unknown>;
  if (typeof c.texto !== 'string' || !c.texto.trim()) throw new Invalido('Escreva o item.');
  const texto = c.texto.trim().replace(/\s+/g, ' ');
  if (texto.length > 60) throw new Invalido('O item pode ter até 60 letras.');
  return {
    texto,
    loja: escolha(LOJAS, c.loja ?? 'supermercado', 'Loja'),
    secao: escolha(SECOES, c.secao ?? 'outros', 'Seção'),
  };
}

export async function criarAvulso(db: Db, segunda: string, item: ItemAvulso): Promise<ItemDeCompra> {
  const semanaId = await garantirSemana(db, segunda);
  const [c] = await db.insert(compras).values({ semanaId, texto: item.texto, loja: item.loja, secao: item.secao }).returning();
  return (await listarCompras(db, segunda)).find((x) => x.id === c!.id)!;
}

export async function marcarComprado(db: Db, id: number, comprado: boolean): Promise<boolean> {
  const r = await db.update(compras).set({ comprado }).where(eq(compras.id, id)).returning({ id: compras.id });
  return r.length > 0;
}

/** Só item avulso sai da lista; os do cardápio mudam pelo cardápio. */
export async function apagarAvulso(db: Db, id: number): Promise<boolean> {
  const r = await db.delete(compras).where(and(eq(compras.id, id), isNull(compras.ingredienteId))).returning({ id: compras.id });
  return r.length > 0;
}

/* ---------- dia a dia ---------- */

export async function lerHoje(db: Db, fuso: string, agora: Date): Promise<Hoje> {
  const data = dataNoFuso(fuso, agora);
  const [semana, feitas, comidas, ultimas] = await Promise.all([
    lerSemana(db, segundaDe(data)),
    db.select({ segunda: semanas.segunda }).from(semanas).where(isNotNull(semanas.domingoFeitoEm)),
    comidasDoDia(db, data),
    recentes(db, data),
  ]);
  return { data, semana: publica(semana), sequencia: sequenciaDeDomingos(feitas.map((f) => f.segunda), data), comidas, recentes: ultimas };
}
