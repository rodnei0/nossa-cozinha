import { randomBytes } from 'node:crypto';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import { eq } from 'drizzle-orm';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { Eu } from '../../comum/tipos.js';
import {
  COOKIE, apagarSessao, criarSessao, exigeLogin, moradorPorEmail, opcoesDoCookie, type Google,
} from './auth.js';
import {
  Invalido, arquivarReceita, bloquearIngrediente, criarIngrediente, criarReceita, favoritarReceita, lerIngrediente,
  lerReceita, lerReceitaNova, listarIngredientes, listarReceitas, mudarIngrediente, mudarReceita,
} from './cardapio.js';
import type { Config } from './config.js';
import type { Db } from './db/index.js';
import { moradores } from './db/schema.js';

export interface Dependencias {
  db: Db;
  config: Config;
  google: Google | null;
  /** Pasta com a tela já montada (web/dist). Em desenvolvimento o Vite serve a tela. */
  pastaWeb?: string;
}

const ESTADO = 'estado_login_cozinha';

/** Id numérico da rota, ou null. */
const idDe = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function criarApp(d: Dependencias): express.Express {
  const { db, config, google } = d;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // atrás do cloudflared
  app.use(cookieParser());
  app.use(express.json({ limit: '20kb' }));

  /* ---------- login ---------- */
  app.get('/auth/google', (_req, res) => {
    if (!google) { res.status(503).send(pagina('Login Google não configurado (GOOGLE_CLIENT_ID).')); return; }
    const estado = randomBytes(16).toString('base64url');
    res.cookie(ESTADO, estado, { ...opcoesDoCookie(config), maxAge: 10 * 60_000 });
    res.redirect(google.urlDeLogin(estado));
  });

  app.get('/auth/google/volta', async (req, res) => {
    const { code, state } = req.query;
    const esperado: unknown = req.cookies?.[ESTADO];
    res.clearCookie(ESTADO, opcoesDoCookie(config));
    if (!google || typeof code !== 'string' || typeof state !== 'string' || state !== esperado) {
      res.status(400).send(pagina('O login expirou ou veio de outro lugar.')); return;
    }
    let entrada;
    try { entrada = await google.entrar(code); } catch (e) {
      console.error('login google:', e);
      res.status(400).send(pagina('O Google não confirmou o login. Tente de novo.')); return;
    }
    const m = entrada ? await moradorPorEmail(db, entrada.email) : null;
    if (!m) { res.status(403).send(pagina('Esta conta Google não é de quem mora na casa.')); return; }
    const { token, expira } = await criarSessao(db, config, m.id);
    res.cookie(COOKIE, token, opcoesDoCookie(config, expira));
    res.redirect('/');
  });

  if (config.loginDev) {
    app.get('/auth/dev/:id', async (req, res) => {
      const id = req.params.id;
      if (!config.moradores.some((m) => m.id === id)) { res.status(404).end(); return; }
      const { token, expira } = await criarSessao(db, config, id);
      res.cookie(COOKIE, token, opcoesDoCookie(config, expira));
      res.redirect('/');
    });
  }

  app.post('/auth/sair', mesmaOrigem(config), async (req, res) => {
    const token: unknown = req.cookies?.[COOKIE];
    if (typeof token === 'string') await apagarSessao(db, token);
    res.clearCookie(COOKIE, opcoesDoCookie(config));
    res.status(204).end();
  });

  /* ---------- API (só com login) ---------- */
  const api = express.Router();
  api.use(mesmaOrigem(config));
  api.use(exigeLogin(db));

  api.get('/eu', async (req, res) => {
    const [m] = await db.select().from(moradores).where(eq(moradores.id, req.moradorId!));
    if (!m) { res.status(401).json({ erro: 'login' }); return; }
    const eu: Eu = { id: m.id, nome: m.nome, limiteLactose: m.limiteLactose };
    res.json(eu);
  });

  api.get('/ingredientes', async (_req, res) => { res.json(await listarIngredientes(db)); });

  api.post('/ingredientes', async (req, res) => {
    res.status(201).json(await criarIngrediente(db, lerIngrediente(req.body)));
  });

  api.put('/ingredientes/:id', async (req, res) => {
    const id = idDe(req.params.id);
    const r = id ? await mudarIngrediente(db, id, lerIngrediente(req.body)) : null;
    if (!r) { res.status(404).json({ erro: 'Ingrediente não encontrado.' }); return; }
    res.json(r);
  });

  api.patch('/ingredientes/:id/bloqueio', async (req, res) => {
    const id = idDe(req.params.id);
    const bloqueado = (req.body as { bloqueado?: unknown } | undefined)?.bloqueado;
    if (typeof bloqueado !== 'boolean') { res.status(400).json({ erro: 'Diga se fica bloqueado.' }); return; }
    const r = id ? await bloquearIngrediente(db, id, bloqueado) : null;
    if (!r) { res.status(404).json({ erro: 'Ingrediente não encontrado.' }); return; }
    res.json(r);
  });

  api.get('/receitas', async (_req, res) => { res.json(await listarReceitas(db)); });

  api.get('/receitas/:id', async (req, res) => {
    const id = idDe(req.params.id);
    const r = id ? await lerReceita(db, id) : null;
    if (!r) { res.status(404).json({ erro: 'Receita não encontrada.' }); return; }
    res.json(r);
  });

  api.post('/receitas', async (req, res) => {
    res.status(201).json(await criarReceita(db, lerReceitaNova(req.body)));
  });

  api.put('/receitas/:id', async (req, res) => {
    const id = idDe(req.params.id);
    const r = id ? await mudarReceita(db, id, lerReceitaNova(req.body)) : null;
    if (!r) { res.status(404).json({ erro: 'Receita não encontrada.' }); return; }
    res.json(r);
  });

  api.patch('/receitas/:id/favorita', async (req, res) => {
    const id = idDe(req.params.id);
    const favorita = (req.body as { favorita?: unknown } | undefined)?.favorita;
    if (typeof favorita !== 'boolean') { res.status(400).json({ erro: 'Diga se é favorita.' }); return; }
    if (!id || !(await favoritarReceita(db, id, favorita))) { res.status(404).json({ erro: 'Receita não encontrada.' }); return; }
    res.status(204).end();
  });

  api.delete('/receitas/:id', async (req, res) => {
    const id = idDe(req.params.id);
    if (!id || !(await arquivarReceita(db, id))) { res.status(404).json({ erro: 'Receita não encontrada.' }); return; }
    res.status(204).end();
  });

  app.use('/api', api);
  app.use('/api', (_req, res) => { res.status(404).json({ erro: 'Não encontrado.' }); });

  /* ---------- tela ---------- */
  if (d.pastaWeb) {
    const pasta = d.pastaWeb;
    app.use(express.static(pasta, { index: false, maxAge: '1y', immutable: true }));
    app.get(/^\/(?!api\/|auth\/).*/, (_req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile(path.join(pasta, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof Invalido) { res.status(400).json({ erro: err.message }); return; }
    if ((err as { type?: string }).type === 'entity.parse.failed') { res.status(400).json({ erro: 'Pedido inválido.' }); return; }
    console.error(err);
    if (!res.headersSent) res.status(500).json({ erro: 'Erro no servidor.' });
  });
  return app;
}

/** Recusa pedidos que mudam dados vindos de outra origem (além do cookie SameSite=Lax). */
function mesmaOrigem(config: Config) {
  const permitida = new URL(config.urlPublica).origin;
  return (req: Request, res: Response, next: NextFunction) => {
    const origem = req.get('origin');
    if (req.method !== 'GET' && origem && origem !== permitida) { res.status(403).json({ erro: 'Origem recusada.' }); return; }
    next();
  };
}

function pagina(msg: string): string {
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nossa Cozinha</title>
<body style="font:18px system-ui;background:#F6F5F0;color:#1F2421;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">
<div><p>${msg}</p><p><a style="color:#C2410C" href="/auth/google">Entrar com outra conta</a></p></div></body></html>`;
}
