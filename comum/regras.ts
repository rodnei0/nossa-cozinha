/**
 * Regras do cardápio que valem no servidor e na tela.
 * Funções puras: os testes ficam em server/test/regras.test.ts.
 */
import { LACTOSES, type Lactose } from './tipos.js';

const peso = (l: Lactose) => LACTOSES.indexOf(l);

/**
 * A etiqueta mínima de uma receita é a do ingrediente mais pesado.
 * Ex.: strogonoff leva creme de leite ("troca"), então é pelo menos "troca".
 */
export function lactoseMinima(itens: { lactose: Lactose }[]): Lactose {
  return itens.reduce<Lactose>((max, i) => (peso(i.lactose) > peso(max) ? i.lactose : max), 'sem');
}

/**
 * A etiqueta escolhida pode ser mais pesada que a mínima (a pizza da semana usa queijo comum,
 * embora exista muçarela zero lactose), nunca mais leve.
 */
export function lactoseValida(escolhida: Lactose, itens: { lactose: Lactose }[]): boolean {
  return peso(escolhida) >= peso(lactoseMinima(itens));
}

/**
 * Quantas refeições "contém lactose" a pessoa ainda pode ter na semana.
 * null = sem limite (Erika). Nunca negativo.
 */
export function lactoseRestante(limite: number | null, contemNaSemana: number): number | null {
  if (limite === null) return null;
  return Math.max(0, limite - contemNaSemana);
}

/** Tira acentos e caixa, para comparar e buscar nomes ("Abóbora" = "abobora"). */
export function normaliza(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}
