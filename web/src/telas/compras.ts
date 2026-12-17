/** Compras: a lista da semana por loja e seção, com progresso, item avulso e de onde cada item veio. */
import { proximaSegunda, segundaDe, somaDias, textoCurto } from '../../../comum/datas.js';
import { formataQuantidade } from '../../../comum/regras.js';
import { LOJAS, NOMES_LOJA, NOMES_SECAO, type ItemDeCompra, type Loja, type Semana } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { dataDeHoje } from '../estado.js';
import { html, icone } from '../html.js';
import { agruparCompras } from '../semana-tela.js';
import { mostraErro, opcoes } from './comum.js';

/** A aba fica lembrada enquanto o app está aberto. */
let lojaAtual: Loja = 'supermercado';

export async function telaCompras(alvo: HTMLElement, [segundaPedida]: string[]): Promise<void> {
  const hoje = await dataDeHoje();
  const segunda = segundaPedida && segundaDe(segundaPedida) === segundaPedida ? segundaPedida : proximaSegunda(hoje);
  const [s, itens] = await Promise.all([api<Semana>(`/semanas/${segunda}`), api<ItemDeCompra[]>(`/semanas/${segunda}/compras`)]);
  const domingo = somaDias(segunda, -1);
  let abertos = new Set<number>();

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">Para o domingo, ${textoCurto(domingo)}</p><h1>Compras</h1></div>
      <button class="botao redondo" id="novo" aria-label="Adicionar item" aria-expanded="false">${icone('mais', 20)}</button>
    </header>
    <form class="cartao" id="form-avulso" hidden novalidate>
      <label class="campo"><span>Item</span><input name="texto" maxlength="60" placeholder="Ex.: detergente, café" required></label>
      <div class="grade">
        <label class="campo"><span>Onde</span><select name="loja">${opcoes(NOMES_LOJA, lojaAtual)}</select></label>
        <label class="campo"><span>Seção</span><select name="secao">${opcoes(NOMES_SECAO, 'outros')}</select></label>
      </div>
      <div class="aviso erro" id="erro-avulso" role="alert" hidden></div>
      <button class="botao" type="submit">Pôr na lista</button>
    </form>
    ${s.status === 'rascunho' && !itens.some((i) => !i.avulso) ? html`<div class="aviso info">
      A lista do cardápio aparece quando o cardápio desta semana for aprovado. <a href="#/semana/${segunda}">Ir para a semana</a>
    </div>` : ''}
    ${s.status === 'rascunho' && itens.some((i) => !i.avulso) ? html`<div class="aviso info">
      O cardápio foi reaberto: a lista abaixo é a da última aprovação e se refaz quando aprovar de novo.
    </div>` : ''}
    <div role="tablist" class="abas" id="abas"></div>
    <div id="lista" style="display:flex;flex-direction:column;gap:12px"></div>
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    <div class="acoes" style="justify-content:center">
      <a class="botao claro" href="#/compras/${somaDias(segunda, -7)}" style="flex:0">${icone('voltar', 18)}</a>
      <a class="botao claro" href="#/semana/${segunda}">Cardápio da semana</a>
      <a class="botao claro" href="#/compras/${somaDias(segunda, 7)}" style="flex:0" aria-label="Lista da semana seguinte">${icone('avancar', 18)}</a>
    </div>`.texto;

  const elAbas = alvo.querySelector<HTMLElement>('#abas')!;
  const elLista = alvo.querySelector<HTMLElement>('#lista')!;
  const erro = alvo.querySelector<HTMLElement>('#erro');
  const form = alvo.querySelector<HTMLFormElement>('#form-avulso')!;
  const novo = alvo.querySelector<HTMLButtonElement>('#novo')!;

  const desenha = () => {
    elAbas.innerHTML = html`${LOJAS.map((l) => html`<button role="tab" data-loja="${l}" aria-selected="${l === lojaAtual}">${NOMES_LOJA[l]} · ${itens.filter((i) => i.loja === l).length}</button>`)}`.texto;
    const daLoja = itens.filter((i) => i.loja === lojaAtual);
    const comprados = daLoja.filter((i) => i.comprado).length;
    const pct = daLoja.length ? Math.round((comprados / daLoja.length) * 100) : 0;
    const secoes = agruparCompras(itens, lojaAtual);
    elLista.innerHTML = html`
      <div class="progresso">
        <div class="textos"><span>${comprados} de ${daLoja.length} no carrinho</span><span>Do cardápio${daLoja.some((i) => i.avulso) ? ' + avulsos' : ''}</span></div>
        <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="${daLoja.length}" aria-valuenow="${comprados}" aria-label="Itens no carrinho"><div style="width:${pct}%"></div></div>
      </div>
      ${secoes.length ? secoes.map((sec) => html`<section class="secao-compras">
        <h2 class="${sec.zero ? 'zero' : ''}">${sec.nome}</h2>
        ${sec.itens.map((i) => html`<div class="item-compra ${i.comprado ? 'comprado' : ''}">
          <label><input type="checkbox" data-comprado="${i.id}" ${i.comprado ? html`checked` : ''}><span class="nome">${i.nome}</span>
            <button type="button" class="qtd" data-origem="${i.id}" aria-expanded="${abertos.has(i.id)}" aria-label="De onde veio ${i.nome}">${i.avulso ? 'avulso' : formataQuantidade(i.quantidade, i.unidade, true)}</button></label>
          ${abertos.has(i.id) ? html`<div class="origem"><span>${i.avulso ? 'Item avulso' : `De: ${i.receitas.join(', ')}`}</span>
            ${i.avulso ? html`<button type="button" class="icone-botao" data-apaga="${i.id}" aria-label="Tirar ${i.nome} da lista">${icone('lixo', 18)}</button>` : ''}</div>` : ''}
        </div>`)}
      </section>`) : html`<p class="vazio">Nada para o ${NOMES_LOJA[lojaAtual].toLowerCase()}.</p>`}`.texto;
  };

  novo.addEventListener('click', () => {
    form.hidden = !form.hidden;
    novo.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) form.querySelector<HTMLInputElement>('input[name=texto]')!.focus();
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(form);
    try {
      const item = await api<ItemDeCompra>(`/semanas/${segunda}/compras`, 'POST', { texto: d.get('texto'), loja: d.get('loja'), secao: d.get('secao') });
      itens.push(item);
      lojaAtual = item.loja;
      form.reset();
      form.hidden = true;
      novo.setAttribute('aria-expanded', 'false');
      mostraErro(alvo.querySelector('#erro-avulso'), null);
      desenha();
    } catch (e) { mostraErro(alvo.querySelector('#erro-avulso'), (e as Error).message); }
  });
  alvo.addEventListener('change', async (ev) => {
    const caixa = ev.target as HTMLInputElement;
    if (!caixa.dataset.comprado) return;
    const item = itens.find((i) => i.id === Number(caixa.dataset.comprado));
    if (!item) return;
    item.comprado = caixa.checked;
    desenha();
    try { await api(`/compras/${item.id}`, 'PATCH', { comprado: item.comprado }); } catch (e) {
      item.comprado = !item.comprado;
      desenha();
      mostraErro(erro, (e as Error).message);
    }
  });
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.loja) { lojaAtual = b.dataset.loja as Loja; desenha(); return; }
    if (b.dataset.origem) {
      ev.preventDefault(); // não marca o item ao tocar na quantidade
      const id = Number(b.dataset.origem);
      abertos = new Set(abertos.has(id) ? [...abertos].filter((x) => x !== id) : [...abertos, id]);
      desenha();
      return;
    }
    if (b.dataset.apaga) {
      const id = Number(b.dataset.apaga);
      try {
        await api(`/compras/${id}`, 'DELETE');
        itens.splice(itens.findIndex((i) => i.id === id), 1);
        desenha();
      } catch (e) { mostraErro(erro, (e as Error).message); }
    }
  });
  desenha();
}
