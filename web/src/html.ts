/** HTML seguro por template: todo valor interpolado é escapado, a não ser que venha de `html`. */

export class Html {
  constructor(readonly texto: string) {}
  toString(): string { return this.texto; }
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapa = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

type Valor = string | number | boolean | null | undefined | Html | Valor[];

function emTexto(v: Valor): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Html) return v.texto;
  if (Array.isArray(v)) return v.map(emTexto).join('');
  return escapa(String(v));
}

export function html(partes: TemplateStringsArray, ...valores: Valor[]): Html {
  return new Html(partes.reduce((acc, p, i) => acc + p + (i < valores.length ? emTexto(valores[i]!) : ''), ''));
}

/** Ícones de traço (24×24), decorativos. */
const CAMINHOS = {
  livro: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  cesta: '<path d="M3 4h2l2.4 11h11.2L21 8H6.2"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
  floco: '<path d="M12 2v20M4.2 7l15.6 10M4.2 17l15.6-10M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  voltar: '<path d="M15 18l-6-6 6-6"/>',
  estrela: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  panela: '<path d="M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M2 10h20M9 6c0-1 1-2 3-2s3 1 3 2"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  brilho: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  avancar: '<path d="M9 18l6-6-6-6"/>',
  lixo: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
export type Icone = keyof typeof CAMINHOS;

export function icone(nome: Icone, tamanho = 22, preenchido = false): Html {
  return new Html(`<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="${preenchido ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CAMINHOS[nome]}</svg>`);
}
