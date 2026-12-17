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

/** Onde cada passo do preparo acontece. Base do roteiro do domingo. */
export const EQUIPAMENTOS = ['pressao', 'airfryer', 'fogao', 'forno', 'nenhum'] as const;
export type Equipamento = (typeof EQUIPAMENTOS)[number];

/** O lugar de uma base no prato do almoço (arroz + feijão + proteína + legume). */
export const PAPEIS = ['carboidrato', 'leguminosa', 'proteina', 'legume'] as const;
export type Papel = (typeof PAPEIS)[number];

/** Unidades sugeridas na tela. A lista de compras soma por ingrediente e unidade. */
export const UNIDADES = ['g', 'ml', 'un', 'dente', 'fatia'] as const;

export const MOMENTOS = ['almoco', 'janta'] as const;
export type Momento = (typeof MOMENTOS)[number];

/** Para quem é a refeição. Numa célula da semana há uma "ambos" ou uma de cada pessoa. */
export const PESSOAS = ['ambos', 'rodnei', 'erika'] as const;
export type Pessoa = (typeof PESSOAS)[number];
export type Morador = Exclude<Pessoa, 'ambos'>;
export const MORADORES: readonly Morador[] = ['rodnei', 'erika'];

export const STATUS_SEMANA = ['rascunho', 'aprovada', 'preparada', 'encerrada'] as const;
export type StatusSemana = (typeof STATUS_SEMANA)[number];

/** Dias da grade: 1 = segunda ... 5 = sexta. */
export const DIAS = [1, 2, 3, 4, 5] as const;
export type Dia = (typeof DIAS)[number];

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

/** Ingrediente dentro de uma receita, com a quantidade por porção (uma pessoa, uma refeição). */
export interface ItemDaReceita {
  ingredienteId: number;
  nome: string;
  lactose: Lactose;
  secao: Secao;
  bloqueado: boolean;
  quantidade: number | null;
  unidade: string | null;
}

export interface Passo {
  texto: string;
  equipamento: Equipamento;
  minutos: number;
  /** Roda sozinho (pressão, airfryer, forno) enquanto se faz outra coisa. */
  podeParalelo: boolean;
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
  /** Só nas bases: carboidrato, leguminosa, proteína ou legume. */
  papel: Papel | null;
  arquivada: boolean;
  /** Ainda não feita: fica em "Para experimentar" e fora das sugestões. */
  nova: boolean;
  /** Link de onde veio (vídeo, post, blog). */
  fonte: string | null;
  itens: ItemDaReceita[];
  passos: Passo[];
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
  papel: Papel | null;
  /** Só vale ao criar: receita para experimentar. Depois, muda por "Já fiz". */
  nova?: boolean;
  fonte?: string | null;
  itens: { ingredienteId: number; quantidade: number | null; unidade: string | null }[];
  /** null = manter os passos que já existem. */
  passos: Passo[] | null;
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

export const NOMES_EQUIPAMENTO: Record<Equipamento, string> = {
  pressao: 'Pressão', airfryer: 'Airfryer', fogao: 'Fogão', forno: 'Forno', nenhum: 'Bancada',
};

export const NOMES_PAPEL: Record<Papel, string> = {
  carboidrato: 'Carboidrato', leguminosa: 'Leguminosa', proteina: 'Proteína', legume: 'Legume',
};

export const NOMES_MOMENTO: Record<Momento, string> = { almoco: 'Almoço', janta: 'Janta' };

export const NOMES_PESSOA: Record<Pessoa, string> = { ambos: 'Os dois', rodnei: 'Rodnei', erika: 'Erika' };

export const NOMES_DIA: Record<Dia, string> = { 1: 'Segunda', 2: 'Terça', 3: 'Quarta', 4: 'Quinta', 5: 'Sexta' };

/**
 * Categorias da semana por blocos e da roleta. Proteína é prato pronto (strogonoff, carne de panela)
 * ou base de proteína (carne moída, frango desfiado); as outras bases vão pelo papel.
 */
export const CATEGORIAS = ['proteina', 'carboidrato', 'leguminosa', 'legume', 'salada', 'lanche', 'doce'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export const NOMES_CATEGORIA: Record<Categoria, string> = {
  proteina: 'Proteínas', carboidrato: 'Carboidrato', leguminosa: 'Feijão', legume: 'Legumes',
  salada: 'Salada', lanche: 'Lanches da janta', doce: 'Doce',
};

/** Um bloco da semana: uma receita feita no domingo e quantas porções fazer. */
export interface Bloco {
  receitaId: number;
  porcoes: number;
  /** "Gerar semana" não troca o bloco fixado. */
  fixado: boolean;
}

export interface Semana {
  /** Data da segunda-feira, AAAA-MM-DD. */
  segunda: string;
  status: StatusSemana;
  aprovadaEm: string | null;
  domingoFeitoEm: string | null;
  blocos: Bloco[];
  /** As receitas que a semana usa (inclusive arquivadas), para mostrar e validar. */
  receitas: Receita[];
  /** Limite de refeições "contém lactose" por semana de cada morador; null = sem limite. */
  limites: Record<Morador, number | null>;
  /** Receitas da semana anterior: a roleta evita repetir. */
  semanaPassada: number[];
}

export interface ItemDeCompra {
  id: number;
  ingredienteId: number | null;
  /** Nome para mostrar: o do ingrediente (com "zero lactose" quando for o caso) ou o texto do item avulso. */
  nome: string;
  quantidade: number | null;
  unidade: string | null;
  secao: Secao;
  loja: Loja;
  zeroLactose: boolean;
  comprado: boolean;
  /** Nomes das receitas de onde o item veio; vazio no item avulso. */
  receitas: string[];
  avulso: boolean;
}

export interface ItemAvulso {
  texto: string;
  loja: Loja;
  secao: Secao;
}

/** Uma refeição comida, com o que saiu do estoque. */
export interface Comida {
  id: number;
  data: string;
  momento: Momento;
  pessoa: Pessoa;
  receitas: { receitaId: number; nome: string }[];
}

/** O que a tela manda ao comer o que a roleta sorteou. */
export interface ComidaNova {
  momento: Momento;
  pessoa: Pessoa;
  receitas: number[];
}

/** Resposta de GET /api/hoje. */
export interface Hoje {
  /** AAAA-MM-DD no fuso da casa. */
  data: string;
  semana: Semana;
  /** Semanas seguidas com o domingo feito (conta a partir da última). */
  sequencia: number;
  /** O que foi comido hoje. */
  comidas: Comida[];
  /** Receitas comidas nas últimas refeições (de ontem para cá): a roleta evita repetir. */
  recentes: number[];
}

export const UNIDADES_PORCAO = ['cubo', 'pote', 'saco', 'fatia', 'unidade'] as const;
export type UnidadePorcao = (typeof UNIDADES_PORCAO)[number];
export const LOCAIS = ['congelador', 'geladeira'] as const;
export type Local = (typeof LOCAIS)[number];

/** Um passo do roteiro do domingo. */
export interface PassoDoRoteiro {
  id: number;
  posicao: number;
  receitaId: number;
  receita: string;
  texto: string;
  equipamento: Equipamento;
  minutos: number;
  podeParalelo: boolean;
  inicioEm: string | null;
  fimEm: string | null;
  feitoEm: string | null;
}

export interface PorcaoPrevista { receitaId: number; nome: string; quantidade: number; unidade: UnidadePorcao; local: Local }

export interface Domingo {
  segunda: string;
  status: StatusSemana;
  domingoFeitoEm: string | null;
  passos: PassoDoRoteiro[];
  /** O que entra no estoque ao finalizar. */
  porcoes: PorcaoPrevista[];
  /** Duração prevista do roteiro, em minutos. */
  minutosPrevistos: number;
}

/** Um lote do estoque. */
export interface Lote {
  id: number;
  receitaId: number;
  nome: string;
  tipo: TipoDeReceita;
  papel: Papel | null;
  finalizacao: string | null;
  congelaNota: string | null;
  quantidade: number;
  unidade: UnidadePorcao;
  feitaEm: string;
  venceEm: string | null;
  local: Local;
}
