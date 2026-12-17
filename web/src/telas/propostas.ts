/** Receitas novas que a IA sugeriu: só entram no banco depois de aprovadas aqui. */
import { formataQuantidade } from '../../../comum/regras.js';
import { NOMES_EQUIPAMENTO, NOMES_REFEICAO, NOMES_TIPO, type Proposta, type Receita } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { esquece, ingredientes } from '../estado.js';
import { html, icone } from '../html.js';
import { etiquetaLactose, mostraErro, pontoLactose, redesenha } from './comum.js';

export async function telaPropostas(alvo: HTMLElement): Promise<void> {
  const [lista, ings] = await Promise.all([api<Proposta[]>('/propostas'), ingredientes()]);
  const ing = new Map(ings.map((i) => [i.id, i]));
  alvo.innerHTML = html`
    <a class="botao claro" href="#/semana" style="align-self:flex-start;min-height:40px">${icone('voltar', 18)}Cardápio</a>
    <header class="topo"><div><p class="sobre">Sugeridas pela IA</p><h1>Receitas novas</h1></div></header>
    <p class="sobre" style="font-weight:500">Elas só entram no banco de receitas (e no cardápio) depois de aprovadas. O prazo no congelador fica em branco: preencha pelo guia ao editar.</p>
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    ${lista.length === 0 ? html`<p class="vazio">Nenhuma receita esperando aprovação.</p>` : ''}
    ${lista.map((p) => html`<section class="cartao">
      <p class="sobre">${NOMES_TIPO[p.receita.tipo]} · ${NOMES_REFEICAO[p.receita.refeicao]}</p>
      <h2 style="font-size:19px;font-weight:800">${p.receita.nome}</h2>
      <div class="acoes" style="gap:6px">${etiquetaLactose(p.receita.lactose)}</div>
      ${p.motivo ? html`<p style="font-size:14px;line-height:1.5">${p.motivo}</p>` : ''}
      <div class="lista">${p.receita.itens.map((i) => {
        const x = ing.get(i.ingredienteId);
        return html`<div class="item">${x ? pontoLactose(x.lactose) : ''}<span class="nome">${x?.nome ?? '?'}</span><span class="qtd-receita">${formataQuantidade(i.quantidade, i.unidade)}</span></div>`;
      })}</div>
      ${p.receita.passos?.length ? html`<ol class="passos">${p.receita.passos.map((s) => html`<li>${s.texto} <span class="sobre">· ${NOMES_EQUIPAMENTO[s.equipamento]}, ${s.minutos} min</span></li>`)}</ol>` : ''}
      <div class="acoes">
        <button class="botao" data-aprova="${p.id}">Aprovar</button>
        <button class="botao perigo" data-recusa="${p.id}">Recusar</button>
      </div>
    </section>`)}`.texto;

  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-aprova], button[data-recusa]');
    if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.aprova) {
        const r = await api<Receita>(`/propostas/${b.dataset.aprova}/aprovar`, 'POST');
        esquece('receitas');
        location.hash = `#/receitas/${r.id}/editar`;
      } else {
        await api(`/propostas/${b.dataset.recusa}`, 'DELETE');
        redesenha();
      }
    } catch (e) { mostraErro(alvo.querySelector('#erro'), (e as Error).message); b.disabled = false; }
  });
}
