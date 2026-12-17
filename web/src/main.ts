import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import './estilo.css';
import type { Eu } from '../../comum/tipos.js';
import { ErroDaApi, api } from './api.js';
import { estado } from './estado.js';
import { html, icone, type Icone } from './html.js';
import { telaGuia } from './telas/guia.js';
import { telaIngredientes } from './telas/ingredientes.js';
import { telaEditarReceita, telaReceita } from './telas/receita.js';
import { telaReceitas } from './telas/receitas.js';

const tela = document.getElementById('tela')!;
const nav = document.getElementById('navegacao')!;

/** Uma tela desenha dentro de `alvo`, que é novo a cada navegação (os ouvintes não se acumulam). */
export type Tela = (alvo: HTMLElement, params: string[]) => Promise<void>;

const ROTAS: [RegExp, Tela, string][] = [
  [/^#\/receitas\/nova$/, telaEditarReceita, 'receitas'],
  [/^#\/receitas\/(\d+)\/editar$/, telaEditarReceita, 'receitas'],
  [/^#\/receitas\/(\d+)$/, telaReceita, 'receitas'],
  [/^#\/ingredientes$/, telaIngredientes, 'ingredientes'],
  [/^#\/guia$/, telaGuia, 'guia'],
  [/^#\/receitas$/, telaReceitas, 'receitas'],
];

const ABAS: [string, string, Icone][] = [
  ['receitas', 'Receitas', 'livro'],
  ['ingredientes', 'Ingredientes', 'cesta'],
  ['guia', 'Guia', 'floco'],
];

function desenhaNav(atual: string): void {
  nav.hidden = false;
  nav.innerHTML = html`${ABAS.map(([id, nome, ic]) => html`<a href="#/${id}" ${atual === id ? html`aria-current="page"` : ''}>${icone(ic)}${nome}</a>`)}`.texto;
}

let navegacao = 0;
async function navega(): Promise<void> {
  const minha = ++navegacao;
  const hash = location.hash || '#/receitas';
  const rota = ROTAS.find(([re]) => re.test(hash));
  if (!rota) { location.replace('#/receitas'); return; }
  const [re, desenha, aba] = rota;
  desenhaNav(aba);
  const alvo = document.createElement('div');
  alvo.style.display = 'contents';
  try {
    await desenha(alvo, (re.exec(hash) ?? []).slice(1));
    if (minha !== navegacao) return; // a pessoa já foi para outra tela
    tela.replaceChildren(alvo);
    window.scrollTo(0, 0);
  } catch (e) {
    if (minha !== navegacao) return;
    if (e instanceof ErroDaApi && [401, 403, 503].includes(e.status)) { mostraEntrar(e); return; }
    tela.innerHTML = html`<div class="aviso erro" role="alert">${(e as Error).message}</div>`.texto;
  }
}

/**
 * O login é do Cloudflare Access, antes de a tela carregar. Se a API recusar mesmo assim,
 * é sessão expirada (401: recarregar leva ao login) ou conta de fora da casa (403).
 */
function mostraEntrar(erro: ErroDaApi): void {
  nav.hidden = true;
  const expirou = erro.status === 401;
  tela.innerHTML = html`<div class="entrar"><div class="cartao">
    ${icone('panela', 40)}
    <h1>Nossa Cozinha</h1>
    <p class="sobre">${expirou ? 'Sua sessão expirou.' : erro.message}</p>
    ${expirou
      ? html`<a class="botao" href="/">Entrar de novo</a>`
      : html`<a class="botao claro" href="/cdn-cgi/access/logout">Entrar com outra conta</a>`}
  </div></div>`.texto;
}

async function iniciar(): Promise<void> {
  try {
    estado.eu = await api<Eu>('/eu');
  } catch (e) {
    if (e instanceof ErroDaApi && [401, 403, 503].includes(e.status)) { mostraEntrar(e); return; }
    throw e;
  }
  window.addEventListener('hashchange', () => { void navega(); });
  await navega();
}

void iniciar();
