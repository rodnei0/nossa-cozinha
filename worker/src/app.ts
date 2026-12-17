import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import type { Eu } from '../../comum/tipos.js';
import { quemPede, type Ambiente, type Morador } from './acesso.js';
import {
  Invalido, arquivarReceita, bloquearIngrediente, criarIngrediente, criarReceita, favoritarReceita, lerIngrediente,
  lerReceita, lerReceitaNova, listarIngredientes, listarReceitas, mudarIngrediente, mudarReceita,
} from './cardapio.js';
import { conectar, type Db } from './db/index.js';
import { moradores } from './db/schema.js';

type Contexto = { Bindings: Ambiente; Variables: { db: Db; morador: Morador } };

/** Limite inicial de refeições "contém lactose" por semana. Depois de criado, vale o do banco. */
const LIMITE_INICIAL: Record<string, number> = { rodnei: 1 };

/** Moradores já gravados neste isolate, por banco: o insert roda só no primeiro pedido de cada um. */
const jaGravados = new WeakMap<D1Database, Set<string>>();

/** Id numérico da rota, ou null. */
const idDe = (v: string | undefined): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const corpo = async (c: { req: { json: () => Promise<unknown> } }): Promise<unknown> => {
  try { return await c.req.json(); } catch { throw new Invalido('Pedido inválido.'); }
};

export const app = new Hono<Contexto>().basePath('/api');

app.onError((err, c) => {
  if (err instanceof Invalido) return c.json({ erro: err.message }, 400);
  console.error(err);
  return c.json({ erro: 'Erro no servidor.' }, 500);
});
app.notFound((c) => c.json({ erro: 'Não encontrado.' }, 404));

/** Recusa mudanças vindas de outra origem e exige um morador conhecido. */
app.use('*', async (c, next) => {
  const origem = c.req.header('origin');
  if (c.req.method !== 'GET' && origem && origem !== new URL(c.req.url).origin) {
    return c.json({ erro: 'Origem recusada.' }, 403);
  }
  const quem = await quemPede(c.req.raw, c.env);
  if (!quem.ok) return c.json({ erro: quem.erro }, quem.status);
  const db = conectar(c.env.DB);
  const gravados = jaGravados.get(c.env.DB) ?? new Set<string>();
  jaGravados.set(c.env.DB, gravados);
  if (!gravados.has(quem.morador.id)) {
    await db.insert(moradores)
      .values({ ...quem.morador, limiteLactose: LIMITE_INICIAL[quem.morador.id] ?? null })
      .onConflictDoUpdate({ target: moradores.id, set: { nome: quem.morador.nome } });
    gravados.add(quem.morador.id);
  }
  c.set('db', db);
  c.set('morador', quem.morador);
  await next();
});

app.get('/eu', async (c) => {
  const [m] = await c.var.db.select().from(moradores).where(eq(moradores.id, c.var.morador.id));
  const eu: Eu = { id: c.var.morador.id, nome: c.var.morador.nome, limiteLactose: m?.limiteLactose ?? null };
  return c.json(eu);
});

app.get('/ingredientes', async (c) => c.json(await listarIngredientes(c.var.db)));

app.post('/ingredientes', async (c) => c.json(await criarIngrediente(c.var.db, lerIngrediente(await corpo(c))), 201));

app.put('/ingredientes/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  const r = id ? await mudarIngrediente(c.var.db, id, lerIngrediente(await corpo(c))) : null;
  return r ? c.json(r) : c.json({ erro: 'Ingrediente não encontrado.' }, 404);
});

app.patch('/ingredientes/:id/bloqueio', async (c) => {
  const id = idDe(c.req.param('id'));
  const bloqueado = ((await corpo(c)) as { bloqueado?: unknown } | null)?.bloqueado;
  if (typeof bloqueado !== 'boolean') return c.json({ erro: 'Diga se fica bloqueado.' }, 400);
  const r = id ? await bloquearIngrediente(c.var.db, id, bloqueado) : null;
  return r ? c.json(r) : c.json({ erro: 'Ingrediente não encontrado.' }, 404);
});

app.get('/receitas', async (c) => c.json(await listarReceitas(c.var.db)));

app.get('/receitas/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  const r = id ? await lerReceita(c.var.db, id) : null;
  return r ? c.json(r) : c.json({ erro: 'Receita não encontrada.' }, 404);
});

app.post('/receitas', async (c) => c.json(await criarReceita(c.var.db, lerReceitaNova(await corpo(c))), 201));

app.put('/receitas/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  const r = id ? await mudarReceita(c.var.db, id, lerReceitaNova(await corpo(c))) : null;
  return r ? c.json(r) : c.json({ erro: 'Receita não encontrada.' }, 404);
});

app.patch('/receitas/:id/favorita', async (c) => {
  const id = idDe(c.req.param('id'));
  const favorita = ((await corpo(c)) as { favorita?: unknown } | null)?.favorita;
  if (typeof favorita !== 'boolean') return c.json({ erro: 'Diga se é favorita.' }, 400);
  if (!id || !(await favoritarReceita(c.var.db, id, favorita))) return c.json({ erro: 'Receita não encontrada.' }, 404);
  return c.body(null, 204);
});

app.delete('/receitas/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  if (!id || !(await arquivarReceita(c.var.db, id))) return c.json({ erro: 'Receita não encontrada.' }, 404);
  return c.body(null, 204);
});
