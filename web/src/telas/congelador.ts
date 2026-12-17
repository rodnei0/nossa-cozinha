/** Congelador: estoque de porções, aviso do que vence, ajustar e pôr. */
import { somaDias } from '../../../comum/datas.js';
import { vencendo } from '../../../comum/regras.js';
import { NOMES_PAPEL, type Lote, type Receita } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { comUnidade, ddmm, palavraDaUnidade, porReceita, type NoCongelador } from '../domingo-tela.js';
import { dataDeHoje, receitas as buscaReceitas } from '../estado.js';
import { html, icone, type Html } from '../html.js';
import { mostraErro, redesenha } from './comum.js';

/** Prazo do aviso: o que vence nos próximos 30 dias. */
const DIAS_DO_AVISO = 30;
let aberta: number | null = null;

export async function telaCongelador(alvo: HTMLElement): Promise<void> {
  const [lotes, hoje, receitas] = await Promise.all([api<Lote[]>('/estoque'), dataDeHoje(), buscaReceitas()]);
  const congelador = lotes.filter((l) => l.local === 'congelador');
  const geladeira = porReceita(lotes.filter((l) => l.local === 'geladeira'));
  const grupos = porReceita(congelador);
  const total = congelador.reduce((s, l) => s + l.quantidade, 0);
  // Ingredientes-base: as bases com papel no almoço aparecem sempre (zeradas como "acabou").
  const bases = receitas.filter((r) => r.tipo === 'base' && r.papel && !r.arquivada).map((r): NoCongelador =>
    grupos.find((g) => g.receitaId === r.id) ?? { receitaId: r.id, nome: r.nome, total: 0, unidade: r.papel === 'carboidrato' || r.papel === 'leguminosa' ? 'cubo' : 'pote', lotes: [], feitaEm: '', venceEm: null });
  const idsBase = new Set(bases.map((b) => b.receitaId));
  const prontos = grupos.filter((g) => !idsBase.has(g.receitaId));
  const porId = new Map(receitas.map((r) => [r.id, r]));
  const aviso = vencendo(congelador, somaDias(hoje, DIAS_DO_AVISO));

  const nomeCurto = (n: string) => n.replace(/ (na pressão|temperad[oa]|refogad[oa]|assad[oa]|branco)$/i, '');
  const editor = (g: NoCongelador): Html => html`<div class="cartao" style="gap:4px;margin-top:4px">
    <p class="sobre">${g.nome}</p>
    ${g.lotes.map((l) => html`<div class="lote">
      <span class="textos">Feito em ${ddmm(l.feitaEm)}<small>${l.venceEm ? `Vence ${ddmm(l.venceEm)}${l.venceEm < hoje ? ' · venceu' : ''}` : 'Sem prazo no guia'}</small></span>
      <button class="passo-qtd" data-lote="${l.id}" data-qtd="${l.quantidade - 1}" aria-label="Dar baixa de uma">−</button>
      <span class="qtd">${l.quantidade}</span>
      <button class="passo-qtd" data-lote="${l.id}" data-qtd="${l.quantidade + 1}" aria-label="Somar uma">+</button></div>`)}
    ${g.lotes.length ? '' : html`<p class="sobre" style="font-weight:500">Nada guardado.</p>`}
  </div>`;

  const ladrilho = (g: NoCongelador) => html`<button class="ladrilho ${g.total ? '' : 'zero'}" data-abre="${g.receitaId}" aria-expanded="${aberta === g.receitaId}">
    <span class="n">${g.total}</span><span class="nome">${nomeCurto(g.nome)}</span><span class="un">${palavraDaUnidade(g.total, g.unidade)}</span></button>`;
  const linha = (g: NoCongelador) => {
    const r = porId.get(g.receitaId);
    return html`<button class="pronto-item" data-abre="${g.receitaId}" aria-expanded="${aberta === g.receitaId}">
      <span class="textos"><span class="nome">${g.nome}${r?.congelaNota ? `, ${r.congelaNota.toLowerCase()}` : ''}</span>
      <small>${r?.finalizacao ?? ''} · feito em ${ddmm(g.feitaEm)}</small></span>
      <span class="contagem">${g.total}</span></button>
      ${aberta === g.receitaId ? editor(g) : ''}`;
  };
  const baseAberta = bases.find((b) => b.receitaId === aberta);

  alvo.innerHTML = html`
    <header class="topo"><div><p class="sobre">${total === 1 ? '1 porção guardada' : `${total} porções guardadas`}</p><h1>Congelador</h1></div></header>
    <a class="botao" href="#/hoje">${icone('brilho', 18)}Sortear uma refeição</a>
    <section class="secao-lista"><h2 class="titulo-secao">Ingredientes-base</h2>
      <div class="ladrilhos">${bases.map(ladrilho)}</div>
      ${baseAberta ? editor(baseAberta) : ''}</section>
    <section class="secao-lista"><h2 class="titulo-secao">Pratos e lanches prontos</h2>
      ${prontos.length ? html`<div class="lista">${prontos.map(linha)}</div>` : html`<p class="vazio">Nenhum prato pronto guardado.</p>`}</section>
    ${geladeira.length ? html`<section class="secao-lista"><h2 class="titulo-secao">Na geladeira</h2>
      <div class="lista">${geladeira.map(linha)}</div></section>` : ''}
    ${aviso.length ? html`<div class="aviso erro">${aviso.slice(0, 3).map((l, n) => html`${n ? html`<br>` : ''}<strong>${l.nome} de ${ddmm(l.feitaEm)}</strong> ${l.venceEm! < hoje ? 'passou do prazo' : `vence em ${ddmm(l.venceEm!)}`}. Use primeiro.`)}</div>` : ''}
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    <details class="cartao" id="por"><summary style="font-weight:800;cursor:pointer">${icone('mais', 18)} Pôr no congelador</summary>
      <form id="form-por" class="campos" novalidate style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
        <label class="campo"><span>Receita</span><select name="receitaId" required>
          <option value="">Escolha…</option>
          ${receitas.filter((r) => !r.arquivada && r.congela !== 'nao').map((r) => html`<option value="${r.id}">${r.nome}</option>`)}</select></label>
        <label class="campo"><span>Quantas porções</span><input name="quantidade" type="number" min="1" max="200" inputmode="numeric" value="2" required></label>
        <button class="botao" type="submit">Guardar</button>
      </form></details>`.texto;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-abre], button[data-lote]');
    if (!b) return;
    if (b.dataset.abre) { aberta = aberta === Number(b.dataset.abre) ? null : Number(b.dataset.abre); redesenha(); return; }
    const q = Number(b.dataset.qtd);
    if (q < 0) return;
    b.disabled = true;
    try { await api(`/estoque/${b.dataset.lote}`, 'PATCH', { quantidade: q }); redesenha(); } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
  });
  alvo.querySelector<HTMLFormElement>('#form-por')!.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget as HTMLFormElement);
    try {
      await api('/estoque', 'POST', { receitaId: Number(f.get('receitaId')), quantidade: Number(f.get('quantidade')) });
      redesenha();
    } catch (e) { mostraErro(erro, (e as Error).message); }
  });
}
