import { normaliza } from '../../../comum/regras.js';
import {
  NOMES_LACTOSE, NOMES_LOJA, NOMES_SECAO, SECOES,
  type Ingrediente, type IngredienteNovo, type Lactose, type Loja, type Secao,
} from '../../../comum/tipos.js';
import { api } from '../api.js';
import { esquece, estado, ingredientes } from '../estado.js';
import { html, icone } from '../html.js';
import { etiquetaLactose, mostraErro, opcoes } from './comum.js';

const NOVO: IngredienteNovo = { nome: '', secao: 'hortifruti', loja: 'supermercado', lactose: 'sem' };

/** Formulário de ingrediente (novo ou existente), dentro de um cartão. */
const formulario = (i: IngredienteNovo, id: number | null) => html`<form class="cartao" data-form="${id ?? 'novo'}" novalidate>
  <label class="campo"><span>Nome</span><input name="nome" required maxlength="60" value="${i.nome}"></label>
  <div class="grade">
    <label class="campo"><span>Seção do mercado</span><select name="secao">${opcoes(NOMES_SECAO, i.secao)}</select></label>
    <label class="campo"><span>Onde comprar</span><select name="loja">${opcoes(NOMES_LOJA, i.loja)}</select></label>
  </div>
  <label class="campo"><span>Lactose</span><select name="lactose">${opcoes(NOMES_LACTOSE, i.lactose)}</select>
    <small>"Troca zero lactose": existe versão sem lactose, e a lista de compras vai pedir essa.</small></label>
  <div class="aviso erro" role="alert" hidden></div>
  <div class="acoes">
    <button class="botao" type="submit">${id ? 'Salvar' : 'Cadastrar'}</button>
    <button class="botao claro" type="button" data-cancela>Cancelar</button>
  </div>
</form>`;

const linha = (i: Ingrediente) => html`<div class="item" data-linha="${i.id}">
  <button type="button" data-edita="${i.id}" style="all:unset;flex:1;cursor:pointer;display:flex;flex-direction:column;gap:3px;padding:8px 0">
    <span style="font-size:14.5px;font-weight:600${i.bloqueado ? ';color:var(--suave);text-decoration:line-through' : ''}">${i.nome}</span>
    <span class="sobre" style="font-size:12px">${NOMES_LOJA[i.loja]}</span>
  </button>
  ${i.bloqueado ? html`<span class="etiqueta bloqueado">Bloqueado</span>` : i.lactose !== 'sem' ? etiquetaLactose(i.lactose) : ''}
  <button type="button" class="botao claro" style="min-height:38px;padding:0 12px;font-size:13px" data-bloqueia="${i.id}">${i.bloqueado ? 'Liberar' : 'Bloquear'}</button>
</div>`;

export async function telaIngredientes(alvo: HTMLElement): Promise<void> {
  await ingredientes();
  let termo = '';

  alvo.innerHTML = html`
    <header class="topo">
      <div><p class="sobre">Bloqueados nunca entram em receita</p><h1>Ingredientes</h1></div>
      <button class="botao redondo" id="novo" aria-label="Novo ingrediente">${icone('mais', 20)}</button>
    </header>
    <div id="area-novo"></div>
    <label class="busca">${icone('busca', 18)}<input type="search" id="busca" placeholder="Buscar ingrediente" aria-label="Buscar ingrediente"></label>
    <div id="grupos"></div>`.texto;

  const grupos = alvo.querySelector<HTMLElement>('#grupos')!;
  const areaNovo = alvo.querySelector<HTMLElement>('#area-novo')!;

  const desenha = () => {
    const lista = (estado.ingredientes ?? []).filter((i) => !termo || normaliza(i.nome).includes(termo));
    const porSecao = SECOES.map((s) => [s, lista.filter((i) => i.secao === s)] as const).filter(([, l]) => l.length);
    grupos.innerHTML = porSecao.length
      ? html`${porSecao.map(([s, l]) => html`<h2 class="secao">${NOMES_SECAO[s]}</h2><div class="lista">${l.map(linha)}</div>`)}`.texto
      : html`<p class="vazio">Nenhum ingrediente encontrado.</p>`.texto;
  };

  const salva = async (form: HTMLFormElement) => {
    const d = new FormData(form);
    const corpo: IngredienteNovo = {
      nome: String(d.get('nome') ?? ''),
      secao: d.get('secao') as Secao,
      loja: d.get('loja') as Loja,
      lactose: d.get('lactose') as Lactose,
    };
    const id = form.dataset.form === 'novo' ? null : Number(form.dataset.form);
    try {
      if (id) await api(`/ingredientes/${id}`, 'PUT', corpo);
      else await api('/ingredientes', 'POST', corpo);
      esquece();
      await ingredientes();
      if (!id) areaNovo.innerHTML = '';
      desenha();
    } catch (e) {
      mostraErro(form.querySelector<HTMLElement>('.aviso'), (e as Error).message);
    }
  };

  alvo.querySelector<HTMLInputElement>('#busca')!.addEventListener('input', (ev) => {
    termo = normaliza((ev.target as HTMLInputElement).value);
    desenha();
  });
  alvo.querySelector('#novo')!.addEventListener('click', () => {
    areaNovo.innerHTML = formulario(NOVO, null).texto;
    areaNovo.querySelector<HTMLInputElement>('input[name=nome]')!.focus();
  });
  alvo.addEventListener('submit', (ev) => { ev.preventDefault(); void salva(ev.target as HTMLFormElement); });
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.hasAttribute('data-cancela')) {
      const form = b.closest('form')!;
      if (form.dataset.form === 'novo') areaNovo.innerHTML = '';
      else desenha();
      return;
    }
    if (b.dataset.edita) {
      const i = estado.ingredientes?.find((x) => x.id === Number(b.dataset.edita));
      const linhaEl = b.closest<HTMLElement>('[data-linha]');
      if (i && linhaEl) linhaEl.outerHTML = formulario(i, i.id).texto;
      return;
    }
    if (b.dataset.bloqueia) {
      const i = estado.ingredientes?.find((x) => x.id === Number(b.dataset.bloqueia));
      if (!i) return;
      b.disabled = true;
      try {
        const novo = await api<Ingrediente>(`/ingredientes/${i.id}/bloqueio`, 'PATCH', { bloqueado: !i.bloqueado });
        Object.assign(i, novo);
        esquece('receitas');
      } finally { desenha(); }
    }
  });
  desenha();
}
