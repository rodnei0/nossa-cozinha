/** Regras do app instalado (PWA): o que o service worker guarda. Funções puras, com testes em pwa.test.ts. */

export type Estrategia = 'rede' | 'cache-primeiro' | 'rede-com-copia' | 'nada';

/**
 * Como o service worker atende um pedido:
 * - a API nunca passa pelo cache (os dados mudam o tempo todo e dependem do login);
 * - arquivos do build com hash no nome (/assets/…) não mudam: cache primeiro;
 * - a página (navegação) e os ícones vêm da rede, com cópia para abrir sem internet;
 * - outro site ou outro método: o service worker não se mete.
 */
export function estrategiaDoPedido(url: URL, origem: string, metodo: string, navegacao: boolean): Estrategia {
  if (metodo !== 'GET' || url.origin !== origem) return 'nada';
  if (url.pathname.startsWith('/api/')) return 'nada';
  if (url.pathname.startsWith('/assets/')) return 'cache-primeiro';
  if (navegacao || url.pathname === '/' || url.pathname === '/index.html') return 'rede-com-copia';
  if (url.pathname.startsWith('/icones/') || url.pathname === '/manifest.webmanifest') return 'rede-com-copia';
  return 'rede';
}

/** Só guarda resposta completa e do próprio site (redirecionamento do login do Access não entra). */
export const podeGuardar = (r: { ok: boolean; status: number; type: string; redirected: boolean }): boolean =>
  r.ok && r.status === 200 && r.type === 'basic' && !r.redirected;
