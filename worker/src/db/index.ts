import { getTableColumns, type Table } from 'drizzle-orm';
import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema.js';

export type Db = DrizzleD1Database<typeof schema>;

export const conectar = (d1: D1Database): Db => drizzle(d1, { schema });

/**
 * O D1 aceita até 100 valores por comando: divide as linhas de um insert em pedaços que cabem.
 * O Drizzle manda um valor por coluna da tabela (as omitidas vão como null ou o padrão): passe a
 * tabela quando as linhas não trazem todas as colunas.
 */
export function emPedacos<T extends object>(linhas: T[], tabela?: Table): T[][] {
  const colunas = tabela ? Object.keys(getTableColumns(tabela)).length : Math.max(1, ...linhas.map((l) => Object.keys(l).length));
  const porPedaco = Math.max(1, Math.floor(100 / colunas));
  const pedacos: T[][] = [];
  for (let i = 0; i < linhas.length; i += porPedaco) pedacos.push(linhas.slice(i, i + porPedaco));
  return pedacos;
}
