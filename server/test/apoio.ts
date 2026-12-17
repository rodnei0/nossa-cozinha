import type { AddressInfo } from 'node:net';
import { sql } from 'drizzle-orm';
import { criarApp } from '../src/app.js';
import type { Google } from '../src/auth.js';
import { lerConfig } from '../src/config.js';
import { conectar, migrar } from '../src/db/index.js';
import { semear } from '../src/semente.js';

export const URL_TESTE = process.env.TEST_DATABASE_URL ?? 'postgres://cozinha:cozinha@localhost:5432/cozinha_teste';

/** Google falso: o "código" é o e-mail. "naoverificado" faz o Google recusar. */
export const googleFalso: Google = {
  urlDeLogin: (estado) => `https://accounts.google.test/o?state=${estado}`,
  entrar: async (codigo) => (codigo === 'naoverificado' ? null : { email: codigo }),
};

/** Sobe o app numa porta livre com banco zerado e semeado. */
export async function subir() {
  const config = lerConfig({
    MORADORES: 'rodnei=rodnei@exemplo.com,erika=erika@exemplo.com',
    URL_PUBLICA: 'http://localhost:5174',
    LOGIN_DEV: '1',
  });
  const { db, pool } = conectar(URL_TESTE);
  await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
  await migrar(db);
  await semear(db, config);
  const app = criarApp({ db, config, google: googleFalso });
  const servidor = await new Promise<import('node:http').Server>((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  return {
    base, db, config,
    async fechar() {
      servidor.closeAllConnections();
      await new Promise((ok) => servidor.close(ok));
      await pool.end();
    },
  };
}

/** Faz o login de desenvolvimento e devolve o cookie de sessão. */
export async function entrar(base: string, id: string): Promise<string> {
  const r = await fetch(`${base}/auth/dev/${id}`, { redirect: 'manual' });
  const m = /sessao_cozinha=([^;]+)/.exec(r.headers.get('set-cookie') ?? '');
  if (!m) throw new Error('sem cookie de sessão');
  return `sessao_cozinha=${m[1]}`;
}

/** fetch com cookie e JSON. */
export function cliente(base: string, cookie: string) {
  return async (caminho: string, metodo = 'GET', corpo?: unknown) => {
    const r = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers: { cookie, ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) },
      ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
    });
    const texto = await r.text();
    return { status: r.status, dados: texto ? JSON.parse(texto) : null };
  };
}
