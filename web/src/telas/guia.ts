import {
  COMO_CONGELAR, COMO_DESCONGELAR, FINALIZACOES, NAO_CONGELAR, PRAZOS, REAQUECER, type ItemDoGuia,
} from '../../../comum/guia.js';
import { normaliza } from '../../../comum/regras.js';
import { html, icone } from '../html.js';

const tabela = (itens: ItemDoGuia[], coluna: string) => html`<div class="cartao" style="padding:6px 10px;overflow-x:auto">
  <table class="tabela"><thead><tr><th>Alimento</th><th>${coluna}</th><th>Dica</th></tr></thead>
  <tbody>${itens.map((i) => html`<tr><td>${i.alimento}</td><td style="white-space:nowrap">${i.prazo}</td><td>${i.dica}</td></tr>`)}</tbody></table>
</div>`;

export async function telaGuia(alvo: HTMLElement): Promise<void> {
  alvo.innerHTML = html`
    <header><p class="sobre">Prazos de qualidade a -18 °C</p><h1>Guia de congelamento</h1></header>
    <label class="busca">${icone('busca', 18)}<input type="search" id="busca" placeholder="Buscar alimento" aria-label="Buscar alimento"></label>
    <div id="conteudo"></div>`.texto;

  const conteudo = alvo.querySelector<HTMLElement>('#conteudo')!;
  const desenha = (termo: string) => {
    const acha = (l: ItemDoGuia[]) => l.filter((i) => !termo || normaliza(`${i.alimento} ${i.dica}`).includes(termo));
    const prazos = acha(PRAZOS);
    const nao = acha(NAO_CONGELAR);
    conteudo.style.cssText = 'display:flex;flex-direction:column;gap:14px';
    conteudo.innerHTML = html`
      ${prazos.length ? html`<h2 class="secao">Quanto tempo dura</h2>${tabela(prazos, 'Prazo')}` : ''}
      ${nao.length ? html`<h2 class="secao">Não congelar ou com ressalva</h2>${tabela(nao, 'Congela?')}` : ''}
      ${!prazos.length && !nao.length ? html`<p class="vazio">Nada no guia com esse nome.</p>` : ''}
      ${termo ? '' : html`
        <h2 class="secao">Como congelar</h2>
        <div class="cartao"><ol class="passos">${COMO_CONGELAR.map((p) => html`<li>${p}</li>`)}</ol></div>
        <h2 class="secao">Como descongelar</h2>
        <div class="cartao"><ul class="passos">${COMO_DESCONGELAR.map((p) => html`<li>${p}</li>`)}</ul></div>
        <h2 class="secao">Como finalizar</h2>
        <div class="lista">${FINALIZACOES.map((f) => html`<div class="item" style="align-items:flex-start;padding:10px 0;flex-direction:column;gap:2px"><strong style="font-size:14.5px">${f.como}</strong><span class="sobre" style="font-weight:500">${f.para}</span></div>`)}</div>
        <div class="aviso info">${REAQUECER}</div>
        <p class="sobre" style="font-weight:500">Comida guardada sempre congelada é segura; o prazo é de qualidade. Fontes: guias de extensão da Kansas State University e da Mississippi State University, baseados no USDA.</p>`}`.texto;
  };
  alvo.querySelector<HTMLInputElement>('#busca')!.addEventListener('input', (ev) => desenha(normaliza((ev.target as HTMLInputElement).value)));
  desenha('');
}
