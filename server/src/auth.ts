import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import type { Config } from './config.js';
import type { Db } from './db/index.js';
import { moradores, sessoes } from './db/schema.js';

export const COOKIE = 'sessao_cozinha';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/** O que o app precisa do Google. Separado para os testes trocarem por um falso. */
export interface Google {
  urlDeLogin(estado: string): string;
  /** Troca o código da volta do Google pelo e-mail verificado. null se o e-mail não é verificado. */
  entrar(codigo: string): Promise<{ email: string } | null>;
}

/** Login Google só com e-mail: a agenda continua com o Nossa Rotina. */
export function googleDeVerdade(config: Config): Google | null {
  if (!config.google) return null;
  const { clientId, clientSecret } = config.google;
  const cliente = new OAuth2Client({ clientId, clientSecret, redirectUri: `${config.urlPublica}/auth/google/volta` });
  return {
    urlDeLogin: (estado) => cliente.generateAuthUrl({
      scope: ['openid', 'email'], state: estado, prompt: 'select_account',
    }),
    async entrar(codigo) {
      const { tokens } = await cliente.getToken(codigo);
      if (!tokens.id_token) return null;
      const ticket = await cliente.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const p = ticket.getPayload();
      if (!p?.email || !p.email_verified) return null;
      return { email: p.email.toLowerCase() };
    },
  };
}

export async function moradorPorEmail(db: Db, email: string) {
  const [m] = await db.select().from(moradores).where(eq(moradores.email, email.toLowerCase()));
  return m ?? null;
}

export async function criarSessao(db: Db, config: Config, moradorId: string): Promise<{ token: string; expira: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expira = new Date(Date.now() + config.diasDeSessao * 864e5);
  await db.insert(sessoes).values({ tokenHash: hash(token), moradorId, expiraEm: expira });
  await db.delete(sessoes).where(lt(sessoes.expiraEm, new Date()));
  return { token, expira };
}

export async function apagarSessao(db: Db, token: string): Promise<void> {
  await db.delete(sessoes).where(eq(sessoes.tokenHash, hash(token)));
}

export function opcoesDoCookie(config: Config, expira?: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.urlPublica.startsWith('https://'),
    path: '/',
    ...(expira ? { expires: expira } : {}),
  };
}

declare global {
  namespace Express {
    interface Request {
      moradorId?: string;
    }
  }
}

/** Exige uma sessão de morador. Responde 401 se não houver. */
export function exigeLogin(db: Db) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token: unknown = req.cookies?.[COOKIE];
    if (typeof token === 'string' && token) {
      const [s] = await db.select({ moradorId: sessoes.moradorId }).from(sessoes)
        .where(and(eq(sessoes.tokenHash, hash(token)), gt(sessoes.expiraEm, new Date())));
      if (s) { req.moradorId = s.moradorId; next(); return; }
    }
    res.status(401).json({ erro: 'login' });
  };
}
