/**
 * Quem está pedindo. O login é do Cloudflare Access (Google), na borda: aqui só conferimos o token
 * assinado que o Access manda e trocamos o e-mail pelo id do morador (MORADORES).
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface Ambiente {
  DB: D1Database;
  ASSETS?: Fetcher;
  /** Ex.: bitter-rice-980e.cloudflareaccess.com */
  TEAM_DOMAIN?: string;
  /** "Application Audience (AUD) Tag" da aplicação do Access. Vazio = app bloqueado. */
  POLICY_AUD?: string;
  /** Secret: "rodnei=email@gmail.com,erika=outro@gmail.com". */
  MORADORES?: string;
  FUSO?: string;
  /** Só em desenvolvimento e testes (.dev.vars): entra sem Access. Ignorado se POLICY_AUD estiver definido. */
  LOGIN_DEV?: string;
  /** Com LOGIN_DEV: e-mail de quem entra quando o pedido não diz (cabeçalho x-dev-email). */
  DEV_EMAIL?: string;
  /** Secret: token que o Nossa Rotina manda em /api/integracao/* (Authorization: Bearer). */
  TOKEN_INTEGRACAO?: string;
  /** Secret: chave da API do Gemini (Google AI Studio). */
  GEMINI_API_KEY?: string;
  /** Nome do modelo do Gemini (wrangler.jsonc). */
  GEMINI_MODELO?: string;
  /** Só nos testes: responde no lugar do Gemini (nunca chama a API de verdade). */
  IA_FALSA?: (pedido: { sistema: string; texto: string }) => Promise<string>;
}

const NOMES: Record<string, string> = { rodnei: 'Rodnei', erika: 'Erika' };

export interface Morador { id: string; nome: string }

/** MORADORES="rodnei=email@gmail.com,erika=outro@gmail.com" → e-mail (minúsculo) → morador. */
export function lerMoradores(valor: string | undefined): Map<string, Morador> {
  const mapa = new Map<string, Morador>();
  for (const par of (valor ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [id, email] = par.split('=').map((x) => x.trim());
    if (!id || !email || !email.includes('@')) throw new Error(`MORADORES inválido perto de "${par}"`);
    mapa.set(email.toLowerCase(), { id, nome: NOMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1) });
  }
  return mapa;
}

/** As chaves públicas do Access ficam guardadas por isolate (o jose já faz cache e renova). */
const chaves = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

async function emailDoAccess(req: Request, env: Ambiente): Promise<string | null> {
  const token = req.headers.get('cf-access-jwt-assertion');
  if (!token || !env.TEAM_DOMAIN || !env.POLICY_AUD) return null;
  let jwks = chaves.get(env.TEAM_DOMAIN);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://${env.TEAM_DOMAIN}/cdn-cgi/access/certs`));
    chaves.set(env.TEAM_DOMAIN, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: `https://${env.TEAM_DOMAIN}`, audience: env.POLICY_AUD });
    return typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export type Quem =
  | { ok: true; morador: Morador }
  | { ok: false; status: 401 | 403 | 503; erro: string };

export async function quemPede(req: Request, env: Ambiente): Promise<Quem> {
  const aud = env.POLICY_AUD?.trim();
  let email: string | null;
  if (aud) {
    email = await emailDoAccess(req, { ...env, POLICY_AUD: aud });
    if (!email) return { ok: false, status: 401, erro: 'login' };
  } else if (env.LOGIN_DEV === '1') {
    email = (req.headers.get('x-dev-email') ?? env.DEV_EMAIL ?? '').toLowerCase() || null;
    if (!email) return { ok: false, status: 401, erro: 'login' };
  } else {
    return { ok: false, status: 503, erro: 'Acesso bloqueado: configure o Cloudflare Access (POLICY_AUD), veja o README.' };
  }
  const morador = lerMoradores(env.MORADORES).get(email);
  if (!morador) return { ok: false, status: 403, erro: 'Esta conta não é de quem mora na casa.' };
  return { ok: true, morador };
}
