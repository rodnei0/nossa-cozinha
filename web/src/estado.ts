/** Dados carregados do servidor, guardados enquanto a tela está aberta. */
import type { Eu, Ingrediente, Receita } from '../../comum/tipos.js';
import { api } from './api.js';

export const estado: {
  eu: Eu | null;
  receitas: Receita[] | null;
  ingredientes: Ingrediente[] | null;
} = { eu: null, receitas: null, ingredientes: null };

export async function receitas(): Promise<Receita[]> {
  estado.receitas ??= await api<Receita[]>('/receitas');
  return estado.receitas;
}

export async function ingredientes(): Promise<Ingrediente[]> {
  estado.ingredientes ??= await api<Ingrediente[]>('/ingredientes');
  return estado.ingredientes;
}

/** Depois de mudar algo no servidor: a próxima tela busca de novo. */
export function esquece(o: 'receitas' | 'ingredientes' | 'tudo' = 'tudo'): void {
  if (o !== 'ingredientes') estado.receitas = null;
  if (o !== 'receitas') estado.ingredientes = null;
}
