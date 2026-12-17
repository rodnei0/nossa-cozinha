/** Contas da tela da semana, das compras e de hoje. Funções puras, com testes em semana-tela.test.ts. */
import { lactoseDaRefeicao, receitasDaRefeicao, servePara, acompanha } from '../../comum/regras.js';
import {
  NOMES_SECAO, SECOES, type Dia, type ItemDeCompra, type Lactose, type Loja, type Momento, type Receita, type RefeicaoDaSemana, type Semana,
} from '../../comum/tipos.js';

export const porId = (receitas: Receita[]): Map<number, Receita> => new Map(receitas.map((r) => [r.id, r]));

/** Refeições de uma célula: "ambos" primeiro, depois Rodnei e Erika. */
export function daCelula(refeicoes: RefeicaoDaSemana[], dia: Dia, momento: Momento): RefeicaoDaSemana[] {
  const ordem = { ambos: 0, rodnei: 1, erika: 2 };
  return refeicoes.filter((r) => r.dia === dia && r.momento === momento).sort((a, b) => ordem[a.pessoa] - ordem[b.pessoa]);
}

/** Nome curto de uma base: o do ingrediente principal ("Arroz branco soltinho" → "arroz"). */
export const nomeCurto = (r: Receita): string => (r.tipo === 'base' && r.itens[0] ? r.itens[0].nome : r.nome).toLowerCase();

/** "arroz, feijão e salada" */
export function emLista(nomes: string[]): string {
  if (nomes.length <= 1) return nomes.join('');
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

export interface Resumo {
  titulo: string;
  /** Acompanhamentos (almoço com prato) ou bases (montado). */
  detalhe: string;
  lactose: Lactose;
}

export function resumoDaRefeicao(r: RefeicaoDaSemana, receitas: Map<number, Receita>): Resumo {
  const principal = r.receitaId !== null ? receitas.get(r.receitaId) : undefined;
  const acomp = r.acompanhamentos.map((id) => receitas.get(id)).filter((x): x is Receita => !!x);
  const lactose = lactoseDaRefeicao(receitasDaRefeicao(r, receitas));
  if (principal) return { titulo: principal.nome, detalhe: acomp.length ? `com ${emLista(acomp.map(nomeCurto))}` : '', lactose };
  return { titulo: 'Montar com o estoque', detalhe: emLista(acomp.filter((a) => a.tipo === 'base').map(nomeCurto)), lactose };
}

/**
 * Acompanhamentos para começar um almoço novo: os do último almoço já escolhido na semana;
 * senão, um carboidrato, uma leguminosa e uma salada (as favoritas primeiro).
 */
export function acompanhamentosPadrao(semana: Pick<Semana, 'refeicoes'>, receitas: Receita[]): number[] {
  const ativos = new Set(receitas.map((r) => r.id));
  const ultimo = [...semana.refeicoes].reverse().find((r) => r.momento === 'almoco' && r.receitaId !== null && r.acompanhamentos.length);
  if (ultimo && ultimo.acompanhamentos.every((id) => ativos.has(id))) return [...ultimo.acompanhamentos];
  const prefere = (lista: Receita[]) => [...lista].sort((a, b) => Number(b.favorita) - Number(a.favorita)
    || Number(b.nome.toLowerCase().includes('simples')) - Number(a.nome.toLowerCase().includes('simples'))
    || a.nome.localeCompare(b.nome, 'pt-BR'))[0];
  return [
    prefere(receitas.filter((r) => r.tipo === 'base' && r.papel === 'carboidrato')),
    prefere(receitas.filter((r) => r.tipo === 'base' && r.papel === 'leguminosa')),
    prefere(receitas.filter((r) => r.tipo === 'salada')),
  ].filter((r): r is Receita => !!r).map((r) => r.id);
}

/** Opções para o prato principal da célula. */
export const principaisPara = (momento: Momento, receitas: Receita[]): Receita[] =>
  receitas.filter((r) => !r.arquivada && !r.nova && servePara(momento, r));

export const acompanhamentosPossiveis = (receitas: Receita[]): Receita[] => receitas.filter((r) => !r.arquivada && !r.nova && acompanha(r));

/** "1 de 1 · no limite", "0 de 1", "2 · sem limite". */
export function textoLactose(conta: number, limite: number | null): string {
  if (limite === null) return `${conta} · sem limite`;
  if (conta > limite) return `${conta} de ${limite} · passou`;
  return conta === limite && limite > 0 ? `${conta} de ${limite} · no limite` : `${conta} de ${limite}`;
}

export interface SecaoDaLista { id: string; nome: string; zero: boolean; itens: ItemDeCompra[] }

/** Itens de uma loja, por seção do mercado; os zero lactose numa seção só deles, antes dos laticínios. */
export function agruparCompras(itens: ItemDeCompra[], loja: Loja): SecaoDaLista[] {
  const daLoja = itens.filter((i) => i.loja === loja);
  const secoes: SecaoDaLista[] = [];
  for (const s of SECOES) {
    if (s === 'laticinios') {
      const zero = daLoja.filter((i) => i.zeroLactose);
      if (zero.length) secoes.push({ id: 'zero', nome: 'Laticínios zero lactose', zero: true, itens: zero });
    }
    const aqui = daLoja.filter((i) => i.secao === s && !i.zeroLactose);
    if (aqui.length) secoes.push({ id: s, nome: NOMES_SECAO[s], zero: false, itens: aqui });
  }
  return secoes;
}
