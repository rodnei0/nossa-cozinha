import type { Lactose, Loja, Secao } from '../../../comum/tipos.js';

export interface IngredienteDaSemente {
  chave: string;
  nome: string;
  secao: Secao;
  loja: Loja;
  lactose: Lactose;
  bloqueado?: boolean;
}

const i = (chave: string, nome: string, secao: Secao, lactose: Lactose = 'sem', loja: Loja = 'supermercado'): IngredienteDaSemente =>
  ({ chave, nome, secao, loja, lactose });

/**
 * Ingredientes das receitas iniciais. "troca" = existe versão zero lactose, e a lista de compras
 * vai pedir essa versão. A loja é só um palpite inicial (atacarejo para o que se compra em volume):
 * os dois mudam pela tela.
 */
export const INGREDIENTES: IngredienteDaSemente[] = [
  // Açougue
  i('carne-moida', 'Carne moída', 'acougue'),
  i('peito-frango', 'Peito de frango', 'acougue'),
  i('coxa-frango', 'Coxa e sobrecoxa de frango', 'acougue'),
  i('carne-assar', 'Carne para assar', 'acougue'),
  i('carne-panela', 'Carne para panela (acém ou músculo)', 'acougue'),
  i('bife', 'Bife (patinho ou alcatra)', 'acougue'),
  i('alcatra-cubos', 'Alcatra em cubos', 'acougue'),
  // Hortifruti
  i('cebola', 'Cebola', 'hortifruti'),
  i('alho', 'Alho', 'hortifruti'),
  i('tomate', 'Tomate', 'hortifruti'),
  i('alface', 'Alface', 'hortifruti'),
  i('pepino', 'Pepino', 'hortifruti'),
  i('repolho', 'Repolho', 'hortifruti'),
  i('cenoura', 'Cenoura', 'hortifruti'),
  i('abobrinha', 'Abobrinha', 'hortifruti'),
  i('cabotia', 'Abóbora cabotiá', 'hortifruti'),
  i('pimentao', 'Pimentão', 'hortifruti'),
  i('cheiro-verde', 'Cheiro-verde', 'hortifruti'),
  i('banana', 'Banana', 'hortifruti'),
  i('limao', 'Limão', 'hortifruti'),
  // Laticínios e ovos
  i('creme-leite', 'Creme de leite', 'laticinios', 'troca'),
  i('leite', 'Leite', 'laticinios', 'troca'),
  i('requeijao', 'Requeijão', 'laticinios', 'troca'),
  i('mucarela', 'Muçarela', 'laticinios', 'troca'),
  i('manteiga', 'Manteiga', 'laticinios', 'troca'),
  i('ovo', 'Ovos', 'laticinios', 'sem', 'atacarejo'),
  // Mercearia
  i('arroz', 'Arroz', 'mercearia', 'sem', 'atacarejo'),
  i('feijao', 'Feijão carioca', 'mercearia', 'sem', 'atacarejo'),
  i('lentilha', 'Lentilha', 'mercearia'),
  i('oleo', 'Óleo', 'mercearia', 'sem', 'atacarejo'),
  i('azeite', 'Azeite', 'mercearia'),
  i('sal', 'Sal', 'mercearia', 'sem', 'atacarejo'),
  i('tomate-pelado', 'Tomate pelado ou passata', 'mercearia'),
  i('extrato-tomate', 'Extrato de tomate', 'mercearia'),
  i('champignon', 'Champignon', 'mercearia'),
  i('mostarda', 'Mostarda', 'mercearia'),
  i('shoyu', 'Shoyu', 'mercearia'),
  i('amido', 'Amido de milho', 'mercearia'),
  i('amendoim', 'Amendoim torrado', 'mercearia'),
  i('farinha-trigo', 'Farinha de trigo', 'mercearia', 'sem', 'atacarejo'),
  i('farinha-rosca', 'Farinha de rosca', 'mercearia'),
  i('fermento', 'Fermento em pó', 'mercearia'),
  i('fermento-biologico', 'Fermento biológico', 'mercearia'),
  i('acucar', 'Açúcar', 'mercearia', 'sem', 'atacarejo'),
  i('acucar-mascavo', 'Açúcar mascavo', 'mercearia'),
  i('cacau', 'Cacau em pó', 'mercearia'),
  i('chocolate', 'Chocolate meio amargo', 'mercearia', 'troca'),
  i('aveia', 'Aveia', 'mercearia'),
  i('canela', 'Canela', 'mercearia'),
  i('milho-ervilha', 'Milho e ervilha', 'mercearia'),
  // Padaria
  i('pao-hamburguer', 'Pão de hambúrguer', 'padaria'),
  i('pao-forma', 'Pão de forma', 'padaria'),
  i('tortilha', 'Tortilha para wrap', 'padaria'),
  // Bloqueados: nunca entram em receita nem em sugestão
  { ...i('figado', 'Fígado', 'acougue'), bloqueado: true },
  { ...i('beterraba', 'Beterraba', 'hortifruti'), bloqueado: true },
];
