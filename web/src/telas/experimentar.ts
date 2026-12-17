import { NOMES_CONGELA, type Receita } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { esquece, receitas } from '../estado.js';
import { html } from '../html.js';
import { GRUPOS, abasDeReceitas, doDiaADia, grupoDaReceita, ingredientesNovos, nomeDaFonte, paraExperimentar } from '../receitas-abas.js';
import { etiquetaLactose, mostraErro } from './comum.js';

const cartao = (r: Receita, todas: Receita[]) => {
  const novos = ingredientesNovos(r, todas);
  return html`<section class="cartao experimentar">
    <a href="#/receitas/${r.id}" style="text-decoration:none;color:inherit;display:grid;gap:6px">
      <strong style="font-size:16.5px">${r.nome}</strong>
      <span class="linha-etiquetas">${etiquetaLactose(r.lactose)}<span class="etiqueta neutra">${NOMES_CONGELA[r.congela]}</span>${novos.size ? html`<span class="etiqueta troca">${novos.size} ${novos.size === 1 ? 'ingrediente novo' : 'ingredientes novos'}</span>` : ''}</span>
      <span class="ingredientes">${r.itens.map((i, n) => html`${n ? ', ' : ''}${novos.has(i.ingredienteId) ? html`<strong>${i.nome}</strong>` : i.nome}`)}</span>
    </a>
    <div class="acoes" style="justify-content:space-between;align-items:center">
      ${r.fonte ? html`<a class="fonte" href="${r.fonte}" target="_blank" rel="noopener noreferrer">Ver em ${nomeDaFonte(r.fonte)}</a>` : html`<span></span>`}
      <button class="botao" style="flex:0 0 auto;padding:0 22px" data-feita="${r.id}">Já fiz</button>
    </div>
  </section>`;
};

/** Receitas novas para experimentar. "Já fiz" leva a receita para o dia a dia (e para as sugestões). */
export async function telaExperimentar(alvo: HTMLElement): Promise<void> {
  const todas = await receitas();
  const novas = paraExperimentar(todas);
  alvo.innerHTML = html`
    <header class="topo"><div><p class="sobre">${doDiaADia(todas).length} no dia a dia</p><h1>Receitas</h1></div></header>
    ${abasDeReceitas('experimentar', novas.length)}
    <p class="sobre" style="font-weight:500">Receitas parecidas com as de vocês para provar. Fez e gostou? Toque em <strong>Já fiz</strong> e ela passa a entrar nas sugestões. Não gostou? Abra e arquive. Em <strong>negrito</strong>, os ingredientes que vocês ainda não usam.</p>
    ${novas.length
      ? GRUPOS.map((g) => {
        const doGrupo = novas.filter((r) => grupoDaReceita(r) === g);
        return doGrupo.length ? html`<h2 class="secao">${g}</h2><div style="display:grid;gap:12px">${doGrupo.map((r) => cartao(r, todas))}</div>` : '';
      })
      : html`<p class="vazio">Nada para experimentar agora.</p>`}
    <div class="aviso erro" id="erro" role="alert" hidden></div>`.texto;

  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-feita]');
    if (!b) return;
    b.disabled = true;
    try {
      await api(`/receitas/${b.dataset.feita}/feita`, 'PATCH');
      esquece('receitas');
      await telaExperimentar(alvo);
    } catch (e) { b.disabled = false; mostraErro(alvo.querySelector('#erro'), (e as Error).message); }
  });
}
