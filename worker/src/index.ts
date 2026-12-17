/**
 * Entrada do Worker. /api/* é a API (Hono); o resto são os arquivos da tela, servidos pelo Cloudflare
 * direto de web/dist (wrangler.jsonc, "assets"), atrás do login do Access.
 */
import type { Ambiente } from './acesso.js';
import { app } from './app.js';

export default {
  fetch(req: Request, env: Ambiente, ctx: ExecutionContext): Response | Promise<Response> {
    if (new URL(req.url).pathname.startsWith('/api/')) return app.fetch(req, env, ctx);
    if (env.ASSETS) return env.ASSETS.fetch(req);
    return new Response('Não encontrado.', { status: 404 });
  },
} satisfies ExportedHandler<Ambiente>;
