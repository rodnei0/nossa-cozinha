import { sql } from 'drizzle-orm';
import { integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/** Quem mora na casa. Mesmos ids do Nossa Rotina (rodnei, erika). Criado no primeiro acesso de cada um. */
export const moradores = sqliteTable('moradores', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  /** Refeições "contém lactose" por semana; null = sem limite. */
  limiteLactose: integer('limite_lactose'),
});

/**
 * Ingredientes que se compram. `chave` identifica os da semente (para não duplicar);
 * os criados pela tela não têm chave. `nomeBusca` é o nome sem acento e em minúsculas, único.
 */
export const ingredientes = sqliteTable('ingredientes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  chave: text('chave').unique(),
  nome: text('nome').notNull(),
  nomeBusca: text('nome_busca').notNull().unique(),
  secao: text('secao').notNull(),
  loja: text('loja').notNull(),
  lactose: text('lactose').notNull(),
  bloqueado: integer('bloqueado', { mode: 'boolean' }).notNull().default(false),
});

/** Receitas. Ver Receita em comum/tipos.ts. Arquivar esconde sem apagar. */
export const receitas = sqliteTable('receitas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  chave: text('chave').unique(),
  nome: text('nome').notNull(),
  tipo: text('tipo').notNull(),
  refeicao: text('refeicao').notNull(),
  lactose: text('lactose').notNull(),
  congela: text('congela').notNull(),
  congelaNota: text('congela_nota'),
  prazoMeses: integer('prazo_meses'),
  finalizacao: text('finalizacao').notNull(),
  favorita: integer('favorita', { mode: 'boolean' }).notNull().default(false),
  arquivada: integer('arquivada', { mode: 'boolean' }).notNull().default(false),
  criadaEm: text('criada_em').notNull().default(sql`CURRENT_TIMESTAMP`),
});

/** Ingredientes de cada receita, na ordem. Quantidade e unidade chegam na entrega 2. */
export const receitaItens = sqliteTable('receita_itens', {
  receitaId: integer('receita_id').notNull().references(() => receitas.id, { onDelete: 'cascade' }),
  ordem: integer('ordem').notNull(),
  ingredienteId: integer('ingrediente_id').notNull().references(() => ingredientes.id),
  quantidade: real('quantidade'),
  unidade: text('unidade'),
}, (t) => [
  primaryKey({ columns: [t.receitaId, t.ordem] }),
  uniqueIndex('receita_itens_unico').on(t.receitaId, t.ingredienteId),
]);
