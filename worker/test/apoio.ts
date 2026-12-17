import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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

/** Sobe um D1 local zerado, com as migrações (e a semente) aplicadas, e devolve um cliente da API. */
export async function subir(extra: Partial<Ambiente> = {}) {
  const proxy = await getPlatformProxy<Ambiente>({ configPath: CONFIG, persist: false });
  const db = proxy.env.DB;
  await db.batch(comandos().map((c) => db.prepare(c)));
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
  return { db, env, pede, fechar: () => proxy.dispose() };
}
