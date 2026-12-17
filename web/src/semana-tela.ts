/** Contas da tela da semana, das compras e de hoje. Funções puras, com testes em semana-tela.test.ts. */
import { proximaSegunda, segundaDe, somaDias } from '../../comum/datas.js';
import { categoriaDaReceita, type Sorteio } from '../../comum/regras.js';
import {
  CATEGORIAS, NOMES_SECAO, SECOES, type Bloco, type Categoria, type ItemDeCompra, type Loja, type Momento, type Pessoa, type Receita, type Semana,
} from '../../comum/tipos.js';

export const porId = (receitas: Receita[]): Map<number, Receita> => new Map(receitas.map((r) => [r.id, r]));

/** "arroz, feijão e salada" */
export function emLista(nomes: string[]): string {
  if (nomes.length <= 1) return nomes.join('');
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/** "Próxima semana", "Esta semana" ou "Semana passada", conforme a data de hoje. */
export function nomeDaSemana(segunda: string, hoje: string): string {
  const atual = segundaDe(hoje);
  if (segunda === atual) return 'Esta semana';
  if (segunda === proximaSegunda(hoje)) return 'Próxima semana';
  if (segunda === somaDias(atual, -7)) return 'Semana passada';
  return 'Semana';
}

/** Os blocos da semana em cada categoria, na ordem da tela. */
export function blocosPorCategoria(s: Pick<Semana, 'blocos' | 'receitas'>): Record<Categoria, (Bloco & { receita: Receita })[]> {
  const receitas = porId(s.receitas);
  const saida = Object.fromEntries(CATEGORIAS.map((c) => [c, []])) as unknown as Record<Categoria, (Bloco & { receita: Receita })[]>;
  for (const b of s.blocos) {
    const r = receitas.get(b.receitaId);
    const c = r ? categoriaDaReceita(r) : null;
    if (r && c) saida[c].push({ ...b, receita: r });
  }
  for (const lista of Object.values(saida)) lista.sort((a, b) => a.receita.nome.localeCompare(b.receita.nome, 'pt-BR'));
  return saida;
}

/**
 * Receitas para pôr num bloco da categoria: as do dia a dia primeiro (favoritas antes), depois as para
 * experimentar; sem as que já estão na semana, arquivadas ou com ingrediente bloqueado.
 */
export function opcoesDoBloco(categoria: Categoria, todas: Receita[], s: Pick<Semana, 'blocos'>): Receita[] {
  const naSemana = new Set(s.blocos.map((b) => b.receitaId));
  return todas
    .filter((r) => !r.arquivada && !naSemana.has(r.id) && categoriaDaReceita(r) === categoria && !r.itens.some((i) => i.bloqueado))
    .sort((a, b) => Number(a.nova) - Number(b.nova) || Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** A roleta abre no almoço até as 15h; depois, na janta. */
export const momentoDaHora = (hora: number): Momento => (hora < 15 ? 'almoco' : 'janta');

/** Quantas pessoas comem. */
export const pessoasDe = (p: Pessoa): number => (p === 'ambos' ? 2 : 1);

/** Ids do sorteio, na ordem do prato. */
export const idsDoSorteio = (s: Sorteio): number[] => s.itens.map((i) => i.receitaId);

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
