/** Tipos que o servidor e a tela compartilham. */

/** Etiqueta de lactose, da mais leve para a mais pesada. Ver `comum/regras.ts`. */
export const LACTOSES = ['sem', 'troca', 'contem'] as const;
export type Lactose = (typeof LACTOSES)[number];

export const TIPOS_DE_RECEITA = ['base', 'prato', 'lanche', 'doce', 'salada'] as const;
export type TipoDeReceita = (typeof TIPOS_DE_RECEITA)[number];

export const REFEICOES = ['almoco', 'janta', 'ambos', 'sobremesa'] as const;
export type Refeicao = (typeof REFEICOES)[number];

export const CONGELA = ['sim', 'nao', 'parcial'] as const;
export type Congela = (typeof CONGELA)[number];

/** Seções do mercado, na ordem em que a lista de compras vai aparecer. */
export const SECOES = ['acougue', 'hortifruti', 'laticinios', 'mercearia', 'padaria', 'congelados', 'outros'] as const;
export type Secao = (typeof SECOES)[number];

export const LOJAS = ['supermercado', 'atacarejo'] as const;
export type Loja = (typeof LOJAS)[number];

export interface Eu {
  id: string;
  nome: string;
  /** Refeições "contém lactose" por semana; null = sem limite. */
  limiteLactose: number | null;
}

export interface Ingrediente {
  id: number;
  nome: string;
  secao: Secao;
  loja: Loja;
  lactose: Lactose;
  /** Nunca entra em receita nem em sugestão (fígado, beterraba). */
  bloqueado: boolean;
}

/** Ingrediente dentro de uma receita. A quantidade chega na entrega 2. */
export interface ItemDaReceita {
  ingredienteId: number;
  nome: string;
  lactose: Lactose;
  quantidade: number | null;
  unidade: string | null;
}

export interface Receita {
  id: number;
  nome: string;
  tipo: TipoDeReceita;
  refeicao: Refeicao;
  lactose: Lactose;
  congela: Congela;
  /** Como congela, quando é "parcial" ou tem ressalva (ex.: "sem o creme"). */
  congelaNota: string | null;
  /** Prazo de qualidade no congelador, em meses; null = o guia não dá prazo. */
  prazoMeses: number | null;
  /** Como esquentar ou servir (ex.: "Panela, juntando o creme"). */
  finalizacao: string;
  favorita: boolean;
  itens: ItemDaReceita[];
}

/** O que a tela manda para criar ou mudar uma receita. */
export interface ReceitaNova {
  nome: string;
  tipo: TipoDeReceita;
  refeicao: Refeicao;
  lactose: Lactose;
  congela: Congela;
  congelaNota: string | null;
  prazoMeses: number | null;
  finalizacao: string;
  favorita: boolean;
  itens: { ingredienteId: number; quantidade: number | null; unidade: string | null }[];
}

export interface IngredienteNovo {
  nome: string;
  secao: Secao;
  loja: Loja;
  lactose: Lactose;
}

export const NOMES_LACTOSE: Record<Lactose, string> = {
  sem: 'Sem lactose',
  troca: 'Troca zero lactose',
  contem: 'Contém lactose',
};

export const NOMES_TIPO: Record<TipoDeReceita, string> = {
  base: 'Base', prato: 'Prato', lanche: 'Lanche', doce: 'Doce', salada: 'Salada',
};

export const NOMES_REFEICAO: Record<Refeicao, string> = {
  almoco: 'Almoço', janta: 'Janta', ambos: 'Almoço e janta', sobremesa: 'Sobremesa',
};

export const NOMES_CONGELA: Record<Congela, string> = {
  sim: 'Congela', nao: 'Não congela', parcial: 'Congela com ressalva',
};

export const NOMES_SECAO: Record<Secao, string> = {
  acougue: 'Açougue', hortifruti: 'Hortifruti', laticinios: 'Laticínios', mercearia: 'Mercearia',
  padaria: 'Padaria', congelados: 'Congelados', outros: 'Outros',
};

export const NOMES_LOJA: Record<Loja, string> = { supermercado: 'Supermercado', atacarejo: 'Atacarejo' };
