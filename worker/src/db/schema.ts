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
  /** Receita nova, ainda não feita: fica na aba "Para experimentar" e fora das sugestões até ser marcada como feita. */
  nova: integer('nova', { mode: 'boolean' }).notNull().default(false),
  /** De onde veio a receita (link do vídeo, post ou blog). */
  fonte: text('fonte'),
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
 * Antiga grade de refeições (até a semana por blocos). Sem uso no código; fica pelo histórico das baixas.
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

/** Blocos da semana: o que se faz no domingo e quantas porções. A roleta sorteia; a tela troca e ajusta. */
export const blocos = sqliteTable('blocos', {
  semanaId: integer('semana_id').notNull().references(() => semanas.id, { onDelete: 'cascade' }),
  receitaId: integer('receita_id').notNull().references(() => receitas.id),
  porcoes: integer('porcoes').notNull(),
  fixado: integer('fixado', { mode: 'boolean' }).notNull().default(false),
}, (t) => [primaryKey({ columns: [t.semanaId, t.receitaId] })]);

/** Refeições comidas (o que a roleta sorteou e foi para o prato). `receitas` é a lista (JSON) de ids. */
export const comidas = sqliteTable('comidas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  data: text('data').notNull(),
  momento: text('momento').notNull(),
  pessoa: text('pessoa').notNull(),
  receitas: text('receitas').notNull().default('[]'),
  em: text('em').notNull(),
});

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

/** Roteiro do domingo: os passos das receitas da semana, na ordem de fazer. Criado ao abrir o roteiro. */
export const roteiro = sqliteTable('roteiro', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  semanaId: integer('semana_id').notNull().references(() => semanas.id, { onDelete: 'cascade' }),
  posicao: integer('posicao').notNull(),
  receitaId: integer('receita_id').notNull().references(() => receitas.id),
  texto: text('texto').notNull(),
  equipamento: text('equipamento').notNull(),
  minutos: integer('minutos').notNull(),
  podeParalelo: integer('pode_paralelo', { mode: 'boolean' }).notNull().default(false),
  /** Timer: quando começou e quando termina (ISO). */
  inicioEm: text('inicio_em'),
  fimEm: text('fim_em'),
  feitoEm: text('feito_em'),
}, (t) => [uniqueIndex('roteiro_semana_posicao').on(t.semanaId, t.posicao)]);

/** Estoque: um lote de porções de uma receita. `quantidade` é o que sobra. */
export const porcoes = sqliteTable('porcoes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  receitaId: integer('receita_id').notNull().references(() => receitas.id),
  semanaId: integer('semana_id').references(() => semanas.id, { onDelete: 'set null' }),
  quantidade: integer('quantidade').notNull(),
  unidade: text('unidade').notNull(),
  feitaEm: text('feita_em').notNull(),
  venceEm: text('vence_em'),
  local: text('local').notNull().default('congelador'),
  status: text('status').notNull().default('ativa'),
});

/** De que lote saiu cada porção comida: desfazer o "comido" devolve ao estoque. */
export const baixas = sqliteTable('baixas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  refeicaoId: integer('refeicao_id').references(() => refeicoes.id, { onDelete: 'cascade' }),
  comidaId: integer('comida_id').references(() => comidas.id, { onDelete: 'cascade' }),
  porcaoId: integer('porcao_id').notNull().references(() => porcoes.id, { onDelete: 'cascade' }),
  quantidade: integer('quantidade').notNull(),
  em: text('em').notNull(),
});
