/** Hoje: almoço e janta do dia, como finalizar, sequência de domingos e lactose da semana. */
import { diaDaGrade, diaDaSemana, proximaSegunda, textoDoDia } from '../../../comum/datas.js';
import { lactoseNaSemana, quemCome } from '../../../comum/regras.js';
import { MOMENTOS, NOMES_MOMENTO, type Hoje, type RefeicaoDaSemana } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { estado, guardaHoje } from '../estado.js';
import { comUnidade } from '../domingo-tela.js';
import { html, icone, type Html } from '../html.js';
import { daCelula, porId, resumoDaRefeicao, textoLactose } from '../semana-tela.js';
import { etiquetaLactose, mostraErro, redesenha } from './comum.js';

const textoSequencia = (n: number) => (n === 0 ? 'Comece no domingo' : n === 1 ? '1 domingo' : `${n} domingos seguidos`);

export async function telaHoje(alvo: HTMLElement): Promise<void> {
  const h = await api<Hoje>('/hoje');
  guardaHoje(h.data);
  const s = h.semana;
  const receitas = porId(s.receitas);
  const dia = diaDaGrade(h.data);
  const eu = estado.eu?.id ?? 'rodnei';
  const lactose = lactoseNaSemana({ refeicoes: s.refeicoes, receitas: s.receitas });

  const cartao = (r: RefeicaoDaSemana, dividida: boolean): Html => {
    const res = resumoDaRefeicao(r, receitas);
    const principal = r.receitaId !== null ? receitas.get(r.receitaId) : undefined;
    const lactase = res.lactose === 'contem' && quemCome(r.pessoa).includes('rodnei') && s.limites.rodnei !== null;
    const trocar = s.status === 'rascunho' ? `#/semana/${s.segunda}/${r.dia}/${r.momento}` : `#/semana/${s.segunda}`;
    return html`<section class="cartao refeicao-hoje ${r.comidaEm ? 'comida' : ''}">
      <div class="alto">
        <span class="momento ${r.momento}">${NOMES_MOMENTO[r.momento]}${dividida ? ` · ${r.pessoa === 'rodnei' ? 'Rodnei' : 'Erika'}` : ''}</span>
        ${etiquetaLactose(res.lactose)}
      </div>
      <h2>${res.titulo}</h2>
      ${res.detalhe ? html`<p class="acomp">${res.detalhe}</p>` : ''}
      ${principal ? html`<div class="finalizar">${icone('panela', 20)}<p>Finalizar: ${principal.finalizacao}.</p></div>` : ''}
      ${lactase ? html`<div class="aviso erro">Contém lactose: lembrar da lactase${r.pessoa === 'ambos' ? ' (Rodnei)' : ''}.</div>` : ''}
      ${r.comidaEm
        ? html`<button class="botao claro" data-comida="${r.id}" data-valor="false">${icone('relogio', 18)}Comido · desfazer</button>`
        : html`<button class="botao" data-comida="${r.id}" data-valor="true">Marcar como comido</button>`}
      <div class="linha-botoes">
        <a class="botao claro cresce" href="${trocar}">Trocar</a>
        ${principal ? html`<a class="botao claro cresce" href="#/receitas/${principal.id}">Ver receita</a>` : ''}
      </div>
    </section>`;
  };

  const doDia = dia ? MOMENTOS.map((m) => {
    const refs = daCelula(s.refeicoes, dia, m);
    // Célula dividida: primeiro a refeição de quem está usando.
    const ordenadas = [...refs].sort((a, b) => Number(b.pessoa === eu) - Number(a.pessoa === eu));
    return ordenadas.map((r) => cartao(r, refs.length > 1));
  }) : [];
  const fimDeSemana = !dia ? (diaDaSemana(h.data) === 6
    ? html`<section class="cartao"><h2 style="font-size:18px;font-weight:800">Sábado é dia de compras</h2>
        <p class="sobre" style="font-weight:500">A lista da próxima semana está em Compras, separada por supermercado e atacarejo.</p>
        <a class="botao" href="#/compras/${proximaSegunda(h.data)}">Abrir a lista</a></section>`
    : html`<section class="cartao"><h2 style="font-size:18px;font-weight:800">Domingo é dia de preparo</h2>
        <p class="sobre" style="font-weight:500">O roteiro sai do cardápio aprovado da semana que vem.</p>
        <a class="botao" href="#/domingo">Abrir o roteiro</a>
        <a class="botao claro" href="#/semana/${proximaSegunda(h.data)}">Ver o cardápio</a></section>`) : '';

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">${textoDoDia(h.data)}</p><h1>Hoje</h1></div>
      <div class="avatares" aria-label="Quem está usando: ${estado.eu?.nome ?? ''}">
        <span class="avatar rodnei ${eu === 'rodnei' ? 'eu' : ''}" aria-hidden="true">R</span>
        <span class="avatar erika ${eu === 'erika' ? 'eu' : ''}" aria-hidden="true">E</span>
      </div>
    </header>
    <div class="numeros">
      <div class="numero"><p class="rotulo">Sequência</p><p class="valor">${textoSequencia(h.sequencia)}</p></div>
      <div class="numero"><p class="rotulo">Lactose na semana</p><p class="valor">${textoLactose(lactose.rodnei, s.limites.rodnei)}</p></div>
    </div>
    ${h.descongelar.length ? html`<section class="aviso info"><strong>Hoje à noite, passe para a geladeira</strong> (para amanhã):<br>
      ${h.descongelar.map((x, n) => html`${n ? ', ' : ''}${x.nome} (${comUnidade(x.quantidade, x.unidade)})`)}.</section>` : ''}
    ${fimDeSemana}
    ${dia && doDia.flat().length === 0 ? html`<div class="aviso info">Nada no cardápio de hoje. <a href="#/semana/${s.segunda}">Montar a semana</a></div>` : ''}
    ${doDia}
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    <nav class="links-banco" aria-label="Banco de receitas">
      <a href="#/receitas">Receitas</a><a href="#/ingredientes">Ingredientes</a><a href="#/guia">Guia de congelamento</a>
    </nav>`.texto;

  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-comida]');
    if (!b) return;
    b.disabled = true;
    try {
      await api(`/refeicoes/${b.dataset.comida}/comida`, 'PATCH', { comida: b.dataset.valor === 'true' });
      redesenha();
    } catch (e) { mostraErro(alvo.querySelector('#erro'), (e as Error).message); b.disabled = false; }
  });
}
