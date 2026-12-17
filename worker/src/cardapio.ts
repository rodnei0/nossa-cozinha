/** Ingredientes e receitas: leitura, validação e gravação. */
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { lactoseMinima, lactoseValida, normaliza } from '../../comum/regras.js';
import {
  CONGELA, EQUIPAMENTOS, LACTOSES, LOJAS, NOMES_LACTOSE, PAPEIS, REFEICOES, SECOES, TIPOS_DE_RECEITA,
  type Ingrediente, type IngredienteNovo, type Passo, type Receita, type ReceitaNova,
} from '../../comum/tipos.js';
import { emPedacos, type Db } from './db/index.js';
import { ingredientes, passos, receitaItens, receitas } from './db/schema.js';

/** Pedido com dado errado: vira 400 com a mensagem para a pessoa. */
export class Invalido extends Error {}

const ehUm = <T extends string>(lista: readonly T[], v: unknown): v is T => typeof v === 'string' && (lista as readonly string[]).includes(v);

function texto(v: unknown, campo: string, max = 80): string {
  if (typeof v !== 'string' || !v.trim()) throw new Invalido(`Preencha ${campo}.`);
  const t = v.trim().replace(/\s+/g, ' ');
  if (t.length > max) throw new Invalido(`${campo} pode ter até ${max} letras.`);
  return t;
}

function opcional(v: unknown, campo: string, max = 120): string | null {
  if (v === null || v === undefined || v === '') return null;
  return texto(v, campo, max);
}

export function escolha<T extends string>(lista: readonly T[], v: unknown, campo: string): T {
  if (!ehUm(lista, v)) throw new Invalido(`${campo} inválido.`);
  return v;
}

/* ---------- ingredientes ---------- */

const paraIngrediente = (r: typeof ingredientes.$inferSelect): Ingrediente => ({
  id: r.id, nome: r.nome, bloqueado: r.bloqueado,
  secao: escolha(SECOES, r.secao, 'Seção'),
  loja: escolha(LOJAS, r.loja, 'Loja'),
  lactose: escolha(LACTOSES, r.lactose, 'Lactose'),
});

export async function listarIngredientes(db: Db): Promise<Ingrediente[]> {
  const linhas = await db.select().from(ingredientes).orderBy(asc(ingredientes.nomeBusca));
  return linhas.map(paraIngrediente);
}

export function lerIngrediente(corpo: unknown): IngredienteNovo {
  const c = (corpo ?? {}) as Record<string, unknown>;
  return {
    nome: texto(c.nome, 'o nome', 60),
    secao: escolha(SECOES, c.secao, 'Seção'),
    loja: escolha(LOJAS, c.loja, 'Loja'),
    lactose: escolha(LACTOSES, c.lactose, 'Lactose'),
  };
}

export async function criarIngrediente(db: Db, novo: IngredienteNovo): Promise<Ingrediente> {
  const nomeBusca = normaliza(novo.nome);
  const [existe] = await db.select({ id: ingredientes.id }).from(ingredientes).where(eq(ingredientes.nomeBusca, nomeBusca));
  if (existe) throw new Invalido(`Já existe um ingrediente chamado "${novo.nome}".`);
  const [r] = await db.insert(ingredientes).values({ ...novo, nomeBusca }).returning();
  return paraIngrediente(r!);
}

/** Muda dados do ingrediente. Não deixa a lactose ficar mais pesada que a etiqueta de uma receita que o usa. */
export async function mudarIngrediente(db: Db, id: number, novo: IngredienteNovo): Promise<Ingrediente | null> {
  const nomeBusca = normaliza(novo.nome);
  const [outro] = await db.select({ id: ingredientes.id }).from(ingredientes)
    .where(and(eq(ingredientes.nomeBusca, nomeBusca), ne(ingredientes.id, id)));
  if (outro) throw new Invalido(`Já existe um ingrediente chamado "${novo.nome}".`);
  const usos = await db.select({ nome: receitas.nome, lactose: receitas.lactose }).from(receitaItens)
    .innerJoin(receitas, eq(receitas.id, receitaItens.receitaId))
    .where(and(eq(receitaItens.ingredienteId, id), eq(receitas.arquivada, false)));
  const conflito = usos.find((u) => !lactoseValida(escolha(LACTOSES, u.lactose, 'Lactose'), [novo]));
  if (conflito) {
    throw new Invalido(`"${conflito.nome}" está como ${NOMES_LACTOSE[escolha(LACTOSES, conflito.lactose, 'Lactose')].toLowerCase()}; mude a receita antes.`);
  }
  const [r] = await db.update(ingredientes).set({ ...novo, nomeBusca }).where(eq(ingredientes.id, id)).returning();
  return r ? paraIngrediente(r) : null;
}

/** Bloquear: o ingrediente some das receitas novas e, mais adiante, das sugestões. */
export async function bloquearIngrediente(db: Db, id: number, bloqueado: boolean): Promise<Ingrediente | null> {
  const [r] = await db.update(ingredientes).set({ bloqueado }).where(eq(ingredientes.id, id)).returning();
  return r ? paraIngrediente(r) : null;
}

/* ---------- receitas ---------- */

/**
 * Receitas com ingredientes e passos. Sem `ids`, só as ativas; com `ids`, as pedidas
 * (as arquivadas só se `comArquivadas`, para as semanas que ainda apontam para elas).
 */
export async function listarReceitas(db: Db, ids?: number[], comArquivadas = false): Promise<Receita[]> {
  if (ids && ids.length === 0) return [];
  const ativas = comArquivadas ? undefined : eq(receitas.arquivada, false);
  const filtro = ids ? and(ativas, inArray(receitas.id, ids)) : ativas;
  const linhas = await db.select().from(receitas).where(filtro).orderBy(asc(receitas.nome));
  if (linhas.length === 0) return [];
  const idsAchados = linhas.map((l) => l.id);
  const [itens, todosPassos] = await Promise.all([
    db.select({
      receitaId: receitaItens.receitaId, ordem: receitaItens.ordem, ingredienteId: receitaItens.ingredienteId,
      quantidade: receitaItens.quantidade, unidade: receitaItens.unidade,
      nome: ingredientes.nome, lactose: ingredientes.lactose, secao: ingredientes.secao, bloqueado: ingredientes.bloqueado,
    }).from(receitaItens)
      .innerJoin(ingredientes, eq(ingredientes.id, receitaItens.ingredienteId))
      .where(inArray(receitaItens.receitaId, idsAchados))
      .orderBy(asc(receitaItens.receitaId), asc(receitaItens.ordem)),
    db.select().from(passos).where(inArray(passos.receitaId, idsAchados)).orderBy(asc(passos.receitaId), asc(passos.ordem)),
  ]);
  return linhas.map((l) => ({
    id: l.id, nome: l.nome, congelaNota: l.congelaNota, prazoMeses: l.prazoMeses,
    finalizacao: l.finalizacao, favorita: l.favorita, arquivada: l.arquivada, nova: l.nova, fonte: l.fonte,
    tipo: escolha(TIPOS_DE_RECEITA, l.tipo, 'Tipo'),
    refeicao: escolha(REFEICOES, l.refeicao, 'Refeição'),
    lactose: escolha(LACTOSES, l.lactose, 'Lactose'),
    congela: escolha(CONGELA, l.congela, 'Congela'),
    papel: l.papel ? escolha(PAPEIS, l.papel, 'Papel') : null,
    itens: itens.filter((i) => i.receitaId === l.id).map((i) => ({
      ingredienteId: i.ingredienteId, nome: i.nome, quantidade: i.quantidade, unidade: i.unidade,
      lactose: escolha(LACTOSES, i.lactose, 'Lactose'), secao: escolha(SECOES, i.secao, 'Seção'), bloqueado: i.bloqueado,
    })),
    passos: todosPassos.filter((p) => p.receitaId === l.id).map((p) => ({
      texto: p.texto, minutos: p.minutos, podeParalelo: p.podeParalelo,
      equipamento: escolha(EQUIPAMENTOS, p.equipamento, 'Equipamento'),
    })),
  }));
}

export async function lerReceita(db: Db, id: number): Promise<Receita | null> {
  const [r] = await listarReceitas(db, [id]);
  return r ?? null;
}

/** Lê o corpo da tela. Não confere ingredientes no banco (ver `validarReceita`). */
export function lerReceitaNova(corpo: unknown): ReceitaNova {
  const c = (corpo ?? {}) as Record<string, unknown>;
  const prazo = c.prazoMeses;
  if (prazo !== null && prazo !== undefined && !(Number.isInteger(prazo) && (prazo as number) >= 1 && (prazo as number) <= 12)) {
    throw new Invalido('O prazo no congelador vai de 1 a 12 meses.');
  }
  if (!Array.isArray(c.itens) || c.itens.length === 0) throw new Invalido('Coloque pelo menos um ingrediente.');
  if (c.itens.length > 40) throw new Invalido('Até 40 ingredientes por receita.');
  const itens = c.itens.map((i: unknown) => {
    const x = (i ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(x.ingredienteId)) throw new Invalido('Ingrediente inválido.');
    const q = x.quantidade;
    if (q !== null && q !== undefined && !(typeof q === 'number' && q > 0 && q < 100_000)) throw new Invalido('Quantidade inválida.');
    return {
      ingredienteId: x.ingredienteId as number,
      quantidade: typeof q === 'number' ? q : null,
      unidade: opcional(x.unidade, 'a unidade', 20),
    };
  });
  if (new Set(itens.map((i) => i.ingredienteId)).size !== itens.length) throw new Invalido('Um ingrediente está repetido.');
  const congela = escolha(CONGELA, c.congela, 'Congela');
  const tipo = escolha(TIPOS_DE_RECEITA, c.tipo, 'Tipo');
  const papel = c.papel === null || c.papel === undefined || c.papel === '' ? null : escolha(PAPEIS, c.papel, 'Papel');
  return {
    nome: texto(c.nome, 'o nome', 80),
    tipo,
    papel: tipo === 'base' ? papel : null,
    passos: lerPassos(c.passos),
    refeicao: escolha(REFEICOES, c.refeicao, 'Refeição'),
    lactose: escolha(LACTOSES, c.lactose, 'Lactose'),
    congela,
    congelaNota: opcional(c.congelaNota, 'a nota de congelamento'),
    prazoMeses: congela === 'nao' ? null : ((prazo as number | null | undefined) ?? null),
    finalizacao: texto(c.finalizacao, 'como finalizar', 80),
    favorita: c.favorita === true,
    nova: c.nova === true,
    fonte: c.fonte === undefined ? undefined : lerFonte(c.fonte),
    itens,
  };
}

/** Link de onde veio a receita: só http(s), para nunca virar um link perigoso na tela. */
export function lerFonte(v: unknown): string | null {
  const t = opcional(v, 'a fonte', 300);
  if (t === null) return null;
  try {
    const u = new URL(t);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch { /* cai no erro abaixo */ }
  throw new Invalido('A fonte precisa ser um link (https://...).');
}

/** Passos do modo de preparo. Ausente (undefined/null) = manter os que existem. */
function lerPassos(v: unknown): Passo[] | null {
  if (v === null || v === undefined) return null;
  if (!Array.isArray(v)) throw new Invalido('Passos inválidos.');
  if (v.length > 30) throw new Invalido('Até 30 passos por receita.');
  return v.map((p: unknown, n) => {
    const x = (p ?? {}) as Record<string, unknown>;
    const minutos = x.minutos;
    if (!(Number.isInteger(minutos) && (minutos as number) >= 1 && (minutos as number) <= 600)) {
      throw new Invalido(`Passo ${n + 1}: os minutos vão de 1 a 600.`);
    }
    return {
      texto: texto(x.texto, `o texto do passo ${n + 1}`, 300),
      equipamento: escolha(EQUIPAMENTOS, x.equipamento, 'Equipamento'),
      minutos: minutos as number,
      podeParalelo: x.podeParalelo === true,
    };
  });
}

/** Regras que dependem do banco: ingrediente existe, não está bloqueado, e a lactose bate. */
async function validarReceita(db: Db, r: ReceitaNova): Promise<void> {
  const ids = r.itens.map((i) => i.ingredienteId);
  const achados = await db.select().from(ingredientes).where(inArray(ingredientes.id, ids));
  if (achados.length !== ids.length) throw new Invalido('Um dos ingredientes não existe mais.');
  const bloqueado = achados.find((a) => a.bloqueado);
  if (bloqueado) throw new Invalido(`${bloqueado.nome} está bloqueado e não entra em receita.`);
  const itens = achados.map((a) => ({ lactose: escolha(LACTOSES, a.lactose, 'Lactose') }));
  if (!lactoseValida(r.lactose, itens)) {
    throw new Invalido(`Com esses ingredientes a receita é pelo menos "${NOMES_LACTOSE[lactoseMinima(itens)]}".`);
  }
}

const colunas = (r: ReceitaNova) => ({
  nome: r.nome, tipo: r.tipo, refeicao: r.refeicao, lactose: r.lactose, congela: r.congela,
  congelaNota: r.congelaNota, prazoMeses: r.prazoMeses, finalizacao: r.finalizacao, favorita: r.favorita, papel: r.papel,
  // Sem `fonte` no pedido, a que existe fica.
  ...(r.fonte !== undefined ? { fonte: r.fonte } : {}),
});

const linhasDePassos = <T>(receitaId: T, lista: Passo[]) =>
  lista.map((p, ordem) => ({ receitaId, ordem, texto: p.texto, equipamento: p.equipamento, minutos: p.minutos, podeParalelo: p.podeParalelo }));

const linhasDeItens = (receitaId: number, r: ReceitaNova) =>
  r.itens.map((i, ordem) => ({ receitaId, ordem, ingredienteId: i.ingredienteId, quantidade: i.quantidade, unidade: i.unidade }));

/**
 * O D1 não tem transação interativa: a receita e os itens vão num `batch`, que é atômico.
 * O id da receita nova sai de `sqlite_sequence` dentro do próprio lote.
 */
export async function criarReceita(db: Db, r: ReceitaNova): Promise<Receita> {
  await validarReceita(db, r);
  const idNovo = sql<number>`(select seq from sqlite_sequence where name = 'receitas')`;
  const ultimaId = db.select({ id: sql<number>`seq` }).from(sql`sqlite_sequence`).where(sql`name = 'receitas'`);
  const inserir = [
    db.insert(receitas).values({ ...colunas(r), nova: r.nova === true }),
    db.insert(receitaItens).values(r.itens.map((i, ordem) => ({
      receitaId: idNovo, ordem, ingredienteId: i.ingredienteId, quantidade: i.quantidade, unidade: i.unidade,
    }))),
  ] as const;
  const dosPassos = emPedacos(linhasDePassos(idNovo, r.passos ?? []), passos).map((p) => db.insert(passos).values(p));
  const resultado = await db.batch([...inserir, ...dosPassos, ultimaId]);
  const [ultima] = resultado[resultado.length - 1] as { id: number }[];
  return (await lerReceita(db, ultima!.id))!;
}

export async function mudarReceita(db: Db, id: number, r: ReceitaNova): Promise<Receita | null> {
  await validarReceita(db, r);
  const [existe] = await db.select({ id: receitas.id }).from(receitas)
    .where(and(eq(receitas.id, id), eq(receitas.arquivada, false)));
  if (!existe) return null;
  const base = [
    db.update(receitas).set(colunas(r)).where(eq(receitas.id, id)),
    db.delete(receitaItens).where(eq(receitaItens.receitaId, id)),
    db.insert(receitaItens).values(linhasDeItens(id, r)),
  ] as const;
  if (r.passos === null) await db.batch(base);
  else if (r.passos.length === 0) await db.batch([...base, db.delete(passos).where(eq(passos.receitaId, id))]);
  else {
    await db.batch([
      ...base, db.delete(passos).where(eq(passos.receitaId, id)),
      ...emPedacos(linhasDePassos(id, r.passos), passos).map((p) => db.insert(passos).values(p)),
    ]);
  }
  return lerReceita(db, id);
}

export async function favoritarReceita(db: Db, id: number, favorita: boolean): Promise<boolean> {
  const r = await db.update(receitas).set({ favorita }).where(and(eq(receitas.id, id), eq(receitas.arquivada, false))).returning({ id: receitas.id });
  return r.length > 0;
}

/** "Já fiz": a receita sai de "Para experimentar" e passa a entrar nas sugestões. */
export async function marcarFeita(db: Db, id: number): Promise<boolean> {
  const r = await db.update(receitas).set({ nova: false }).where(and(eq(receitas.id, id), eq(receitas.arquivada, false))).returning({ id: receitas.id });
  return r.length > 0;
}

/** Arquivar em vez de apagar: o histórico das semanas (entrega 2) vai apontar para a receita. */
export async function arquivarReceita(db: Db, id: number): Promise<boolean> {
  const r = await db.update(receitas).set({ arquivada: true }).where(eq(receitas.id, id)).returning({ id: receitas.id });
  return r.length > 0;
}
