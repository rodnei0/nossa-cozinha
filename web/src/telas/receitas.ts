import {
  LACTOSES, NOMES_CONGELA, NOMES_LACTOSE, NOMES_REFEICAO, NOMES_TIPO, TIPOS_DE_RECEITA, type Receita,
} from '../../../comum/tipos.js';
import { api } from '../api.js';
import { estado, receitas } from '../estado.js';
import { FILTRO_VAZIO, filtra, ordena, type Filtro } from '../filtros.js';
import { html, icone } from '../html.js';
import { abasDeReceitas, doDiaADia, paraExperimentar } from '../receitas-abas.js';
import { etiquetaLactose } from './comum.js';

/** O filtro fica guardado ao abrir uma receita e voltar. */
const filtro: Filtro = { ...FILTRO_VAZIO };

const linhaDaReceita = (r: Receita) => html`<div class="receita">
  <a href="#/receitas/${r.id}">
    <span class="nome">${r.nome}</span>
    <span class="meta">${NOMES_TIPO[r.tipo]} · ${NOMES_REFEICAO[r.refeicao]} · ${r.finalizacao}</span>
    <span class="linha-etiquetas">${etiquetaLactose(r.lactose)}<span class="etiqueta neutra">${NOMES_CONGELA[r.congela]}</span></span>
  </a>
  <button class="icone-botao" data-favorita="${r.id}" aria-pressed="${r.favorita}" aria-label="${r.favorita ? 'Tirar das favoritas' : 'Marcar como favorita'}">${icone('estrela', 22, r.favorita)}</button>
</div>`;

export async function telaReceitas(alvo: HTMLElement): Promise<void> {
  const todas = doDiaADia(await receitas());
  const novas = paraExperimentar(estado.receitas ?? []).length;

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">${todas.length} receitas</p><h1>Receitas</h1></div>
      <a class="botao redondo" href="#/receitas/nova" aria-label="Nova receita">${icone('mais', 20)}</a>
    </header>
    ${abasDeReceitas('todas', novas)}
    <label class="busca">${icone('busca', 18)}<input type="search" id="busca" placeholder="Buscar receita ou ingrediente" aria-label="Buscar receita ou ingrediente"></label>
    <div class="chips" role="group" aria-label="Tipo">
      <button class="chip" data-tipo="">Todas</button>
      ${TIPOS_DE_RECEITA.map((t) => html`<button class="chip" data-tipo="${t}">${NOMES_TIPO[t]}</button>`)}
    </div>
    <div class="chips" role="group" aria-label="Lactose e outros filtros">
      ${LACTOSES.map((l) => html`<button class="chip" data-lactose="${l}">${NOMES_LACTOSE[l]}</button>`)}
      <button class="chip" data-favoritas>Favoritas</button>
      <button class="chip" data-congela>Congela</button>
    </div>
    <div id="resultado"></div>`.texto;

  const busca = alvo.querySelector<HTMLInputElement>('#busca')!;
  busca.value = filtro.busca;
  const resultado = alvo.querySelector<HTMLElement>('#resultado')!;

  const atualiza = () => {
    for (const b of alvo.querySelectorAll<HTMLButtonElement>('[data-tipo]')) b.setAttribute('aria-pressed', String((b.dataset.tipo || null) === filtro.tipo));
    for (const b of alvo.querySelectorAll<HTMLButtonElement>('[data-lactose]')) b.setAttribute('aria-pressed', String(b.dataset.lactose === filtro.lactose));
    alvo.querySelector('[data-favoritas]')!.setAttribute('aria-pressed', String(filtro.soFavoritas));
    alvo.querySelector('[data-congela]')!.setAttribute('aria-pressed', String(filtro.soCongela));
    const lista = ordena(filtra(todas, filtro));
    resultado.innerHTML = lista.length
      ? html`<div class="lista">${lista.map(linhaDaReceita)}</div>`.texto
      : html`<p class="vazio">Nenhuma receita com esses filtros.</p>`.texto;
  };

  busca.addEventListener('input', () => { filtro.busca = busca.value; atualiza(); });
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.tipo !== undefined) filtro.tipo = (b.dataset.tipo || null) as Filtro['tipo'];
    else if (b.dataset.lactose) filtro.lactose = filtro.lactose === b.dataset.lactose ? null : b.dataset.lactose as Filtro['lactose'];
    else if (b.hasAttribute('data-favoritas')) filtro.soFavoritas = !filtro.soFavoritas;
    else if (b.hasAttribute('data-congela')) filtro.soCongela = !filtro.soCongela;
    else if (b.dataset.favorita) {
      const r = todas.find((x) => x.id === Number(b.dataset.favorita));
      if (!r) return;
      r.favorita = !r.favorita;
      atualiza();
      try { await api(`/receitas/${r.id}/favorita`, 'PATCH', { favorita: r.favorita }); } catch { r.favorita = !r.favorita; atualiza(); }
      return;
    } else return;
    atualiza();
  });
  atualiza();
}
