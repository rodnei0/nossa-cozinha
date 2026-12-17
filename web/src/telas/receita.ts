import { formataQuantidade, lactoseMinima, normaliza } from '../../../comum/regras.js';
import {
  EQUIPAMENTOS, LACTOSES, NOMES_CONGELA, NOMES_EQUIPAMENTO, NOMES_LACTOSE, NOMES_PAPEL, NOMES_REFEICAO, NOMES_TIPO, UNIDADES,
  type Congela, type Equipamento, type Ingrediente, type Lactose, type Papel, type Passo, type Receita, type ReceitaNova,
  type Refeicao, type TipoDeReceita,
} from '../../../comum/tipos.js';
import { ErroDaApi, api } from '../api.js';
import { esquece, ingredientes, receitas } from '../estado.js';
import { html, icone } from '../html.js';
import { ingredientesNovos, nomeDaFonte } from '../receitas-abas.js';
import { etiquetaLactose, mostraErro, opcoes, pontoLactose } from './comum.js';

async function buscaReceita(id: number): Promise<Receita> {
  const r = (await receitas()).find((x) => x.id === id);
  if (!r) throw new ErroDaApi(404, 'Receita não encontrada.');
  return r;
}

function textoDoCongelamento(r: Receita): string {
  const partes = [NOMES_CONGELA[r.congela]];
  if (r.prazoMeses) partes.push(`até ${r.prazoMeses} ${r.prazoMeses === 1 ? 'mês' : 'meses'}`);
  if (r.congelaNota) partes.push(r.congelaNota.charAt(0).toLowerCase() + r.congelaNota.slice(1));
  return partes.join(' · ');
}

/* ---------- ver uma receita ---------- */

export async function telaReceita(alvo: HTMLElement, [id]: string[]): Promise<void> {
  const r = await buscaReceita(Number(id));
  const novos = r.nova ? ingredientesNovos(r, await receitas()) : new Set<number>();
  alvo.innerHTML = html`
    <a class="botao claro" href="${r.nova ? '#/experimentar' : '#/receitas'}" style="align-self:flex-start;min-height:40px">${icone('voltar', 18)}${r.nova ? 'Para experimentar' : 'Receitas'}</a>
    <header class="topo">
      <div><p class="sobre">${NOMES_TIPO[r.tipo]} · ${NOMES_REFEICAO[r.refeicao]}</p><h1>${r.nome}</h1></div>
      <button class="icone-botao" id="favorita" aria-pressed="${r.favorita}" aria-label="${r.favorita ? 'Tirar das favoritas' : 'Marcar como favorita'}">${icone('estrela', 24, r.favorita)}</button>
    </header>
    <div class="acoes" style="gap:6px">${etiquetaLactose(r.lactose)}<span class="etiqueta neutra">${NOMES_CONGELA[r.congela]}</span></div>
    ${r.nova ? html`<section class="cartao destaque">
      <p style="font-size:14px;line-height:1.5"><strong>Para experimentar.</strong> Ainda não entra nas sugestões. Fez e gostou? Marque aqui.</p>
      <div class="acoes" style="align-items:center">
        <button class="botao" id="feita">Já fiz</button>
        ${r.fonte ? html`<a class="botao claro" href="${r.fonte}" target="_blank" rel="noopener noreferrer">Ver em ${nomeDaFonte(r.fonte)}</a>` : ''}
      </div>
    </section>` : r.fonte ? html`<p class="sobre"><a href="${r.fonte}" target="_blank" rel="noopener noreferrer">Receita original em ${nomeDaFonte(r.fonte)}</a></p>` : ''}
    <section class="cartao">
      <h2 class="secao" style="margin:0">Congelar e servir</h2>
      <p style="font-size:14px;line-height:1.5">${textoDoCongelamento(r)}</p>
      <p style="font-size:14px;line-height:1.5"><strong>Finalizar:</strong> ${r.finalizacao}</p>
    </section>
    ${r.papel ? html`<p class="sobre">Base do almoço · ${NOMES_PAPEL[r.papel]}</p>` : ''}
    <h2 class="secao">Ingredientes <span style="text-transform:none;letter-spacing:0;font-weight:600">· por porção</span></h2>
    <div class="lista">${r.itens.map((i) => html`<div class="item">${pontoLactose(i.lactose)}<span class="nome">${i.nome}</span>${novos.has(i.ingredienteId) ? html`<span class="etiqueta neutra">novo</span>` : ''}${i.lactose === 'troca' && r.lactose !== 'contem' ? html`<span class="etiqueta troca">zero lactose</span>` : ''}<span class="qtd-receita">${formataQuantidade(i.quantidade, i.unidade)}</span></div>`)}</div>
    <p class="sobre" style="font-weight:500">Uma porção é uma pessoa numa refeição. A lista de compras multiplica pelas refeições da semana.</p>
    <h2 class="secao">Modo de preparo</h2>
    ${r.passos.length
      ? html`<section class="cartao"><ol class="passos">${r.passos.map((p) => html`<li><div class="passo-ver"><span>${p.texto}</span>
          <span class="info"><span class="etiqueta neutra">${NOMES_EQUIPAMENTO[p.equipamento]}</span><span class="etiqueta neutra">${p.minutos} min</span>${p.podeParalelo ? html`<span class="etiqueta sem">roda sozinho</span>` : ''}</span></div></li>`)}</ol></section>`
      : html`<p class="vazio">Sem modo de preparo ainda. Toque em Editar para escrever.</p>`}
    <div class="acoes">
      <a class="botao" href="#/receitas/${r.id}/editar">Editar</a>
      <button class="botao perigo" id="arquivar">Arquivar</button>
    </div>
    <div class="aviso erro" id="erro" role="alert" hidden></div>`.texto;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  alvo.querySelector('#favorita')!.addEventListener('click', async (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    r.favorita = !r.favorita;
    b.setAttribute('aria-pressed', String(r.favorita));
    b.innerHTML = icone('estrela', 24, r.favorita).texto;
    try { await api(`/receitas/${r.id}/favorita`, 'PATCH', { favorita: r.favorita }); } catch (e) { mostraErro(erro, (e as Error).message); }
  });
  alvo.querySelector('#feita')?.addEventListener('click', async (ev) => {
    (ev.currentTarget as HTMLButtonElement).disabled = true;
    try {
      await api(`/receitas/${r.id}/feita`, 'PATCH');
      esquece('receitas');
      await telaReceita(alvo, [String(r.id)]);
    } catch (e) { mostraErro(erro, (e as Error).message); }
  });
  alvo.querySelector('#arquivar')!.addEventListener('click', async () => {
    if (!confirm(`Arquivar "${r.nome}"? Ela sai da lista de receitas.`)) return;
    try {
      await api(`/receitas/${r.id}`, 'DELETE');
      esquece('receitas');
      location.hash = '#/receitas';
    } catch (e) { mostraErro(erro, (e as Error).message); }
  });
}

/* ---------- criar ou editar ---------- */

/** Rótulos curtos: o seletor fica em meia largura no celular. */
const CONGELA_CURTO: Record<Congela, string> = { sim: 'Sim', nao: 'Não', parcial: 'Com ressalva' };

const RECEITA_EM_BRANCO: ReceitaNova = {
  nome: '', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: null,
  prazoMeses: null, finalizacao: '', favorita: false, papel: null, itens: [], passos: [],
};

const PASSO_EM_BRANCO: Passo = { texto: '', equipamento: 'fogao', minutos: 10, podeParalelo: false };

export async function telaEditarReceita(alvo: HTMLElement, [id]: string[]): Promise<void> {
  const [todos, existente] = await Promise.all([ingredientes(), id ? buscaReceita(Number(id)) : Promise.resolve(null)]);
  const porId = new Map(todos.map((i) => [i.id, i]));
  const r: ReceitaNova = existente
    ? {
      ...existente,
      itens: existente.itens.map(({ ingredienteId, quantidade, unidade }) => ({ ingredienteId, quantidade, unidade })),
      passos: existente.passos.map((p) => ({ ...p })),
    }
    : structuredClone(RECEITA_EM_BRANCO);
  const passos: Passo[] = r.passos ?? [];

  alvo.innerHTML = html`
    <a class="botao claro" href="${existente ? `#/receitas/${existente.id}` : '#/receitas'}" style="align-self:flex-start;min-height:40px">${icone('voltar', 18)}Voltar</a>
    <h1>${existente ? 'Editar receita' : 'Nova receita'}</h1>
    <form id="form" class="cartao" novalidate>
      <label class="campo"><span>Nome</span><input name="nome" required maxlength="80" value="${r.nome}"></label>
      <div class="grade">
        <label class="campo"><span>Tipo</span><select name="tipo">${opcoes(NOMES_TIPO, r.tipo)}</select></label>
        <label class="campo"><span>Refeição</span><select name="refeicao">${opcoes(NOMES_REFEICAO, r.refeicao)}</select></label>
      </div>
      <label class="campo" id="campo-papel"><span>Papel no almoço (bases)</span>
        <select name="papel"><option value="">Nenhum (molho, outros)</option>${opcoes(NOMES_PAPEL, r.papel)}</select>
        <small>Arroz é carboidrato, feijão é leguminosa; serve para montar o almoço com bases.</small></label>
      <div class="campo">
        <span id="rotulo-ing">Ingredientes (quantidade por porção)</span>
        <div class="lista" id="itens" aria-labelledby="rotulo-ing"></div>
        <label class="busca">${icone('busca', 18)}<input id="busca-ing" placeholder="Adicionar ingrediente" autocomplete="off" aria-label="Adicionar ingrediente"></label>
        <div class="sugestoes" id="sugestoes" hidden></div>
      </div>
      <label class="campo"><span>Lactose</span><select name="lactose" id="lactose"></select><small id="lactose-ajuda"></small></label>
      <div class="grade">
        <label class="campo"><span>Congela?</span><select name="congela" id="congela">${opcoes(CONGELA_CURTO, r.congela)}</select></label>
        <label class="campo" id="campo-prazo"><span>Prazo (meses)</span><input name="prazoMeses" type="number" min="1" max="12" inputmode="numeric" value="${r.prazoMeses ?? ''}"></label>
      </div>
      <label class="campo"><span>Nota de congelamento</span><input name="congelaNota" maxlength="120" placeholder="Ex.: congelar sem o creme" value="${r.congelaNota ?? ''}"></label>
      <label class="campo"><span>Como finalizar</span><input name="finalizacao" required maxlength="80" placeholder="Ex.: Micro-ondas, Panela, Airfryer" value="${r.finalizacao}"></label>
      <div class="campo">
        <span id="rotulo-passos">Modo de preparo</span>
        <div class="lista" id="passos" aria-labelledby="rotulo-passos"></div>
        <button type="button" class="botao claro" id="novo-passo">${icone('mais', 18)}Adicionar passo</button>
        <small>"Roda sozinho" é o passo que não precisa de você (pressão, airfryer, forno): o roteiro do domingo encaixa outra coisa ao mesmo tempo.</small>
      </div>
      <div class="aviso erro" id="erro" role="alert" hidden></div>
      <button class="botao" type="submit">Salvar receita</button>
    </form>`.texto;

  const form = alvo.querySelector<HTMLFormElement>('#form')!;
  const itensEl = alvo.querySelector<HTMLElement>('#itens')!;
  const busca = alvo.querySelector<HTMLInputElement>('#busca-ing')!;
  const sugestoes = alvo.querySelector<HTMLElement>('#sugestoes')!;
  const lactose = alvo.querySelector<HTMLSelectElement>('#lactose')!;
  const ajuda = alvo.querySelector<HTMLElement>('#lactose-ajuda')!;
  const congela = alvo.querySelector<HTMLSelectElement>('#congela')!;
  const erro = alvo.querySelector<HTMLElement>('#erro');

  const usados = (): Ingrediente[] => r.itens.map((i) => porId.get(i.ingredienteId)).filter((i): i is Ingrediente => !!i);

  /** A etiqueta não pode ficar mais leve que o ingrediente mais pesado. */
  const desenhaLactose = () => {
    const minima = lactoseMinima(usados());
    const pesoMin = LACTOSES.indexOf(minima);
    if (LACTOSES.indexOf(r.lactose) < pesoMin) r.lactose = minima;
    lactose.innerHTML = opcoes(NOMES_LACTOSE, r.lactose, LACTOSES.filter((_, i) => i < pesoMin)).texto;
    ajuda.textContent = minima === 'sem'
      ? 'Nenhum ingrediente com lactose.'
      : `Pelos ingredientes, pelo menos "${NOMES_LACTOSE[minima]}". Escolha "Contém" se for usar a versão comum.`;
  };

  const desenhaItens = () => {
    itensEl.innerHTML = r.itens.length
      ? html`${r.itens.map((item) => {
        const i = porId.get(item.ingredienteId);
        if (!i) return '';
        const unidades = [...UNIDADES, ...(item.unidade && !(UNIDADES as readonly string[]).includes(item.unidade) ? [item.unidade] : [])];
        return html`<div class="item-quantidade">
          <span class="nome">${pontoLactose(i.lactose)}<span style="overflow:hidden;text-overflow:ellipsis">${i.nome}</span></span>
          <input type="number" min="0" step="any" inputmode="decimal" data-qtd="${i.id}" value="${item.quantidade ?? ''}" aria-label="Quantidade de ${i.nome}">
          <select data-unidade="${i.id}" aria-label="Unidade de ${i.nome}"><option value="">—</option>${unidades.map((u) => html`<option ${u === item.unidade ? html`selected` : ''}>${u}</option>`)}</select>
          <button type="button" class="icone-botao" data-tira="${i.id}" aria-label="Tirar ${i.nome}">${icone('x', 18)}</button></div>`;
      })}`.texto
      : html`<p class="vazio" style="padding:12px 0">Nenhum ingrediente ainda.</p>`.texto;
    desenhaLactose();
  };

  const passosEl = alvo.querySelector<HTMLElement>('#passos')!;
  const desenhaPassos = () => {
    passosEl.innerHTML = passos.length
      ? html`${passos.map((p, n) => html`<div class="passo-edicao">
          <textarea data-passo-texto="${n}" maxlength="300" aria-label="Passo ${n + 1}" placeholder="Passo ${n + 1}">${p.texto}</textarea>
          <div class="linha">
            <select data-passo-equipamento="${n}" aria-label="Equipamento do passo ${n + 1}">${opcoes(NOMES_EQUIPAMENTO, p.equipamento)}</select>
            <input type="number" min="1" max="600" inputmode="numeric" data-passo-minutos="${n}" value="${p.minutos}" aria-label="Minutos do passo ${n + 1}">
            <button type="button" class="icone-botao" data-passo-tira="${n}" aria-label="Tirar o passo ${n + 1}">${icone('x', 18)}</button>
            <label class="marcar"><input type="checkbox" data-passo-paralelo="${n}" ${p.podeParalelo ? html`checked` : ''}>Roda sozinho enquanto faço outra coisa</label>
          </div></div>`)}`.texto
      : html`<p class="vazio" style="padding:12px 0">Nenhum passo ainda.</p>`.texto;
  };

  const mostraPapel = () => {
    alvo.querySelector<HTMLElement>('#campo-papel')!.hidden = form.querySelector<HTMLSelectElement>('select[name=tipo]')!.value !== 'base';
  };

  const desenhaSugestoes = () => {
    const termo = normaliza(busca.value);
    if (!termo) { sugestoes.hidden = true; return; }
    const ja = new Set(r.itens.map((i) => i.ingredienteId));
    const achados = todos.filter((i) => !i.bloqueado && !ja.has(i.id) && normaliza(i.nome).includes(termo)).slice(0, 8);
    sugestoes.hidden = false;
    sugestoes.innerHTML = achados.length
      ? html`${achados.map((i) => html`<button type="button" data-poe="${i.id}">${pontoLactose(i.lactose)}${i.nome}</button>`)}`.texto
      : html`<p class="vazio" style="padding:12px">Nada encontrado. Cadastre em <a href="#/ingredientes">Ingredientes</a>.</p>`.texto;
  };

  const mostraPrazo = () => {
    alvo.querySelector<HTMLElement>('#campo-prazo')!.hidden = congela.value === 'nao';
  };

  busca.addEventListener('input', desenhaSugestoes);
  busca.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    sugestoes.querySelector<HTMLButtonElement>('[data-poe]')?.click();
  });
  lactose.addEventListener('change', () => { r.lactose = lactose.value as Lactose; });
  form.querySelector('select[name=tipo]')!.addEventListener('change', mostraPapel);
  alvo.addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement;
    const d = el.dataset;
    if (d.qtd) {
      const item = r.itens.find((i) => i.ingredienteId === Number(d.qtd));
      if (item) item.quantidade = el.value === '' ? null : Number(el.value);
    } else if (d.passoTexto) passos[Number(d.passoTexto)]!.texto = el.value;
    else if (d.passoMinutos) passos[Number(d.passoMinutos)]!.minutos = Number(el.value);
  });
  alvo.addEventListener('change', (ev) => {
    const el = ev.target as HTMLInputElement;
    const d = el.dataset;
    if (d.unidade) {
      const item = r.itens.find((i) => i.ingredienteId === Number(d.unidade));
      if (item) item.unidade = el.value || null;
    } else if (d.passoEquipamento) passos[Number(d.passoEquipamento)]!.equipamento = el.value as Equipamento;
    else if (d.passoParalelo) passos[Number(d.passoParalelo)]!.podeParalelo = el.checked;
  });
  alvo.querySelector('#novo-passo')!.addEventListener('click', () => {
    passos.push({ ...PASSO_EM_BRANCO });
    desenhaPassos();
    passosEl.querySelector<HTMLTextAreaElement>(`[data-passo-texto="${passos.length - 1}"]`)?.focus();
  });
  congela.addEventListener('change', mostraPrazo);
  alvo.addEventListener('click', (ev) => {
    const tiraPasso = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-passo-tira]');
    if (tiraPasso) { passos.splice(Number(tiraPasso.dataset.passoTira), 1); desenhaPassos(); return; }
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-poe], button[data-tira]');
    if (!b) return;
    if (b.dataset.poe) {
      r.itens.push({ ingredienteId: Number(b.dataset.poe), quantidade: null, unidade: null });
      busca.value = '';
      sugestoes.hidden = true;
      busca.focus();
    } else {
      r.itens = r.itens.filter((i) => i.ingredienteId !== Number(b.dataset.tira));
    }
    desenhaItens();
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = new FormData(form);
    const prazo = String(d.get('prazoMeses') ?? '').trim();
    const corpo: ReceitaNova = {
      ...r,
      nome: String(d.get('nome') ?? ''),
      tipo: d.get('tipo') as TipoDeReceita,
      refeicao: d.get('refeicao') as Refeicao,
      congela: d.get('congela') as Congela,
      congelaNota: String(d.get('congelaNota') ?? '').trim() || null,
      prazoMeses: prazo ? Number(prazo) : null,
      finalizacao: String(d.get('finalizacao') ?? ''),
      papel: d.get('tipo') === 'base' ? ((d.get('papel') as Papel | '') || null) : null,
      passos: passos.filter((p) => p.texto.trim()),
    };
    const botao = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    botao.disabled = true;
    mostraErro(erro, null);
    try {
      const salva = existente
        ? await api<Receita>(`/receitas/${existente.id}`, 'PUT', corpo)
        : await api<Receita>('/receitas', 'POST', corpo);
      esquece('receitas');
      location.hash = `#/receitas/${salva.id}`;
    } catch (e) {
      mostraErro(erro, (e as Error).message);
      botao.disabled = false;
    }
  });

  desenhaItens();
  desenhaPassos();
  mostraPrazo();
  mostraPapel();
}
