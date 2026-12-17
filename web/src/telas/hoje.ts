/** Hoje: a roleta do que comer com o que está pronto, o que já foi comido e o lembrete do domingo. */
import { diaDaSemana, proximaSegunda, textoDoDia } from '../../../comum/datas.js';
import { sortearRefeicao, trocarItem, type Sorteio } from '../../../comum/regras.js';
import { NOMES_CATEGORIA, NOMES_MOMENTO, type Hoje, type Lote, type Momento, type Pessoa } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { estado, guardaHoje, receitas as buscaReceitas } from '../estado.js';
import { html, icone, type Html } from '../html.js';
import { emLista, idsDoSorteio, momentoDaHora, pessoasDe, porId } from '../semana-tela.js';
import { etiquetaLactose, mostraErro, redesenha } from './comum.js';

const textoSequencia = (n: number) => (n === 0 ? 'Comece no domingo' : n === 1 ? '1 domingo' : `${n} domingos seguidos`);
const PESSOAS: [Pessoa, string][] = [['ambos', 'Os dois'], ['rodnei', 'Rodnei'], ['erika', 'Erika']];
const CHAVE_AMANHA = 'cozinha:amanha';

/** O que está na roleta (fica entre um redesenho e outro). */
let momento: Momento | null = null;
let pessoa: Pessoa = 'ambos';
let sorteio: Sorteio | null = null;

/** O sorteio para descongelar amanhã, guardado no aparelho com a data de hoje. */
function lerAmanha(hoje: string): Sorteio | null {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_AMANHA) ?? 'null') as { data: string; sorteio: Sorteio } | null;
    return g && g.data === hoje ? g.sorteio : null;
  } catch { return null; }
}

export async function telaHoje(alvo: HTMLElement): Promise<void> {
  const [h, lotes, receitas] = await Promise.all([api<Hoje>('/hoje'), api<Lote[]>('/estoque'), buscaReceitas()]);
  guardaHoje(h.data);
  const mapa = porId(receitas);
  const eu = estado.eu?.id ?? 'rodnei';
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Cuiaba' }).format(new Date()));
  momento ??= momentoDaHora(hora);
  const pessoas = pessoasDe(pessoa);
  const amanha = lerAmanha(h.data);
  const total = lotes.reduce((s, l) => s + l.quantidade, 0);

  const gira = () => { sorteio = sortearRefeicao(lotes, momento!, pessoas, h.data, Math.random, { evitar: h.recentes }); };
  if (sorteio === null && total > 0) gira();

  const nome = (id: number) => mapa.get(id)?.nome ?? lotes.find((l) => l.receitaId === id)?.nome ?? 'Receita';
  const lactase = sorteio?.itens.some((i) => mapa.get(i.receitaId)?.lactose === 'contem') && pessoa !== 'erika';

  const roleta: Html = total === 0
    ? html`<div class="aviso info">Nada pronto no congelador nem na geladeira. <a href="#/semana">Gere a semana</a> e prepare no domingo.</div>`
    : html`<section class="cartao roleta">
      <div class="segmentos" role="group" aria-label="Refeição">
        ${(['almoco', 'janta'] as Momento[]).map((m) => html`<button class="segmento" data-momento="${m}" aria-pressed="${m === momento}">${NOMES_MOMENTO[m]}</button>`)}
      </div>
      <div class="segmentos" role="group" aria-label="Para quem">
        ${PESSOAS.map(([p, t]) => html`<button class="segmento" data-pessoa="${p}" aria-pressed="${p === pessoa}">${t}</button>`)}
      </div>
      ${sorteio && sorteio.itens.length ? html`<ul class="sorteio" aria-live="polite">
        ${sorteio.itens.map((i) => html`<li>
          <span class="textos"><small>${NOMES_CATEGORIA[i.categoria]}</small>
            <a class="nome" href="#/receitas/${i.receitaId}">${nome(i.receitaId)}</a></span>
          ${mapa.get(i.receitaId) && mapa.get(i.receitaId)!.lactose !== 'sem' ? etiquetaLactose(mapa.get(i.receitaId)!.lactose) : ''}
          <button class="icone-botao" data-trocar="${i.categoria}" aria-label="Trocar ${NOMES_CATEGORIA[i.categoria].toLowerCase()}">${icone('brilho', 20)}</button>
        </li>`)}
      </ul>` : html`<p class="vazio">Nada pronto que dê para ${pessoas === 2 ? 'os dois' : 'uma pessoa'} ${momento === 'almoco' ? 'no almoço' : 'na janta'}.</p>`}
      ${sorteio?.falta.length ? html`<p class="sobre" style="font-weight:500">Acabou: ${emLista(sorteio.falta.map((c) => NOMES_CATEGORIA[c].toLowerCase()))}.</p>` : ''}
      ${lactase ? html`<div class="aviso erro">Contém lactose: lembrar da lactase${pessoa === 'ambos' ? ' (Rodnei)' : ''}.</div>` : ''}
      <div class="linha-botoes">
        <button class="botao claro cresce" id="girar">${icone('brilho', 18)}Girar de novo</button>
        <button class="botao cresce" id="comer" ${sorteio?.itens.length ? '' : html`disabled`}>Vamos comer isso</button>
      </div>
    </section>`;

  const comidas = h.comidas.length ? html`<section class="secao-lista"><h2 class="titulo-secao">Comido hoje</h2>
    <div class="lista">${h.comidas.map((c) => html`<div class="pronto-item">
      <span class="textos"><span class="nome">${emLista(c.receitas.map((r) => r.nome))}</span>
        <small>${NOMES_MOMENTO[c.momento]} · ${PESSOAS.find(([p]) => p === c.pessoa)![1]}</small></span>
      <button class="botao claro" data-desfazer="${c.id}" style="min-height:40px">Desfazer</button></div>`)}</div></section>` : '';

  // À noite: o que tirar do congelador para o almoço de amanhã.
  const paraAmanha = hora >= 18 && total > 0 ? html`<section class="cartao">
    <h2 style="font-size:17px;font-weight:800">Para amanhã</h2>
    ${amanha ? html`<p class="sobre" style="font-weight:500">Passe para a geladeira hoje: ${emLista(amanha.itens.map((i) => nome(i.receitaId)))}.</p>` : html`<p class="sobre" style="font-weight:500">Sorteie o almoço de amanhã para descongelar hoje à noite.</p>`}
    <button class="botao claro" id="amanha">${icone('floco', 18)}${amanha ? 'Sortear outro' : 'Sortear almoço de amanhã'}</button>
  </section>` : '';

  const fimDeSemana = diaDaSemana(h.data) === 6
    ? html`<section class="cartao"><h2 style="font-size:18px;font-weight:800">Sábado é dia de compras</h2>
        <p class="sobre" style="font-weight:500">A lista da próxima semana está em Compras.</p>
        <a class="botao" href="#/compras/${proximaSegunda(h.data)}">Abrir a lista</a></section>`
    : diaDaSemana(h.data) === 0
      ? html`<section class="cartao"><h2 style="font-size:18px;font-weight:800">Domingo é dia de preparo</h2>
        <a class="botao" href="#/domingo">Abrir o roteiro</a></section>` : '';

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">${textoDoDia(h.data)}</p><h1>O que vamos comer?</h1></div>
      <div class="avatares" aria-label="Quem está usando: ${estado.eu?.nome ?? ''}">
        <span class="avatar rodnei ${eu === 'rodnei' ? 'eu' : ''}" aria-hidden="true">R</span>
        <span class="avatar erika ${eu === 'erika' ? 'eu' : ''}" aria-hidden="true">E</span>
      </div>
    </header>
    ${roleta}
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    ${comidas}
    ${paraAmanha}
    ${fimDeSemana}
    <div class="numeros">
      <div class="numero"><p class="rotulo">Sequência</p><p class="valor">${textoSequencia(h.sequencia)}</p></div>
      <a class="numero" href="#/congelador"><p class="rotulo">Prontas</p><p class="valor">${total === 1 ? '1 porção' : `${total} porções`}</p></a>
    </div>
    <nav class="links-banco" aria-label="Banco de receitas">
      <a href="#/receitas">Receitas</a><a href="#/experimentar">Para experimentar</a><a href="#/guia">Guia de congelamento</a>
    </nav>`.texto;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.momento) { momento = d.momento as Momento; gira(); redesenha(); }
    else if (d.pessoa) { pessoa = d.pessoa as Pessoa; sorteio = null; redesenha(); }
    else if (d.trocar && sorteio) { sorteio = trocarItem(lotes, sorteio, d.trocar as never, momento!, pessoas, h.data, Math.random); redesenha(); }
    else if (b.id === 'girar') { gira(); redesenha(); }
    else if (b.id === 'amanha') {
      const s = sortearRefeicao(lotes, 'almoco', 2, h.data, Math.random, { soCongelador: true, evitar: h.recentes });
      localStorage.setItem(CHAVE_AMANHA, JSON.stringify({ data: h.data, sorteio: s }));
      redesenha();
    } else if (b.id === 'comer' && sorteio) {
      b.disabled = true;
      try {
        await api('/comidas', 'POST', { momento, pessoa, receitas: idsDoSorteio(sorteio) });
        sorteio = null;
        momento = momento === 'almoco' ? 'janta' : 'almoco';
        redesenha();
      } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
    } else if (d.desfazer) {
      b.disabled = true;
      try { await api(`/comidas/${d.desfazer}`, 'DELETE'); sorteio = null; redesenha(); } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
    }
  });
}
