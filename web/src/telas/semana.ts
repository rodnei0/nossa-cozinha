/** Semana: a grade do cardápio, a escolha de cada refeição e do doce, e a aprovação. */
import { proximaSegunda, segundaDe, somaDias, textoDaSemana, textoDoDia, dataDoDia } from '../../../comum/datas.js';
import {
  errosNovos, impedimentosDeAprovar, lactoseNaSemana, quemCome, validarSemana, type RefeicaoDaRegra,
} from '../../../comum/regras.js';
import {
  DIAS, MOMENTOS, NOMES_DIA, NOMES_LACTOSE, NOMES_MOMENTO, NOMES_PAPEL, PAPEIS,
  type Alternativa, type Dia, type Momento, type Pessoa, type Proposta, type Receita, type RefeicaoNova, type Semana, type Sugestao,
} from '../../../comum/tipos.js';
import { api } from '../api.js';
import { dataDeHoje, receitas as todasReceitas } from '../estado.js';
import { html, icone, type Html } from '../html.js';
import {
  acompanhamentosPadrao, acompanhamentosPossiveis, daCelula, porId, principaisPara, resumoDaRefeicao, textoLactose,
} from '../semana-tela.js';
import { mostraErro, pontoLactose, redesenha } from './comum.js';

const DIA_CURTO: Record<Dia, string> = { 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex' };

/** "Próxima semana", "Esta semana" ou "Semana passada", conforme a data de hoje. */
export function nomeDaSemana(segunda: string, hoje: string): string {
  const atual = segundaDe(hoje);
  if (segunda === atual) return 'Esta semana';
  if (segunda === proximaSegunda(hoje)) return 'Próxima semana';
  if (segunda === somaDias(atual, -7)) return 'Semana passada';
  return 'Semana';
}

const buscaSemana = (segunda: string) => api<Semana>(`/semanas/${segunda}`);

/** Explicação da última sugestão da IA, mostrada uma vez ao redesenhar a semana. */
let mensagemIa: string | null = null;

/** Linhas da semana para as regras. */
const paraRegra = (s: Semana): RefeicaoDaRegra[] => s.refeicoes.map(({ dia, momento, pessoa, receitaId, acompanhamentos }) => ({ dia, momento, pessoa, receitaId, acompanhamentos }));

function celula(s: Semana, dia: Dia, momento: Momento, receitas: Map<number, Receita>, comErro: boolean): Html {
  const refs = daCelula(s.refeicoes, dia, momento);
  const editavel = s.status === 'rascunho';
  const destino = editavel ? `#/semana/${s.segunda}/${dia}/${momento}` : null;
  if (refs.length === 0) {
    return editavel
      ? html`<a class="celula vazia ${comErro ? 'com-erro' : ''}" href="${destino}" aria-label="Escolher ${NOMES_MOMENTO[momento].toLowerCase()} de ${NOMES_DIA[dia].toLowerCase()}">${icone('mais', 16)}Escolher</a>`
      : html`<span class="celula vazia">—</span>`;
  }
  const lactase = refs.some((r) => quemCome(r.pessoa).includes('rodnei') && resumoDaRefeicao(r, receitas).lactose === 'contem');
  const partes = refs.map((r) => {
    const res = resumoDaRefeicao(r, receitas);
    const rodnei = quemCome(r.pessoa).includes('rodnei') && res.lactose === 'contem' && s.limites.rodnei !== null;
    return html`<div class="parte">
      ${r.pessoa !== 'ambos' ? html`<p class="quem">${r.pessoa === 'rodnei' ? 'Rodnei' : 'Erika'}</p>` : ''}
      <p class="prato">${res.titulo}${r.fixada ? html` <span class="fixo" title="Fixado: a IA não troca">fixo</span>` : ''}</p>
      ${r.receitaId === null && res.detalhe ? html`<p class="detalhe">${res.detalhe}</p>` : ''}
      ${rodnei ? html`<span class="selo">Lactase</span>` : pontoLactose(res.lactose)}
    </div>`;
  });
  const href = destino ?? (refs[0]!.receitaId ? `#/receitas/${refs[0]!.receitaId}` : null);
  return href
    ? html`<a class="celula ${lactase ? 'lactase' : ''} ${comErro ? 'com-erro' : ''}" href="${href}">${partes}</a>`
    : html`<div class="celula ${lactase ? 'lactase' : ''}">${partes}</div>`;
}

export async function telaSemana(alvo: HTMLElement, [segundaPedida]: string[]): Promise<void> {
  const hoje = await dataDeHoje();
  const segunda = segundaPedida && segundaDe(segundaPedida) === segundaPedida ? segundaPedida : proximaSegunda(hoje);
  const [s, propostas] = await Promise.all([buscaSemana(segunda), api<Proposta[]>('/propostas')]);
  const receitas = porId(s.receitas);
  const entrada = { refeicoes: paraRegra(s), doceReceitaId: s.doceReceitaId, receitas: s.receitas, limites: s.limites };
  const problemas = validarSemana(entrada);
  const impedimentos = impedimentosDeAprovar(entrada);
  const comErro = new Set(problemas.filter((p) => p.gravidade === 'erro' && p.dia).map((p) => `${p.dia}:${p.momento}`));
  const lactose = lactoseNaSemana(entrada);
  const doce = s.doceReceitaId !== null ? receitas.get(s.doceReceitaId) : undefined;
  const rascunho = s.status === 'rascunho';
  const limiteRodnei = s.limites.rodnei;

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">${nomeDaSemana(segunda, hoje)} · ${textoDaSemana(segunda)}</p><h1>Cardápio</h1></div>
      <div style="display:flex">
        <a class="icone-botao" href="#/semana/${somaDias(segunda, -7)}" aria-label="Semana anterior">${icone('voltar')}</a>
        <a class="icone-botao" href="#/semana/${somaDias(segunda, 7)}" aria-label="Semana seguinte">${icone('avancar')}</a>
      </div>
    </header>
    ${rascunho ? html`<div class="linha-botoes">
      <button class="botao contorno cresce" id="sugerir">${icone('brilho', 18)}Sugerir de novo</button>
      <button class="botao claro" id="abre-pedido" aria-expanded="false">Pedido livre</button>
    </div>
    <form class="cartao" id="form-pedido" hidden novalidate>
      <label class="campo"><span>O que vocês querem nesta semana?</span>
        <textarea name="pedido" maxlength="300" rows="2" placeholder="Ex.: essa semana quero cabotiá" style="padding:10px 12px;min-height:64px"></textarea></label>
      <button class="botao" type="submit">${icone('brilho', 18)}Pedir à IA</button>
    </form>
    <div class="aviso info" id="aviso-ia" role="status" ${mensagemIa ? '' : html`hidden`}>${mensagemIa ?? ''}</div>
    ${s.refeicoes.some((r) => r.fixada) ? html`<p class="sobre" style="font-weight:500">A IA mantém as refeições marcadas como "fixo".</p>` : ''}`
    : html`<div class="aviso info" role="status">Cardápio aprovado. A lista de compras já está pronta.</div>`}
    <div class="grade-semana">
      <div class="linha cabeca"><span></span><span>Almoço</span><span>Janta</span></div>
      ${DIAS.map((d) => html`<div class="linha"><span class="dia">${DIA_CURTO[d]}</span>${MOMENTOS.map((m) => celula(s, d, m, receitas, comErro.has(`${d}:${m}`)))}</div>`)}
    </div>
    <div class="legenda">
      <span>${pontoLactose('sem')}Sem lactose</span>
      <span>${pontoLactose('troca')}Troca zero lactose</span>
      <span>${pontoLactose('contem')}Contém lactose</span>
    </div>
    <div class="numeros">
      <div class="numero ${limiteRodnei !== null && lactose.rodnei > limiteRodnei ? 'alerta' : ''}">
        <p class="rotulo">Lactose (Rodnei)</p><p class="valor">${textoLactose(lactose.rodnei, limiteRodnei)}</p>
      </div>
      ${rascunho
        ? html`<a class="numero" href="#/semana/${segunda}/doce"><p class="rotulo">Doce da semana</p><p class="valor">${doce?.nome ?? 'Escolher'}</p></a>`
        : html`<div class="numero"><p class="rotulo">Doce da semana</p><p class="valor">${doce?.nome ?? 'Sem doce'}</p></div>`}
    </div>
    ${problemas.length || (rascunho && s.refeicoes.length && impedimentos.length) ? html`<div class="avisos">
      ${problemas.map((p) => html`<div class="aviso ${p.gravidade === 'erro' ? 'erro' : 'info'}">${p.mensagem}</div>`)}
    </div>` : ''}
    ${rascunho
      ? html`<button class="botao grande" id="aprovar" ${impedimentos.length ? html`disabled aria-describedby="falta"` : ''}>Aprovar e gerar lista de compras</button>
        ${impedimentos.length && !problemas.length ? html`<p class="sobre" id="falta" style="text-align:center">${impedimentos[0]}</p>` : ''}`
      : html`<div class="acoes">
          <a class="botao" href="#/compras/${segunda}">Ver lista de compras</a>
          ${s.status === 'aprovada' ? html`<button class="botao claro" id="reabrir">Reabrir para mudar</button>` : ''}
        </div>`}
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    ${propostas.length ? html`<a class="numero" href="#/propostas"><p class="rotulo">Receitas novas da IA</p>
      <p class="valor">${propostas.length === 1 ? '1 esperando aprovação' : `${propostas.length} esperando aprovação`}</p></a>` : ''}
    <nav class="links-banco" aria-label="Banco de receitas">
      <a href="#/receitas">Receitas</a><a href="#/ingredientes">Ingredientes</a><a href="#/guia">Guia de congelamento</a>
    </nav>`.texto;
  mensagemIa = null;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  const formPedido = alvo.querySelector<HTMLFormElement>('#form-pedido');
  /** Chama a IA; enquanto pensa, os botões ficam parados. */
  const pedeIa = async (pedido: string | null) => {
    const botoes = alvo.querySelectorAll<HTMLButtonElement>('#sugerir, #abre-pedido, #form-pedido button');
    const aviso = alvo.querySelector<HTMLElement>('#aviso-ia')!;
    for (const b of botoes) b.disabled = true;
    mostraErro(erro, null);
    aviso.hidden = false;
    aviso.textContent = 'A IA está montando a semana… leva alguns segundos.';
    try {
      const r = await api<Sugestao>(`/semanas/${segunda}/sugerir`, 'POST', { pedido });
      mensagemIa = [r.explicacao, r.propostas ? `Ela também sugeriu ${r.propostas === 1 ? 'uma receita nova' : `${r.propostas} receitas novas`}: veja embaixo.` : '']
        .filter(Boolean).join(' ') || 'Semana sugerida pela IA. Troque o que quiser e aprove.';
      redesenha();
    } catch (e) {
      aviso.hidden = true;
      mostraErro(erro, (e as Error).message);
      for (const b of botoes) b.disabled = false;
    }
  };
  alvo.querySelector('#sugerir')?.addEventListener('click', () => {
    const cheia = s.refeicoes.some((r) => !r.fixada);
    if (cheia && !confirm('Sugerir de novo troca as refeições que não estão fixadas. Continuar?')) return;
    void pedeIa(null);
  });
  alvo.querySelector('#abre-pedido')?.addEventListener('click', (ev) => {
    formPedido!.hidden = !formPedido!.hidden;
    (ev.currentTarget as HTMLElement).setAttribute('aria-expanded', String(!formPedido!.hidden));
    if (!formPedido!.hidden) formPedido!.querySelector('textarea')!.focus();
  });
  formPedido?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const pedido = String(new FormData(formPedido).get('pedido') ?? '').trim();
    if (!pedido) return;
    void pedeIa(pedido);
  });
  alvo.querySelector('#aprovar')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    b.disabled = true;
    try {
      await api(`/semanas/${segunda}/aprovar`, 'POST');
      location.hash = `#/compras/${segunda}`;
    } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
  });
  alvo.querySelector('#reabrir')?.addEventListener('click', async () => {
    if (!confirm('Reabrir o cardápio? A lista de compras é refeita quando aprovar de novo (o que já foi marcado continua marcado).')) return;
    try {
      await api(`/semanas/${segunda}/reabrir`, 'POST');
      redesenha();
    } catch (e) { mostraErro(erro, (e as Error).message); }
  });
}

/* ---------- escolher a refeição de uma célula ---------- */

const PESSOAS_TELA: [Pessoa, string][] = [['ambos', 'Os dois'], ['rodnei', 'Só Rodnei'], ['erika', 'Só Erika']];

export async function telaCelula(alvo: HTMLElement, [segunda, diaTexto, momentoTexto]: string[]): Promise<void> {
  const dia = Number(diaTexto) as Dia;
  const momento = momentoTexto as Momento;
  const [s, ativas, hoje] = await Promise.all([buscaSemana(segunda!), todasReceitas(), dataDeHoje()]);
  const todas = [...ativas, ...s.receitas.filter((r) => !ativas.some((a) => a.id === r.id))];
  const mapa = porId(todas);
  const naCelula = daCelula(s.refeicoes, dia, momento);
  const principais = principaisPara(momento, ativas).sort((a, b) => Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const acompanhamentos = acompanhamentosPossiveis(ativas);

  // O que está sendo editado: começa pela refeição que já existe (dos dois, ou a primeira pessoa).
  const inicial = naCelula[0];
  const escolha: RefeicaoNova = inicial
    ? { dia, momento, pessoa: inicial.pessoa, receitaId: inicial.receitaId, acompanhamentos: [...inicial.acompanhamentos] }
    : { dia, momento, pessoa: 'ambos', receitaId: null, acompanhamentos: momento === 'almoco' ? acompanhamentosPadrao(s, ativas) : [] };
  let busca = '';
  /** Numa célula vazia, nada vem marcado até a pessoa escolher. */
  let escolheu = !!inicial;

  const voltar = `#/semana/${segunda}`;
  alvo.innerHTML = html`
    <a class="botao claro" href="${voltar}" style="align-self:flex-start;min-height:40px">${icone('voltar', 18)}Cardápio</a>
    <header class="topo"><div><p class="sobre">${nomeDaSemana(segunda!, hoje)} · ${textoDoDia(dataDoDia(segunda!, dia))}</p><h1>${NOMES_MOMENTO[momento]}</h1></div></header>
    <div class="chips" role="group" aria-label="Para quem" id="pessoas"></div>
    <section class="cartao" style="gap:8px" ${s.status === 'rascunho' ? '' : html`hidden`}>
      <div class="linha-botoes">
        <button class="botao contorno cresce" id="alternativas">${icone('brilho', 18)}Sugestões da IA</button>
        ${naCelula.length ? html`<button class="botao claro" id="fixar" aria-pressed="false">Fixar</button>` : ''}
      </div>
      <div id="lista-alternativas" class="escolhas"></div>
    </section>
    <section class="cartao" style="gap:6px">
      <h2 class="secao" style="margin:0">${momento === 'almoco' ? 'Prato' : 'Lanche'}</h2>
      <label class="busca">${icone('busca', 18)}<input type="search" id="busca" placeholder="Buscar" aria-label="Buscar ${momento === 'almoco' ? 'prato' : 'lanche'}"></label>
      <div class="escolhas" id="principais"></div>
    </section>
    ${momento === 'almoco' ? html`<section class="cartao" style="gap:8px">
      <h2 class="secao" style="margin:0">Acompanhamentos</h2>
      <p class="sobre" style="font-weight:500">Almoço é arroz, feijão, uma proteína, legume e salada. Prato pronto já traz a proteína e o legume.</p>
      <div id="acompanhamentos" style="display:flex;flex-direction:column;gap:10px"></div>
    </section>` : ''}
    <div class="avisos" id="problemas"></div>
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    <div class="acoes">
      <button class="botao" id="salvar">Salvar</button>
      ${naCelula.length ? html`<button class="botao perigo" id="tirar">Tirar</button>` : ''}
    </div>`.texto;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  const elPessoas = alvo.querySelector<HTMLElement>('#pessoas')!;
  const elPrincipais = alvo.querySelector<HTMLElement>('#principais')!;
  const elAcomp = alvo.querySelector<HTMLElement>('#acompanhamentos');
  const elProblemas = alvo.querySelector<HTMLElement>('#problemas')!;
  const salvar = alvo.querySelector<HTMLButtonElement>('#salvar')!;

  /** A semana como ficaria com a escolha, do mesmo jeito que o servidor calcula. */
  const semanaDepois = (): RefeicaoDaRegra[] => {
    const outras = paraRegra(s).filter((r) => !(r.dia === dia && r.momento === momento));
    const celulaNova: RefeicaoDaRegra[] = [escolha];
    if (escolha.pessoa !== 'ambos') {
      const outra = escolha.pessoa === 'rodnei' ? 'erika' : 'rodnei';
      const fica = naCelula.find((r) => r.pessoa === outra) ?? naCelula.find((r) => r.pessoa === 'ambos');
      if (fica) celulaNova.push({ ...fica, pessoa: outra });
    }
    return [...outras, ...celulaNova];
  };

  const desenhaProblemas = () => {
    const base = { doceReceitaId: s.doceReceitaId, receitas: todas, limites: s.limites };
    const antes = validarSemana({ ...base, refeicoes: paraRegra(s) });
    const depois = validarSemana({ ...base, refeicoes: semanaDepois() });
    const novos = escolheu ? errosNovos(antes, depois) : [];
    const avisos = depois.filter((p) => p.gravidade === 'aviso');
    elProblemas.innerHTML = html`${novos.map((p) => html`<div class="aviso erro">${p.mensagem}</div>`)}${avisos.map((p) => html`<div class="aviso info">${p.mensagem}</div>`)}`.texto;
    salvar.disabled = !escolheu || novos.length > 0;
  };

  const desenhaPessoas = () => {
    elPessoas.innerHTML = html`${PESSOAS_TELA.map(([p, nome]) => html`<button class="chip" data-pessoa="${p}" aria-pressed="${escolha.pessoa === p}">${nome}</button>`)}`.texto;
  };

  const opcao = (id: number | null, nome: string, r?: Receita) => html`<button class="escolha" data-principal="${id ?? ''}" aria-pressed="${escolheu && escolha.receitaId === id}">
      <span class="marca"></span>
      <span class="textos"><span class="nome">${nome}${r?.favorita ? ' ★' : ''}</span>
        <small>${r ? NOMES_LACTOSE[r.lactose] : 'arroz, feijão, proteína e legume, cada um uma base'}</small></span>
      ${r ? pontoLactose(r.lactose) : ''}
    </button>`;

  const desenhaPrincipais = () => {
    const termo = busca.trim().toLowerCase();
    const lista = principais.filter((r) => !termo || r.nome.toLowerCase().includes(termo) || r.itens.some((i) => i.nome.toLowerCase().includes(termo)));
    elPrincipais.innerHTML = html`
      ${momento === 'almoco' && !termo ? opcao(null, 'Sem prato: montar com bases') : ''}
      ${lista.map((r) => opcao(r.id, r.nome, r))}
      ${lista.length === 0 ? html`<p class="vazio" style="padding:12px 0">Nada encontrado.</p>` : ''}`.texto;
  };

  const desenhaAcomp = () => {
    if (!elAcomp) return;
    const grupos: [string, Receita[]][] = [
      ...PAPEIS.map((p) => [NOMES_PAPEL[p], acompanhamentos.filter((r) => r.tipo === 'base' && r.papel === p)] as [string, Receita[]]),
      ['Salada', acompanhamentos.filter((r) => r.tipo === 'salada')],
      ['Outras bases', acompanhamentos.filter((r) => r.tipo === 'base' && !r.papel)],
    ];
    elAcomp.innerHTML = html`${grupos.filter(([, l]) => l.length).map(([nome, lista]) => html`<div>
      <p class="sobre" style="margin-bottom:6px">${nome}</p>
      <div class="chips" style="flex-wrap:wrap">${lista.map((r) => html`<button class="chip" data-acomp="${r.id}" aria-pressed="${escolha.acompanhamentos.includes(r.id)}">${r.nome}</button>`)}</div>
    </div>`)}`.texto;
  };

  const elAlt = alvo.querySelector<HTMLElement>('#lista-alternativas')!;
  let alternativas: Alternativa[] = [];
  const desenhaAlternativas = () => {
    elAlt.innerHTML = html`${alternativas.map((a, n) => {
      const res = resumoDaRefeicao({ ...a.refeicao, id: 0, fixada: false, comidaEm: null }, mapa);
      return html`<button class="escolha" data-alternativa="${n}" aria-pressed="${escolheu && escolha.receitaId === a.refeicao.receitaId && escolha.acompanhamentos.join() === a.refeicao.acompanhamentos.join()}">
        <span class="marca"></span><span class="textos"><span class="nome">${res.titulo}</span><small>${a.motivo || res.detalhe}</small></span>${pontoLactose(res.lactose)}</button>`;
    })}`.texto;
  };
  const botaoFixar = alvo.querySelector<HTMLButtonElement>('#fixar');
  const desenhaFixar = () => {
    if (!botaoFixar) return;
    const existente = naCelula.find((r) => r.pessoa === escolha.pessoa);
    botaoFixar.hidden = !existente;
    botaoFixar.setAttribute('aria-pressed', String(!!existente?.fixada));
    botaoFixar.textContent = existente?.fixada ? 'Fixado' : 'Fixar';
  };

  const desenhaTudo = () => { desenhaPessoas(); desenhaPrincipais(); desenhaAcomp(); desenhaProblemas(); desenhaFixar(); };

  alvo.querySelector<HTMLInputElement>('#busca')!.addEventListener('input', (ev) => {
    busca = (ev.target as HTMLInputElement).value;
    desenhaPrincipais();
  });
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.pessoa) {
      escolha.pessoa = b.dataset.pessoa as Pessoa;
      const existente = naCelula.find((r) => r.pessoa === escolha.pessoa);
      if (existente) { escolha.receitaId = existente.receitaId; escolha.acompanhamentos = [...existente.acompanhamentos]; }
      desenhaTudo();
    } else if (b.dataset.alternativa) {
      const a = alternativas[Number(b.dataset.alternativa)]!;
      escolha.receitaId = a.refeicao.receitaId;
      escolha.acompanhamentos = [...a.refeicao.acompanhamentos];
      escolheu = true;
      desenhaAlternativas(); desenhaPrincipais(); desenhaAcomp(); desenhaProblemas();
    } else if (b.id === 'alternativas') {
      b.disabled = true;
      mostraErro(erro, null);
      elAlt.innerHTML = html`<p class="sobre" style="padding:8px 0">A IA está pensando…</p>`.texto;
      try {
        alternativas = await api<Alternativa[]>(`/semanas/${segunda}/alternativas`, 'POST', { dia, momento, pessoa: escolha.pessoa });
        desenhaAlternativas();
      } catch (e) { elAlt.innerHTML = ''; mostraErro(erro, (e as Error).message); }
      b.disabled = false;
    } else if (b.id === 'fixar') {
      const existente = naCelula.find((r) => r.pessoa === escolha.pessoa);
      if (!existente) return;
      try {
        await api(`/semanas/${segunda}/refeicoes/${dia}/${momento}/${existente.pessoa}/fixada`, 'PATCH', { fixada: !existente.fixada });
        existente.fixada = !existente.fixada;
        desenhaFixar();
      } catch (e) { mostraErro(erro, (e as Error).message); }
    } else if (b.dataset.principal !== undefined) {
      escolha.receitaId = b.dataset.principal ? Number(b.dataset.principal) : null;
      escolheu = true;
      desenhaPrincipais(); desenhaProblemas();
    } else if (b.dataset.acomp) {
      const id = Number(b.dataset.acomp);
      escolha.acompanhamentos = escolha.acompanhamentos.includes(id) ? escolha.acompanhamentos.filter((x) => x !== id) : [...escolha.acompanhamentos, id];
      desenhaAcomp(); desenhaProblemas();
    } else if (b.id === 'salvar') {
      b.disabled = true;
      mostraErro(erro, null);
      try {
        await api(`/semanas/${segunda}/refeicoes`, 'PUT', escolha);
        location.hash = voltar;
      } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
    } else if (b.id === 'tirar') {
      const pessoa = naCelula.find((r) => r.pessoa === escolha.pessoa)?.pessoa ?? naCelula[0]!.pessoa;
      try {
        await api(`/semanas/${segunda}/refeicoes/${dia}/${momento}/${pessoa}`, 'DELETE');
        location.hash = voltar;
      } catch (e) { mostraErro(erro, (e as Error).message); }
    }
  });
  desenhaTudo();
}

/* ---------- doce da semana ---------- */

export async function telaDoce(alvo: HTMLElement, [segunda]: string[]): Promise<void> {
  const [s, ativas, hoje] = await Promise.all([buscaSemana(segunda!), todasReceitas(), dataDeHoje()]);
  const doces = ativas.filter((r) => r.tipo === 'doce' && !r.nova);
  const voltar = `#/semana/${segunda}`;
  const opcao = (id: number | null, nome: string, r?: Receita) => html`<button class="escolha" data-doce="${id ?? ''}" aria-pressed="${s.doceReceitaId === id}">
    <span class="marca"></span><span class="textos"><span class="nome">${nome}</span>${r ? html`<small>${NOMES_LACTOSE[r.lactose]}</small>` : ''}</span>${r ? pontoLactose(r.lactose) : ''}
  </button>`;
  alvo.innerHTML = html`
    <a class="botao claro" href="${voltar}" style="align-self:flex-start;min-height:40px">${icone('voltar', 18)}Cardápio</a>
    <header class="topo"><div><p class="sobre">${nomeDaSemana(segunda!, hoje)} · ${textoDaSemana(segunda!)}</p><h1>Doce da semana</h1></div></header>
    <p class="sobre" style="font-weight:500">Até um doce por semana, em porções individuais (a lista de compras conta 10 porções).</p>
    <section class="cartao" style="gap:0"><div class="escolhas">${doces.map((r) => opcao(r.id, r.nome, r))}${opcao(null, 'Sem doce esta semana')}</div></section>
    <div class="aviso erro" id="erro" role="alert" hidden></div>`.texto;
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-doce]');
    if (!b) return;
    try {
      await api(`/semanas/${segunda}/doce`, 'PUT', { receitaId: b.dataset.doce ? Number(b.dataset.doce) : null });
      location.hash = voltar;
    } catch (e) { mostraErro(alvo.querySelector('#erro'), (e as Error).message); }
  });
}
