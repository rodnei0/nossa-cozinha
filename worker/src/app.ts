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
import {
  LIMITE_INICIAL, aprovarSemana, apagarAvulso, criarAvulso, definirDoce, lerAvulso, lerHoje, lerRefeicaoNova, lerSegunda,
  lerSemana, listarCompras, marcarComprado, publica, reabrirSemana, salvarRefeicao, tirarRefeicao,
} from './semana.js';
import { DIAS, MOMENTOS, PESSOAS, type Dia, type Momento, type Pessoa } from '../../comum/tipos.js';
import {
  ErroIa, aprovarProposta, geminiDe, listarModelos, listarPropostas, recusarProposta, sugerirAlternativas, sugerirSemana,
} from './ia.js';
import { fixarRefeicao } from './semana.js';
import { integracao } from './integracao.js';
import {
  adicionarLote, ajustarLote, concluirPasso, finalizarDomingo, iniciarPasso, lerDomingo, listarEstoque, marcarComida,
  montarComEstoque, segundaDoDomingo,
} from './estoque.js';

type Contexto = { Bindings: Ambiente; Variables: { db: Db; morador: Morador } };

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
  if (err instanceof ErroIa) return c.json({ erro: err.message }, err.status);
  console.error(err);
  return c.json({ erro: 'Erro no servidor.' }, 500);
});
app.notFound((c) => c.json({ erro: 'Não encontrado.' }, 404));
app.route('/integracao', integracao as never);

/** Recusa mudanças vindas de outra origem e exige um morador conhecido. */
app.use('*', async (c, next) => {
  // O Nossa Rotina entra com o próprio token (src/integracao.ts), sem login de morador.
  if (new URL(c.req.url).pathname.startsWith('/api/integracao/')) return next();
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

/* ---------- semana ---------- */

app.get('/hoje', async (c) => c.json(await lerHoje(c.var.db, c.env.FUSO ?? 'America/Cuiaba', new Date())));

app.get('/semanas/:segunda', async (c) => c.json(publica(await lerSemana(c.var.db, lerSegunda(c.req.param('segunda'))))));

app.put('/semanas/:segunda/refeicoes', async (c) =>
  c.json(await salvarRefeicao(c.var.db, lerSegunda(c.req.param('segunda')), lerRefeicaoNova(await corpo(c)))));

app.delete('/semanas/:segunda/refeicoes/:dia/:momento/:pessoa', async (c) => {
  const dia = Number(c.req.param('dia'));
  if (!DIAS.includes(dia as Dia)) return c.json({ erro: 'Dia inválido.' }, 400);
  return c.json(await tirarRefeicao(c.var.db, lerSegunda(c.req.param('segunda')), dia as Dia, c.req.param('momento'), c.req.param('pessoa')));
});

app.put('/semanas/:segunda/doce', async (c) => {
  const id = ((await corpo(c)) as { receitaId?: unknown } | null)?.receitaId ?? null;
  if (id !== null && !Number.isInteger(id)) return c.json({ erro: 'Receita inválida.' }, 400);
  return c.json(await definirDoce(c.var.db, lerSegunda(c.req.param('segunda')), id as number | null));
});

app.post('/semanas/:segunda/aprovar', async (c) => c.json(await aprovarSemana(c.var.db, lerSegunda(c.req.param('segunda')), new Date())));

app.post('/semanas/:segunda/reabrir', async (c) => c.json(await reabrirSemana(c.var.db, lerSegunda(c.req.param('segunda')))));

app.patch('/refeicoes/:id/comida', async (c) => {
  const id = idDe(c.req.param('id'));
  const comida = ((await corpo(c)) as { comida?: unknown } | null)?.comida;
  if (typeof comida !== 'boolean') return c.json({ erro: 'Diga se foi comida.' }, 400);
  if (!id || !(await marcarComida(c.var.db, id, comida, new Date()))) return c.json({ erro: 'Refeição não encontrada.' }, 404);
  return c.body(null, 204);
});

/* ---------- compras ---------- */

app.get('/semanas/:segunda/compras', async (c) => c.json(await listarCompras(c.var.db, lerSegunda(c.req.param('segunda')))));

app.post('/semanas/:segunda/compras', async (c) =>
  c.json(await criarAvulso(c.var.db, lerSegunda(c.req.param('segunda')), lerAvulso(await corpo(c))), 201));

app.patch('/compras/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  const comprado = ((await corpo(c)) as { comprado?: unknown } | null)?.comprado;
  if (typeof comprado !== 'boolean') return c.json({ erro: 'Diga se foi comprado.' }, 400);
  if (!id || !(await marcarComprado(c.var.db, id, comprado))) return c.json({ erro: 'Item não encontrado.' }, 404);
  return c.body(null, 204);
});

app.delete('/compras/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  if (!id || !(await apagarAvulso(c.var.db, id))) return c.json({ erro: 'Item avulso não encontrado.' }, 404);
  return c.body(null, 204);
});

app.patch('/semanas/:segunda/refeicoes/:dia/:momento/:pessoa/fixada', async (c) => {
  const dia = Number(c.req.param('dia'));
  const fixada = ((await corpo(c)) as { fixada?: unknown } | null)?.fixada;
  if (!DIAS.includes(dia as Dia)) return c.json({ erro: 'Dia inválido.' }, 400);
  if (typeof fixada !== 'boolean') return c.json({ erro: 'Diga se fica fixada.' }, 400);
  return c.json(await fixarRefeicao(c.var.db, lerSegunda(c.req.param('segunda')), dia as Dia, c.req.param('momento'), c.req.param('pessoa'), fixada));
});

/* ---------- IA ---------- */

app.post('/semanas/:segunda/sugerir', async (c) => {
  const segunda = lerSegunda(c.req.param('segunda'));
  const pedido = ((await corpo(c)) as { pedido?: unknown } | null)?.pedido;
  if (pedido !== undefined && pedido !== null && (typeof pedido !== 'string' || pedido.length > 300)) {
    return c.json({ erro: 'O pedido pode ter até 300 letras.' }, 400);
  }
  return c.json(await sugerirSemana(c.var.db, geminiDe(c.env), segunda, typeof pedido === 'string' && pedido.trim() ? pedido.trim() : null));
});

app.post('/semanas/:segunda/alternativas', async (c) => {
  const segunda = lerSegunda(c.req.param('segunda'));
  const b = ((await corpo(c)) ?? {}) as { dia?: unknown; momento?: unknown; pessoa?: unknown };
  if (!DIAS.includes(b.dia as Dia) || !MOMENTOS.includes(b.momento as Momento) || !PESSOAS.includes(b.pessoa as Pessoa)) {
    return c.json({ erro: 'Diga o dia, a refeição e para quem.' }, 400);
  }
  return c.json(await sugerirAlternativas(c.var.db, geminiDe(c.env), segunda, { dia: b.dia as Dia, momento: b.momento as Momento, pessoa: b.pessoa as Pessoa }));
});

app.get('/propostas', async (c) => c.json(await listarPropostas(c.var.db)));

app.post('/propostas/:id/aprovar', async (c) => {
  const id = idDe(c.req.param('id'));
  const r = id ? await aprovarProposta(c.var.db, id) : null;
  return r ? c.json(r, 201) : c.json({ erro: 'Proposta não encontrada.' }, 404);
});

app.delete('/propostas/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  if (!id || !(await recusarProposta(c.var.db, id))) return c.json({ erro: 'Proposta não encontrada.' }, 404);
  return c.body(null, 204);
});

app.get('/ia/modelos', async (c) => c.json({ atual: c.env.GEMINI_MODELO ?? null, disponiveis: await listarModelos(c.env) }));

/* ---------- domingo ---------- */

app.get('/domingo', async (c) => c.json(await lerDomingo(c.var.db, await segundaDoDomingo(c.var.db, c.env.FUSO ?? 'America/Cuiaba', new Date()))));
app.get('/domingo/:segunda', async (c) => c.json(await lerDomingo(c.var.db, lerSegunda(c.req.param('segunda')))));

app.patch('/roteiro/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  const b = ((await corpo(c)) ?? {}) as { timer?: unknown; feito?: unknown };
  if (!id) return c.json({ erro: 'Passo não encontrado.' }, 404);
  let ok: boolean;
  if (typeof b.timer === 'boolean') ok = await iniciarPasso(c.var.db, id, new Date(), b.timer);
  else if (typeof b.feito === 'boolean') ok = await concluirPasso(c.var.db, id, new Date(), b.feito);
  else return c.json({ erro: 'Diga se inicia o timer ou conclui o passo.' }, 400);
  return ok ? c.body(null, 204) : c.json({ erro: 'Passo não encontrado.' }, 404);
});

app.post('/domingo/:segunda/finalizar', async (c) =>
  c.json(await finalizarDomingo(c.var.db, lerSegunda(c.req.param('segunda')), c.env.FUSO ?? 'America/Cuiaba', new Date())));

/* ---------- congelador ---------- */

app.get('/estoque', async (c) => c.json(await listarEstoque(c.var.db)));
app.post('/estoque', async (c) => c.json(await adicionarLote(c.var.db, await corpo(c), c.env.FUSO ?? 'America/Cuiaba', new Date()), 201));
app.patch('/estoque/:id', async (c) => {
  const id = idDe(c.req.param('id'));
  const q = ((await corpo(c)) as { quantidade?: unknown } | null)?.quantidade;
  if (!id || !(await ajustarLote(c.var.db, id, q))) return c.json({ erro: 'Lote não encontrado.' }, 404);
  return c.json(await listarEstoque(c.var.db));
});
app.post('/estoque/montar', async (c) => c.json(await montarComEstoque(c.var.db, await corpo(c), new Date())));
