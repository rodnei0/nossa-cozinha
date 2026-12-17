import { describe, expect, it } from 'vitest';
import { estrategiaDoPedido, podeGuardar } from './pwa.js';

const ORIGEM = 'https://cozinha.rodnei.dev';
const e = (caminho: string, metodo = 'GET', navegacao = false, origem = ORIGEM) =>
  estrategiaDoPedido(new URL(caminho, origem), ORIGEM, metodo, navegacao);

describe('app instalado', () => {
  it('API nunca passa pelo cache; arquivos com hash vêm do cache; a página vem da rede com cópia', () => {
    expect(e('/api/hoje')).toBe('nada');
    expect(e('/api/semanas/2026-12-21/aprovar', 'POST')).toBe('nada');
    expect(e('/assets/index-abc123.js')).toBe('cache-primeiro');
    expect(e('/', 'GET', true)).toBe('rede-com-copia');
    expect(e('/receitas', 'GET', true)).toBe('rede-com-copia');
    expect(e('/icones/192.png')).toBe('rede-com-copia');
    expect(e('/manifest.webmanifest')).toBe('rede-com-copia');
    expect(e('/sw.js')).toBe('rede');
  });

  it('não mexe em outro site nem em método que não é GET', () => {
    expect(e('/cdn-cgi/access/login', 'GET', true, 'https://casa.cloudflareaccess.com')).toBe('nada');
    expect(e('/assets/x.js', 'POST')).toBe('nada');
  });

  it('só guarda resposta completa do próprio site', () => {
    const ok = { ok: true, status: 200, type: 'basic', redirected: false };
    expect(podeGuardar(ok)).toBe(true);
    expect(podeGuardar({ ...ok, redirected: true })).toBe(false);
    expect(podeGuardar({ ...ok, type: 'opaqueredirect', ok: false, status: 0 })).toBe(false);
    expect(podeGuardar({ ...ok, status: 206 })).toBe(false);
    expect(podeGuardar({ ...ok, ok: false, status: 500 })).toBe(false);
  });
});
