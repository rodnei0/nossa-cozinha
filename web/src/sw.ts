/// <reference lib="webworker" />
/**
 * Service worker do app instalado. Guarda a casca da tela (HTML, JS, CSS, ícones) para abrir rápido e
 * sem internet; a API vai sempre à rede. Regras em pwa.ts.
 */
import { estrategiaDoPedido, podeGuardar } from './pwa.js';

declare const self: ServiceWorkerGlobalScope;
declare const __VERSAO__: string;

const CACHE = `cozinha-${__VERSAO__}`;

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icones/192.png'])).catch(() => undefined));
  void self.skipWaiting();
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome);
    await self.clients.claim();
  })());
});

async function guarda(pedido: Request | string, resposta: Response): Promise<void> {
  if (!podeGuardar(resposta)) return;
  const c = await caches.open(CACHE);
  await c.put(pedido, resposta);
}

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  const navegacao = ev.request.mode === 'navigate';
  const estrategia = estrategiaDoPedido(url, self.location.origin, ev.request.method, navegacao);
  if (estrategia === 'nada' || estrategia === 'rede') return;

  if (estrategia === 'cache-primeiro') {
    ev.respondWith((async () => {
      const guardada = await caches.match(ev.request);
      if (guardada) return guardada;
      const r = await fetch(ev.request);
      void guarda(ev.request, r.clone());
      return r;
    })());
    return;
  }

  // Rede com cópia: a página sempre a mais nova; sem internet, a última que abriu.
  ev.respondWith((async () => {
    try {
      const r = await fetch(ev.request);
      void guarda(navegacao ? '/' : ev.request, r.clone());
      return r;
    } catch (erro) {
      const guardada = await caches.match(navegacao ? '/' : ev.request);
      if (guardada) return guardada;
      throw erro;
    }
  })());
});
