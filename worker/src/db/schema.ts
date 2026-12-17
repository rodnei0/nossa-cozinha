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
  /** Papel de uma base no almoço: carboidrato, leguminosa, proteina ou legume (ver comum/tipos.ts). */
  papel: text('papel'),
  arquivada: integer('arquivada', { mode: 'boolean' }).notNull().default(false),
  criadaEm: text('criada_em').notNull().default(sql`CURRENT_TIMESTAMP`),
});

/** Ingredientes de cada receita, na ordem. Quantidade por porção (uma pessoa, uma refeição). */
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

/**
 * Modo de preparo, na ordem. `equipamento` e `podeParalelo` montam o roteiro do domingo (entrega 4):
 * passo "paralelo" roda sozinho (pressão, airfryer, forno) enquanto se faz outra coisa.
 */
export const passos = sqliteTable('passos', {
  receitaId: integer('receita_id').notNull().references(() => receitas.id, { onDelete: 'cascade' }),
  ordem: integer('ordem').notNull(),
  texto: text('texto').notNull(),
  equipamento: text('equipamento').notNull(),
  minutos: integer('minutos').notNull(),
  podeParalelo: integer('pode_paralelo', { mode: 'boolean' }).notNull().default(false),
}, (t) => [primaryKey({ columns: [t.receitaId, t.ordem] })]);

/** Uma semana de cardápio, de segunda a sexta. `segunda` é a data (AAAA-MM-DD) e identifica a semana. */
export const semanas = sqliteTable('semanas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  segunda: text('segunda').notNull().unique(),
  status: text('status').notNull().default('rascunho'),
  doceReceitaId: integer('doce_receita_id').references(() => receitas.id),
  aprovadaEm: text('aprovada_em'),
  domingoFeitoEm: text('domingo_feito_em'),
});

/**
 * Cada refeição da grade. `receitaId` é o prato (almoço) ou o lanche (janta); `acompanhamentos` é a lista
 * (JSON) de receitas-base e saladas do almoço. Sem prato, o almoço é montado só com bases.
 * Numa mesma célula há uma refeição "ambos" ou uma de cada pessoa.
 */
export const refeicoes = sqliteTable('refeicoes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  semanaId: integer('semana_id').notNull().references(() => semanas.id, { onDelete: 'cascade' }),
  dia: integer('dia').notNull(),
  momento: text('momento').notNull(),
  pessoa: text('pessoa').notNull(),
  receitaId: integer('receita_id').references(() => receitas.id),
  acompanhamentos: text('acompanhamentos').notNull().default('[]'),
  fixada: integer('fixada', { mode: 'boolean' }).notNull().default(false),
  comidaEm: text('comida_em'),
}, (t) => [uniqueIndex('refeicoes_unica').on(t.semanaId, t.dia, t.momento, t.pessoa)]);

/**
 * Lista de compras da semana, gerada ao aprovar. Itens do cardápio têm `ingredienteId`;
 * itens avulsos têm só `texto`. `receitas` é a lista (JSON) dos nomes de onde o item veio.
 */
export const compras = sqliteTable('compras', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  semanaId: integer('semana_id').notNull().references(() => semanas.id, { onDelete: 'cascade' }),
  ingredienteId: integer('ingrediente_id').references(() => ingredientes.id),
  texto: text('texto'),
  quantidade: real('quantidade'),
  unidade: text('unidade'),
  secao: text('secao').notNull(),
  loja: text('loja').notNull(),
  zeroLactose: integer('zero_lactose', { mode: 'boolean' }).notNull().default(false),
  comprado: integer('comprado', { mode: 'boolean' }).notNull().default(false),
  receitas: text('receitas').notNull().default('[]'),
});

/**
 * Receitas novas que a IA propôs. Só viram receita depois de aprovadas na tela.
 * `dados` é a ReceitaNova (JSON) já com os ids dos ingredientes.
 */
export const propostas = sqliteTable('propostas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  dados: text('dados').notNull(),
  motivo: text('motivo'),
  criadaEm: text('criada_em').notNull().default(sql`CURRENT_TIMESTAMP`),
});
