/** Semana de cardápio, refeições e lista de compras: leitura, regras e gravação. */
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { dataNoFuso, ehSegunda, segundaDe, sequenciaDeDomingos } from '../../comum/datas.js';
import {
  errosNovos, impedimentosDeAprovar, nomeNaLista, somarCompras, validarSemana,
  type EntradaDaSemana, type RefeicaoDaRegra,
} from '../../comum/regras.js';
import {
  DIAS, LACTOSES, LOJAS, MOMENTOS, PESSOAS, SECOES, STATUS_SEMANA,
  type Dia, type Hoje, type ItemAvulso, type ItemDeCompra, type Morador, type RefeicaoDaSemana, type RefeicaoNova, type Semana,
} from '../../comum/tipos.js';
import { Invalido, escolha, listarReceitas } from './cardapio.js';
import { emPedacos, type Db } from './db/index.js';
import { compras, ingredientes, moradores, refeicoes, semanas } from './db/schema.js';

/** Limite inicial de refeições "contém lactose" por semana. Depois de criado o morador, vale o do banco. */
export const LIMITE_INICIAL: Record<string, number> = { rodnei: 1 };

export function lerSegunda(v: string | undefined): string {
  if (!v || !ehSegunda(v)) throw new Invalido('A semana é indicada pela data da segunda-feira (AAAA-MM-DD).');
  return v;
}

const lista = (json: string): number[] => {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch { return []; }
};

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

const paraRefeicao = (r: typeof refeicoes.$inferSelect): RefeicaoDaSemana => ({
  id: r.id,
  dia: r.dia as Dia,
  momento: escolha(MOMENTOS, r.momento, 'Momento'),
  pessoa: escolha(PESSOAS, r.pessoa, 'Pessoa'),
  receitaId: r.receitaId,
  acompanhamentos: lista(r.acompanhamentos),
  fixada: r.fixada,
  comidaEm: r.comidaEm,
});

const idsUsados = (refs: RefeicaoDaRegra[], doce: number | null): number[] =>
  [...new Set([...refs.flatMap((r) => [r.receitaId, ...r.acompanhamentos]), doce].filter((x): x is number => x !== null))];

/** A semana da segunda indicada. Se ainda não existe, volta um rascunho vazio (nada é gravado). */
export async function lerSemana(db: Db, segunda: string): Promise<Semana & { id: number | null }> {
  const [s] = await db.select().from(semanas).where(eq(semanas.segunda, segunda));
  const refs = s
    ? (await db.select().from(refeicoes).where(eq(refeicoes.semanaId, s.id)).orderBy(asc(refeicoes.dia), asc(refeicoes.momento))).map(paraRefeicao)
    : [];
  const doce = s?.doceReceitaId ?? null;
  const [receitasUsadas, lim] = await Promise.all([listarReceitas(db, idsUsados(refs, doce), true), limites(db)]);
  return {
    id: s?.id ?? null,
    segunda,
    status: s ? escolha(STATUS_SEMANA, s.status, 'Status') : 'rascunho',
    doceReceitaId: doce,
    aprovadaEm: s?.aprovadaEm ?? null,
    domingoFeitoEm: s?.domingoFeitoEm ?? null,
    refeicoes: refs,
    receitas: receitasUsadas,
    limites: lim,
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

/** Confere as regras com a mudança aplicada. Só recusa erros que a mudança criou. */
async function conferir(db: Db, antes: Semana, depois: Pick<EntradaDaSemana, 'refeicoes' | 'doceReceitaId'>): Promise<void> {
  const receitasDepois = await listarReceitas(db, idsUsados(depois.refeicoes, depois.doceReceitaId), true);
  const ids = new Set(receitasDepois.map((r) => r.id));
  if (idsUsados(depois.refeicoes, depois.doceReceitaId).some((id) => !ids.has(id))) throw new Invalido('Receita não encontrada.');
  const p0 = validarSemana({ refeicoes: antes.refeicoes, doceReceitaId: antes.doceReceitaId, receitas: antes.receitas, limites: antes.limites });
  const p1 = validarSemana({ ...depois, receitas: receitasDepois, limites: antes.limites });
  const novos = errosNovos(p0, p1);
  if (novos.length) throw new Invalido(novos[0]!.mensagem);
}

export function lerRefeicaoNova(corpo: unknown): RefeicaoNova {
  const c = (corpo ?? {}) as Record<string, unknown>;
  if (!DIAS.includes(c.dia as Dia)) throw new Invalido('Dia inválido.');
  const receitaId = c.receitaId === null || c.receitaId === undefined ? null : c.receitaId;
  if (receitaId !== null && !Number.isInteger(receitaId)) throw new Invalido('Receita inválida.');
  const acomp = c.acompanhamentos ?? [];
  if (!Array.isArray(acomp) || acomp.length > 8 || !acomp.every((x) => Number.isInteger(x))) throw new Invalido('Acompanhamentos inválidos.');
  if (new Set(acomp).size !== acomp.length) throw new Invalido('Um acompanhamento está repetido.');
  return {
    dia: c.dia as Dia,
    momento: escolha(MOMENTOS, c.momento, 'Momento'),
    pessoa: escolha(PESSOAS, c.pessoa, 'Pessoa'),
    receitaId: receitaId as number | null,
    acompanhamentos: acomp as number[],
  };
}

/**
 * Põe a refeição na célula. "Os dois" substitui o que havia na célula; para uma pessoa só,
 * a outra fica com o que já tinha (se era "os dois", passa a ser só dela).
 */
export async function salvarRefeicao(db: Db, segunda: string, nova: RefeicaoNova): Promise<Semana> {
  const antes = await lerSemana(db, segunda);
  soRascunho(antes);
  const mesmaCelula = (r: RefeicaoDaRegra) => r.dia === nova.dia && r.momento === nova.momento;
  const daCelula = antes.refeicoes.filter(mesmaCelula);
  // Mesmo prato de antes: mantém fixada e "comida".
  const anterior = daCelula.find((r) => r.pessoa === nova.pessoa && r.receitaId === nova.receitaId);
  const celula: (RefeicaoNova & { fixada: boolean; comidaEm: string | null })[] = [
    { ...nova, fixada: anterior?.fixada ?? false, comidaEm: anterior?.comidaEm ?? null },
  ];
  if (nova.pessoa !== 'ambos') {
    const outra: Morador = nova.pessoa === 'rodnei' ? 'erika' : 'rodnei';
    const fica = daCelula.find((r) => r.pessoa === outra) ?? daCelula.find((r) => r.pessoa === 'ambos');
    if (fica) celula.push({ ...fica, pessoa: outra });
  }
  const depois = [...antes.refeicoes.filter((r) => !mesmaCelula(r)), ...celula];
  await conferir(db, antes, { refeicoes: depois, doceReceitaId: antes.doceReceitaId });

  const semanaId = antes.id ?? await garantirSemana(db, segunda);
  await db.batch([
    db.delete(refeicoes).where(and(eq(refeicoes.semanaId, semanaId), eq(refeicoes.dia, nova.dia), eq(refeicoes.momento, nova.momento))),
    db.insert(refeicoes).values(celula.map((r) => ({
      semanaId, dia: r.dia, momento: r.momento, pessoa: r.pessoa, receitaId: r.receitaId,
      acompanhamentos: JSON.stringify(r.acompanhamentos), fixada: r.fixada, comidaEm: r.comidaEm,
    }))),
  ]);
  return publica(await lerSemana(db, segunda));
}

/** Esvazia a célula (ou só a parte de uma pessoa). */
export async function tirarRefeicao(db: Db, segunda: string, dia: Dia, momento: string, pessoa: string): Promise<Semana> {
  const antes = await lerSemana(db, segunda);
  soRascunho(antes);
  if (antes.id === null) return publica(antes);
  await db.delete(refeicoes).where(and(
    eq(refeicoes.semanaId, antes.id), eq(refeicoes.dia, dia),
    eq(refeicoes.momento, escolha(MOMENTOS, momento, 'Momento')), eq(refeicoes.pessoa, escolha(PESSOAS, pessoa, 'Pessoa')),
  ));
  return publica(await lerSemana(db, segunda));
}

/** Fixar: a IA não troca a refeição quando sugere a semana de novo. */
export async function fixarRefeicao(db: Db, segunda: string, dia: Dia, momento: string, pessoa: string, fixada: boolean): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const r = s.id === null ? [] : await db.update(refeicoes).set({ fixada }).where(and(
    eq(refeicoes.semanaId, s.id), eq(refeicoes.dia, dia),
    eq(refeicoes.momento, escolha(MOMENTOS, momento, 'Momento')), eq(refeicoes.pessoa, escolha(PESSOAS, pessoa, 'Pessoa')),
  )).returning({ id: refeicoes.id });
  if (!r.length) throw new Invalido('Refeição não encontrada.');
  return publica(await lerSemana(db, segunda));
}

export async function definirDoce(db: Db, segunda: string, receitaId: number | null): Promise<Semana> {
  const antes = await lerSemana(db, segunda);
  soRascunho(antes);
  await conferir(db, antes, { refeicoes: antes.refeicoes, doceReceitaId: receitaId });
  const semanaId = antes.id ?? await garantirSemana(db, segunda);
  await db.update(semanas).set({ doceReceitaId: receitaId }).where(eq(semanas.id, semanaId));
  return publica(await lerSemana(db, segunda));
}

/**
 * Aprovar: confere a semana completa e gera a lista de compras do cardápio.
 * Itens que já estavam marcados como comprados continuam marcados; os avulsos ficam.
 */
export async function aprovarSemana(db: Db, segunda: string, agora: Date): Promise<Semana> {
  const s = await lerSemana(db, segunda);
  soRascunho(s);
  const impedimentos = impedimentosDeAprovar(s);
  if (impedimentos.length || s.id === null) throw new Invalido(impedimentos[0] ?? 'Monte o cardápio antes de aprovar.');
  const todos = await db.select().from(ingredientes);
  const linhas = somarCompras(s, todos.map((i) => ({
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
  await db.batch([...comandos, ...emPedacos(novas).map((p) => db.insert(compras).values(p))]);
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

export async function marcarComida(db: Db, id: number, comida: boolean, agora: Date): Promise<boolean> {
  const r = await db.update(refeicoes).set({ comidaEm: comida ? agora.toISOString() : null })
    .where(eq(refeicoes.id, id)).returning({ id: refeicoes.id });
  return r.length > 0;
}

export async function lerHoje(db: Db, fuso: string, agora: Date): Promise<Hoje> {
  const data = dataNoFuso(fuso, agora);
  const [semana, feitas] = await Promise.all([
    lerSemana(db, segundaDe(data)),
    db.select({ segunda: semanas.segunda }).from(semanas).where(isNotNull(semanas.domingoFeitoEm)),
  ]);
  return { data, semana: publica(semana), sequencia: sequenciaDeDomingos(feitas.map((f) => f.segunda), data) };
}
