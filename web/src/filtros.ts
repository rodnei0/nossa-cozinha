/** Filtros da lista de receitas. Funções puras, com testes em filtros.test.ts. */
import { normaliza } from '../../comum/regras.js';
import type { Lactose, Receita, TipoDeReceita } from '../../comum/tipos.js';

export interface Filtro {
  busca: string;
  tipo: TipoDeReceita | null;
  lactose: Lactose | null;
  soFavoritas: boolean;
  soCongela: boolean;
}

export const FILTRO_VAZIO: Filtro = { busca: '', tipo: null, lactose: null, soFavoritas: false, soCongela: false };

/** A busca olha o nome da receita e o dos ingredientes ("cabotia" acha o escondidinho). */
export function filtra(receitas: Receita[], f: Filtro): Receita[] {
  const termo = normaliza(f.busca);
  return receitas.filter((r) =>
    (!f.tipo || r.tipo === f.tipo)
    && (!f.lactose || r.lactose === f.lactose)
    && (!f.soFavoritas || r.favorita)
    && (!f.soCongela || r.congela !== 'nao')
    && (!termo || normaliza(r.nome).includes(termo) || r.itens.some((i) => normaliza(i.nome).includes(termo))));
}

/** Favoritas primeiro, depois pelo nome. */
export function ordena(receitas: Receita[]): Receita[] {
  return [...receitas].sort((a, b) => Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
