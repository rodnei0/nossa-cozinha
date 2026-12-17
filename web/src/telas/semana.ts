/** Semana: os blocos do domingo (gerados pela roleta ou escolhidos), as porções e a aprovação. */
import { proximaSegunda, segundaDe, somaDias, textoDaSemana } from '../../../comum/datas.js';
import { BLOCOS_POR_CATEGORIA, impedimentosDeAprovar, validarBlocos } from '../../../comum/regras.js';
import { CATEGORIAS, NOMES_CATEGORIA, type Categoria, type Semana } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { dataDeHoje, receitas as todasReceitas } from '../estado.js';
import { html, icone, type Html } from '../html.js';
import { blocosPorCategoria, nomeDaSemana, opcoesDoBloco } from '../semana-tela.js';
import { etiquetaLactose, mostraErro, redesenha } from './comum.js';

const buscaSemana = (segunda: string) => api<Semana>(`/semanas/${segunda}`);

/** Frase de cada categoria: quantos cabem e para quê. */
const DICA: Record<Categoria, string> = {
  proteina: 'até 2 por semana',
  carboidrato: 'arroz, mandioca, batata…',
  leguminosa: 'opcional',
  legume: 'opcional, até 2',
  salada: 'fica na geladeira',
  lanche: 'para as jantas, até 2',
  doce: 'opcional',
};

export async function telaSemana(alvo: HTMLElement, [segundaPedida]: string[]): Promise<void> {
  const hoje = await dataDeHoje();
  const segunda = segundaPedida && segundaDe(segundaPedida) === segundaPedida ? segundaPedida : proximaSegunda(hoje);
  const s = await buscaSemana(segunda);
  const grupos = blocosPorCategoria(s);
  const problemas = validarBlocos(s.blocos, s.receitas, s.semanaPassada, s.limites);
  const impedimentos = impedimentosDeAprovar(s.blocos, problemas);
  const rascunho = s.status === 'rascunho';
  const comAviso = new Set(problemas.filter((p) => p.receitaId).map((p) => p.receitaId!));

  const bloco = (b: (typeof grupos)[Categoria][number]): Html => html`<div class="bloco ${comAviso.has(b.receitaId) ? 'com-aviso' : ''}">
    <a class="textos" href="#/receitas/${b.receitaId}">
      <span class="nome">${b.receita.nome}</span>
      <span class="linha-etiquetas">${b.receita.lactose !== 'sem' ? etiquetaLactose(b.receita.lactose) : ''}${b.receita.nova ? html`<span class="etiqueta troca">para experimentar</span>` : ''}${b.fixado ? html`<span class="etiqueta neutra">fixo</span>` : ''}</span>
    </a>
    ${rascunho ? html`<div class="porcoes" role="group" aria-label="Porções de ${b.receita.nome}">
        <button class="passo-qtd" data-porcoes="${b.receitaId}" data-valor="${b.porcoes - 1}" aria-label="Uma porção a menos" ${b.porcoes <= 1 ? html`disabled` : ''}>−</button>
        <span class="qtd">${b.porcoes}</span>
        <button class="passo-qtd" data-porcoes="${b.receitaId}" data-valor="${b.porcoes + 1}" aria-label="Uma porção a mais">+</button>
      </div>
      <div class="acoes-bloco">
        <button class="icone-botao" data-trocar="${b.receitaId}" aria-label="Trocar ${b.receita.nome} por outra">${icone('brilho', 20)}</button>
        <button class="icone-botao" data-fixar="${b.receitaId}" data-valor="${!b.fixado}" aria-pressed="${b.fixado}" aria-label="${b.fixado ? 'Desafixar' : 'Fixar'} ${b.receita.nome}">${icone('estrela', 20, b.fixado)}</button>
        <button class="icone-botao" data-tirar="${b.receitaId}" aria-label="Tirar ${b.receita.nome}">${icone('x', 20)}</button>
      </div>`
    : html`<span class="qtd-fixa">${b.porcoes} ${b.porcoes === 1 ? 'porção' : 'porções'}</span>`}
  </div>`;

  const secao = (c: Categoria): Html => {
    const lista = grupos[c];
    const cabe = lista.length < BLOCOS_POR_CATEGORIA[c].max;
    return html`<section class="secao-lista">
      <h2 class="titulo-secao">${NOMES_CATEGORIA[c]} <span class="dica">· ${DICA[c]}</span></h2>
      ${lista.length ? html`<div class="lista blocos">${lista.map(bloco)}</div>` : ''}
      ${rascunho && cabe ? html`<a class="botao claro adicionar" href="#/semana/${segunda}/escolher/${c}">${icone('mais', 18)}Escolher</a>` : ''}
      ${!rascunho && !lista.length ? html`<p class="vazio">—</p>` : ''}
    </section>`;
  };

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">${nomeDaSemana(segunda, hoje)} · ${textoDaSemana(segunda)}</p><h1>Domingo de preparo</h1></div>
      <div style="display:flex">
        <a class="icone-botao" href="#/semana/${somaDias(segunda, -7)}" aria-label="Semana anterior">${icone('voltar')}</a>
        <a class="icone-botao" href="#/semana/${somaDias(segunda, 7)}" aria-label="Semana seguinte">${icone('avancar')}</a>
      </div>
    </header>
    ${rascunho
      ? html`<button class="botao grande contorno" id="gerar">${icone('brilho', 20)}${s.blocos.length ? 'Gerar de novo' : 'Gerar semana'}</button>
        <p class="sobre" style="font-weight:500">A roleta sorteia o que fazer no domingo, sem repetir a semana passada e pulando o que já tem no congelador. Toque em ${icone('brilho', 14)} para trocar um bloco, ${icone('estrela', 14)} para fixar (gerar de novo não mexe nele).</p>`
      : html`<div class="aviso info" role="status">Semana aprovada. A lista de compras e o roteiro do domingo já estão prontos.</div>`}
    ${CATEGORIAS.map(secao)}
    ${problemas.length ? html`<div class="avisos">
      ${problemas.map((p) => html`<div class="aviso ${p.gravidade === 'erro' ? 'erro' : 'info'}">${p.mensagem}</div>`)}
    </div>` : ''}
    ${rascunho
      ? html`<button class="botao grande" id="aprovar" ${impedimentos.length ? html`disabled aria-describedby="falta"` : ''}>Aprovar e gerar lista de compras</button>
        ${impedimentos.length && !problemas.length ? html`<p class="sobre" id="falta" style="text-align:center">${impedimentos[0]}</p>` : ''}`
      : html`<div class="acoes">
          <a class="botao" href="#/compras/${segunda}">Lista de compras</a>
          <a class="botao claro" href="#/domingo/${segunda}">Roteiro do domingo</a>
          ${s.status === 'aprovada' ? html`<button class="botao claro" id="reabrir">Reabrir para mudar</button>` : ''}
        </div>`}
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    <nav class="links-banco" aria-label="Banco de receitas">
      <a href="#/receitas">Receitas</a><a href="#/experimentar">Para experimentar</a><a href="#/ingredientes">Ingredientes</a><a href="#/guia">Guia</a>
    </nav>`.texto;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  const faz = async (b: HTMLButtonElement, pedido: () => Promise<unknown>) => {
    b.disabled = true;
    mostraErro(erro, null);
    try { await pedido(); redesenha(); } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
  };
  alvo.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (b.id === 'gerar') {
      if (s.blocos.some((x) => !x.fixado) && !confirm('Gerar de novo troca os blocos que não estão fixados. Continuar?')) return;
      void faz(b, () => api(`/semanas/${segunda}/gerar`, 'POST'));
    } else if (d.porcoes) void faz(b, () => api(`/semanas/${segunda}/blocos`, 'PUT', { receitaId: Number(d.porcoes), porcoes: Number(d.valor) }));
    else if (d.trocar) void faz(b, () => api(`/semanas/${segunda}/blocos/${d.trocar}/trocar`, 'POST'));
    else if (d.fixar) void faz(b, () => api(`/semanas/${segunda}/blocos/${d.fixar}/fixado`, 'PATCH', { fixado: d.valor === 'true' }));
    else if (d.tirar) void faz(b, () => api(`/semanas/${segunda}/blocos/${d.tirar}`, 'DELETE'));
    else if (b.id === 'aprovar') {
      b.disabled = true;
      api(`/semanas/${segunda}/aprovar`, 'POST').then(() => { location.hash = `#/compras/${segunda}`; })
        .catch((e: Error) => { mostraErro(erro, e.message); b.disabled = false; });
    } else if (b.id === 'reabrir') {
      if (!confirm('Reabrir a semana? A lista de compras é refeita quando aprovar de novo (o que já foi marcado continua marcado).')) return;
      void faz(b, () => api(`/semanas/${segunda}/reabrir`, 'POST'));
    }
  });
}

/* ---------- escolher a receita de um bloco ---------- */

export async function telaEscolherBloco(alvo: HTMLElement, [segunda, categoriaTexto]: string[]): Promise<void> {
  const categoria = (CATEGORIAS as readonly string[]).includes(categoriaTexto!) ? categoriaTexto as Categoria : 'proteina';
  const [s, todas, hoje] = await Promise.all([buscaSemana(segunda!), todasReceitas(), dataDeHoje()]);
  const opcoes = opcoesDoBloco(categoria, todas, s);
  const antes = new Set(s.semanaPassada);
  const linha = (r: (typeof opcoes)[number]) => html`<button class="escolha" data-receita="${r.id}">
    <span class="textos"><span class="nome">${r.nome}${r.favorita ? ' ★' : ''}</span>
      <small>${[r.nova ? 'para experimentar' : '', antes.has(r.id) ? 'estava na semana passada' : '', r.lactose === 'contem' ? 'contém lactose' : '']
        .filter(Boolean).join(' · ') || r.finalizacao}</small></span>
    ${etiquetaLactose(r.lactose)}</button>`;
  const doDia = opcoes.filter((r) => !r.nova);
  const novas = opcoes.filter((r) => r.nova);

  alvo.innerHTML = html`
    <a class="botao claro" href="#/semana/${segunda}" style="align-self:flex-start;min-height:40px">${icone('voltar', 18)}Semana</a>
    <header class="topo"><div><p class="sobre">${nomeDaSemana(segunda!, hoje)} · ${textoDaSemana(segunda!)}</p><h1>${NOMES_CATEGORIA[categoria]}</h1></div></header>
    ${s.status !== 'rascunho' ? html`<div class="aviso info">A semana já foi aprovada. Reabra para mudar.</div>` : ''}
    ${doDia.length ? html`<section class="cartao" style="gap:0"><div class="escolhas">${doDia.map(linha)}</div></section>` : html`<p class="vazio">Nenhuma receita nesta categoria.</p>`}
    ${novas.length ? html`<h2 class="secao">Para experimentar</h2><section class="cartao" style="gap:0"><div class="escolhas">${novas.map(linha)}</div></section>` : ''}
    <div class="aviso erro" id="erro" role="alert" hidden></div>`.texto;

  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-receita]');
    if (!b) return;
    b.disabled = true;
    try {
      await api(`/semanas/${segunda}/blocos`, 'PUT', { receitaId: Number(b.dataset.receita) });
      location.hash = `#/semana/${segunda}`;
    } catch (e) { mostraErro(alvo.querySelector('#erro'), (e as Error).message); b.disabled = false; }
  });
}
