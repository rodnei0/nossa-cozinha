import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import * as schema from './schema.js';

export type Db = NodePgDatabase<typeof schema>;

export function conectar(url: string): { db: Db; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  return { db: drizzle(pool, { schema }), pool };
}

/** A pasta drizzle/ fica na raiz do pacote server, tanto rodando de src/ quanto de dist/. */
export function pastaDeMigracoes(): string {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  for (const subida of ['../../drizzle', '../../../../drizzle']) {
    const p = path.resolve(aqui, subida);
    if (existsSync(path.join(p, 'meta', '_journal.json'))) return p;
  }
  throw new Error('Pasta de migrações drizzle/ não encontrada.');
}

export async function migrar(db: Db): Promise<void> {
  await migrate(db, { migrationsFolder: pastaDeMigracoes() });
}
