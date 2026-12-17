import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import type { Ambiente } from '../src/acesso.js';
import { app } from '../src/app.js';

const PASTA = fileURLToPath(new URL('../drizzle/', import.meta.url).href);
const CONFIG = fileURLToPath(new URL('../../wrangler.jsonc', import.meta.url).href);

/** Comandos das migrações, na ordem, como o wrangler aplicaria. */
function comandos(): string[] {
  return readdirSync(PASTA).filter((f) => f.endsWith('.sql')).sort()
    .flatMap((f) => readFileSync(PASTA + f, 'utf8').replace(/--> statement-breakpoint/g, '\n').split(/;\s*\n/))
    .map((c) => c.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').trim())
    .filter(Boolean);
}

/**
 * Um D1 local (processo do workerd) por arquivo de teste: subir um a cada teste levava ~7 s no
 * GitHub Actions e, às vezes, a conexão caía (ECONNRESET). Cada teste só zera o banco.
 */
let proxyDoArquivo: ReturnType<typeof getPlatformProxy<Ambiente>> | null = null;
afterAll(async () => {
  const p = proxyDoArquivo;
  proxyDoArquivo = null;
  if (p) await (await p).dispose();
});

/**
 * Apaga todas as tabelas (cada uma só depois das que apontam para ela, porque uma coluna nova pode apontar
 * para uma tabela mais nova) e aplica as migrações de novo.
 */
async function zerar(db: D1Database): Promise<void> {
  const { results } = await db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'",
  ).all<{ name: string }>();
  const nomes = results.map((t) => t.name);
  const aponta = new Map<string, Set<string>>();
  for (const n of nomes) {
    const fks = await db.prepare(`SELECT "table" AS mae FROM pragma_foreign_key_list(?)`).bind(n).all<{ mae: string }>();
    aponta.set(n, new Set(fks.results.map((f) => f.mae).filter((m) => m !== n)));
  }
  const ordem: string[] = [];
  const restam = new Set(nomes);
  while (restam.size) {
    const livre = [...restam].find((n) => ![...restam].some((x) => x !== n && aponta.get(x)!.has(n))) ?? [...restam][0]!;
    ordem.push(livre);
    restam.delete(livre);
  }
  if (ordem.length) {
    await db.batch([
      db.prepare('PRAGMA defer_foreign_keys = on'),
      ...ordem.map((n) => db.prepare(`DROP TABLE "${n.replace(/"/g, '""')}"`)),
    ]);
  }
  await db.batch(comandos().map((c) => db.prepare(c)));
}

/** D1 local zerado, com as migrações (e a semente) aplicadas, e um cliente da API. */
export async function subir(extra: Partial<Ambiente> = {}) {
  proxyDoArquivo ??= getPlatformProxy<Ambiente>({ configPath: CONFIG, persist: false });
  const proxy = await proxyDoArquivo;
  const db = proxy.env.DB;
  await zerar(db);
  const env: Ambiente = {
    ...proxy.env,
    POLICY_AUD: '',
    LOGIN_DEV: '1',
    MORADORES: 'rodnei=rodnei@exemplo.com,erika=erika@exemplo.com',
    ...extra,
  };
  const pede = (quem = 'rodnei') => async (caminho: string, metodo = 'GET', corpo?: unknown, cabecalhos: Record<string, string> = {}) => {
    const r = await app.fetch(new Request(`https://cozinha.test/api${caminho}`, {
      method: metodo,
      headers: {
        'x-dev-email': `${quem}@exemplo.com`,
        ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}),
        ...cabecalhos,
      },
      ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
    }), env);
    const texto = await r.text();
    return { status: r.status, dados: texto ? JSON.parse(texto) : null };
  };
  // O D1 fica para o próximo teste do arquivo (fecha no afterAll); fechar só existe por compatibilidade.
  return { db, env, pede, fechar: async () => {} };
}
