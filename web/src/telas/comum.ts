/** Pedaços de tela usados em mais de um lugar. */
import { NOMES_LACTOSE, type Lactose } from '../../../comum/tipos.js';
import { html, type Html } from '../html.js';

export const etiquetaLactose = (l: Lactose): Html => html`<span class="etiqueta ${l}">${NOMES_LACTOSE[l]}</span>`;

export const pontoLactose = (l: Lactose): Html =>
  html`<span class="ponto ${l}" role="img" aria-label="${NOMES_LACTOSE[l]}" title="${NOMES_LACTOSE[l]}"></span>`;

/** Mostra uma mensagem de erro no lugar indicado (ou some com ela). */
export function mostraErro(lugar: HTMLElement | null, mensagem: string | null): void {
  if (!lugar) return;
  lugar.hidden = !mensagem;
  lugar.textContent = mensagem ?? '';
}

/** `<option>`s de um select a partir de um dicionário de nomes. */
export function opcoes<T extends string>(nomes: Record<T, string>, escolhido: T | null, desligados: T[] = []): Html {
  return html`${(Object.keys(nomes) as T[]).map((v) =>
    html`<option value="${v}" ${v === escolhido ? html`selected` : ''} ${desligados.includes(v) ? html`disabled` : ''}>${nomes[v]}</option>`)}`;
}

/** Desenha a tela atual de novo, num `alvo` novo (os ouvintes antigos vão embora com o antigo). */
export const redesenha = (): void => { window.dispatchEvent(new HashChangeEvent('hashchange')); };
