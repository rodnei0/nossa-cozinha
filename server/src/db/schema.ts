import {
  boolean, integer, numeric, pgTable, primaryKey, serial, smallint, text, timestamp, uniqueIndex,
} from 'drizzle-orm/pg-core';

/** Quem mora na casa. Mesmos ids do Nossa Rotina (rodnei, erika). */
export const moradores = pgTable('moradores', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  email: text('email').notNull().unique(),
  /** Refeições "contém lactose" por semana; null = sem limite. */
  limiteLactose: smallint('limite_lactose'),
});

/** Sessões de login. Guardamos só o hash do token do cookie. */
export const sessoes = pgTable('sessoes', {
  tokenHash: text('token_hash').primaryKey(),
  moradorId: text('morador_id').notNull().references(() => moradores.id, { onDelete: 'cascade' }),
  criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
  expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
});

/**
 * Ingredientes que se compram. `chave` identifica os da semente (para não duplicar ao subir de novo);
 * os criados pela tela não têm chave. `nomeBusca` é o nome sem acento e em minúsculas, único.
 */
export const ingredientes = pgTable('ingredientes', {
  id: serial('id').primaryKey(),
  chave: text('chave').unique(),
  nome: text('nome').notNull(),
  nomeBusca: text('nome_busca').notNull().unique(),
  secao: text('secao').notNull(),
  loja: text('loja').notNull(),
  lactose: text('lactose').notNull(),
  bloqueado: boolean('bloqueado').notNull().default(false),
});

/** Receitas. Ver Receita em comum/tipos.ts. Arquivar esconde sem apagar. */
export const receitas = pgTable('receitas', {
  id: serial('id').primaryKey(),
  chave: text('chave').unique(),
  nome: text('nome').notNull(),
  tipo: text('tipo').notNull(),
  refeicao: text('refeicao').notNull(),
  lactose: text('lactose').notNull(),
  congela: text('congela').notNull(),
  congelaNota: text('congela_nota'),
  prazoMeses: smallint('prazo_meses'),
  finalizacao: text('finalizacao').notNull(),
  favorita: boolean('favorita').notNull().default(false),
  arquivada: boolean('arquivada').notNull().default(false),
  criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
});

/** Ingredientes de cada receita, na ordem. Quantidade e unidade chegam na entrega 2. */
export const receitaItens = pgTable('receita_itens', {
  receitaId: integer('receita_id').notNull().references(() => receitas.id, { onDelete: 'cascade' }),
  ordem: smallint('ordem').notNull(),
  ingredienteId: integer('ingrediente_id').notNull().references(() => ingredientes.id),
  quantidade: numeric('quantidade', { mode: 'number' }),
  unidade: text('unidade'),
}, (t) => [
  primaryKey({ columns: [t.receitaId, t.ordem] }),
  uniqueIndex('receita_itens_unico').on(t.receitaId, t.ingredienteId),
]);
