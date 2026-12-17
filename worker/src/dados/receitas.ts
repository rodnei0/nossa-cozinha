import type { Congela, Lactose, Refeicao, TipoDeReceita } from '../../../comum/tipos.js';

export interface ReceitaDaSemente {
  chave: string;
  nome: string;
  tipo: TipoDeReceita;
  refeicao: Refeicao;
  lactose: Lactose;
  congela: Congela;
  congelaNota?: string;
  prazoMeses?: number;
  finalizacao: string;
  /** Chaves de dados/ingredientes.ts, na ordem. Quantidades chegam na entrega 2. */
  itens: string[];
}

const TEMPERO = ['cebola', 'alho', 'sal', 'oleo'];

/**
 * As 32 receitas iniciais da especificação: comida simples, sem fígado nem beterraba.
 * Prazos do guia de congelamento (comum/guia.ts), pelo menor valor da faixa.
 */
export const RECEITAS: ReceitaDaSemente[] = [
  // Bases (a matriz de ingredientes)
  { chave: 'arroz', nome: 'Arroz branco soltinho', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'parcial', congelaNota: 'Cozinhar um pouco al dente e congelar achatado em saco', finalizacao: 'Micro-ondas', itens: ['arroz', 'alho', 'sal', 'oleo'] },
  { chave: 'feijao', nome: 'Feijão carioca na pressão', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['feijao', ...TEMPERO] },
  { chave: 'lentilha', nome: 'Lentilha temperada', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['lentilha', ...TEMPERO] },
  { chave: 'carne-moida', nome: 'Carne moída refogada', tipo: 'base', refeicao: 'ambos', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['carne-moida', ...TEMPERO, 'cheiro-verde'] },
  { chave: 'frango-desfiado', nome: 'Frango desfiado temperado', tipo: 'base', refeicao: 'ambos', lactose: 'sem', congela: 'sim', prazoMeses: 4, finalizacao: 'Micro-ondas', itens: ['peito-frango', ...TEMPERO, 'tomate'] },
  { chave: 'cabotia', nome: 'Abóbora cabotiá assada', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 8, finalizacao: 'Micro-ondas ou airfryer', itens: ['cabotia', 'azeite', 'sal'] },
  { chave: 'abobrinha', nome: 'Abobrinha refogada', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'parcial', congelaNota: 'Solta um pouco de água ao descongelar', prazoMeses: 8, finalizacao: 'Panela', itens: ['abobrinha', ...TEMPERO] },
  { chave: 'molho-tomate', nome: 'Molho de tomate caseiro', tipo: 'base', refeicao: 'ambos', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Panela', itens: ['tomate-pelado', 'cebola', 'alho', 'azeite', 'sal'] },
  { chave: 'repolho-refogado', nome: 'Repolho refogado', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 8, finalizacao: 'Panela', itens: ['repolho', ...TEMPERO] },
  // Pratos de almoço
  { chave: 'strogonoff-frango', nome: 'Strogonoff de frango', tipo: 'prato', refeicao: 'almoco', lactose: 'troca', congela: 'parcial', congelaNota: 'Congelar sem o creme', prazoMeses: 2, finalizacao: 'Panela, juntando o creme', itens: ['peito-frango', 'creme-leite', 'champignon', 'extrato-tomate', 'mostarda', ...TEMPERO] },
  { chave: 'strogonoff-carne', nome: 'Strogonoff de carne', tipo: 'prato', refeicao: 'almoco', lactose: 'troca', congela: 'parcial', congelaNota: 'Congelar sem o creme', prazoMeses: 2, finalizacao: 'Panela, juntando o creme', itens: ['alcatra-cubos', 'creme-leite', 'champignon', 'extrato-tomate', 'mostarda', ...TEMPERO] },
  { chave: 'frango-xadrez', nome: 'Frango xadrez', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Panela', itens: ['peito-frango', 'pimentao', 'cebola', 'shoyu', 'amido', 'amendoim', 'alho', 'oleo'] },
  { chave: 'carne-assada-cabotia', nome: 'Carne assada com cabotiá', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['carne-assar', 'cabotia', 'cebola', 'alho', 'sal', 'azeite'] },
  { chave: 'carne-panela', nome: 'Carne de panela com cenoura (na pressão)', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: 'Sem batata', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['carne-panela', 'cenoura', 'tomate', ...TEMPERO] },
  { chave: 'frango-airfryer', nome: 'Frango frito na airfryer', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: 'Esquentar na airfryer para voltar a crocância', prazoMeses: 4, finalizacao: 'Airfryer', itens: ['coxa-frango', 'alho', 'limao', 'sal', 'oleo'] },
  { chave: 'bife-acebolado', nome: 'Bife acebolado', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'parcial', congelaNota: 'Congelar o bife cru temperado e fazer no dia', prazoMeses: 4, finalizacao: 'Panela, no dia', itens: ['bife', 'cebola', 'alho', 'sal', 'oleo'] },
  { chave: 'almondegas', nome: 'Almôndegas ao molho', tipo: 'prato', refeicao: 'ambos', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['carne-moida', 'ovo', 'farinha-rosca', 'tomate-pelado', 'cheiro-verde', ...TEMPERO] },
  { chave: 'escondidinho', nome: 'Escondidinho de cabotiá com carne moída', tipo: 'prato', refeicao: 'almoco', lactose: 'troca', congela: 'sim', prazoMeses: 2, finalizacao: 'Airfryer', itens: ['carne-moida', 'cabotia', 'mucarela', ...TEMPERO] },
  { chave: 'picadinho', nome: 'Picadinho com abobrinha e cenoura', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['alcatra-cubos', 'abobrinha', 'cenoura', 'tomate', ...TEMPERO] },
  { chave: 'frango-molho', nome: 'Frango ao molho de tomate', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['peito-frango', 'tomate-pelado', 'cheiro-verde', ...TEMPERO] },
  // Lanches da janta
  { chave: 'hamburguer', nome: 'Hambúrguer caseiro', tipo: 'lanche', refeicao: 'janta', lactose: 'sem', congela: 'sim', congelaNota: 'Cru, moldado e separado com plástico', prazoMeses: 3, finalizacao: 'Airfryer', itens: ['carne-moida', 'pao-hamburguer', 'alface', 'tomate', 'cebola', 'sal'] },
  { chave: 'torta-frango', nome: 'Torta de frango de liquidificador', tipo: 'lanche', refeicao: 'janta', lactose: 'troca', congela: 'sim', congelaNota: 'Em fatias', prazoMeses: 2, finalizacao: 'Airfryer', itens: ['peito-frango', 'leite', 'ovo', 'oleo', 'farinha-trigo', 'fermento', 'milho-ervilha', 'tomate', 'cebola', 'sal'] },
  { chave: 'sanduiche-natural', nome: 'Sanduíche natural de frango', tipo: 'lanche', refeicao: 'janta', lactose: 'troca', congela: 'nao', congelaNota: 'Geladeira por até 2 dias', finalizacao: 'Frio', itens: ['pao-forma', 'peito-frango', 'requeijao', 'cenoura', 'alface', 'tomate'] },
  { chave: 'wrap', nome: 'Wrap de carne moída', tipo: 'lanche', refeicao: 'janta', lactose: 'sem', congela: 'parcial', congelaNota: 'Congelar só o recheio', prazoMeses: 2, finalizacao: 'Frigideira', itens: ['tortilha', 'carne-moida', 'alface', 'tomate', 'cebola', 'sal'] },
  { chave: 'panqueca', nome: 'Panqueca de carne moída', tipo: 'lanche', refeicao: 'janta', lactose: 'troca', congela: 'sim', congelaNota: 'Enrolada', prazoMeses: 2, finalizacao: 'Airfryer', itens: ['farinha-trigo', 'leite', 'ovo', 'carne-moida', 'tomate-pelado', 'cebola', 'sal', 'oleo'] },
  { chave: 'esfiha', nome: 'Esfiha aberta de carne', tipo: 'lanche', refeicao: 'janta', lactose: 'troca', congela: 'sim', prazoMeses: 2, finalizacao: 'Airfryer', itens: ['farinha-trigo', 'fermento-biologico', 'leite', 'carne-moida', 'tomate', 'cebola', 'limao', 'sal', 'oleo'] },
  { chave: 'pizza', nome: 'Pizza caseira', tipo: 'lanche', refeicao: 'janta', lactose: 'contem', congela: 'sim', congelaNota: 'Em fatias', prazoMeses: 2, finalizacao: 'Airfryer', itens: ['farinha-trigo', 'fermento-biologico', 'mucarela', 'tomate-pelado', 'tomate', 'azeite', 'sal'] },
  // Doces
  { chave: 'bolo-cenoura', nome: 'Bolo de cenoura com cobertura', tipo: 'doce', refeicao: 'sobremesa', lactose: 'troca', congela: 'sim', congelaNota: 'Em fatias', finalizacao: 'Temperatura ambiente', itens: ['cenoura', 'ovo', 'oleo', 'acucar', 'farinha-trigo', 'fermento', 'cacau', 'manteiga', 'leite'] },
  { chave: 'bolo-banana', nome: 'Bolo de banana', tipo: 'doce', refeicao: 'sobremesa', lactose: 'sem', congela: 'sim', congelaNota: 'Em fatias', finalizacao: 'Temperatura ambiente', itens: ['banana', 'ovo', 'oleo', 'acucar-mascavo', 'aveia', 'farinha-trigo', 'canela', 'fermento'] },
  { chave: 'cookie', nome: 'Cookie de chocolate', tipo: 'doce', refeicao: 'sobremesa', lactose: 'troca', congela: 'sim', congelaNota: 'Massa crua em bolinhas', finalizacao: 'Airfryer', itens: ['manteiga', 'acucar-mascavo', 'acucar', 'ovo', 'farinha-trigo', 'chocolate', 'fermento'] },
  // Saladas
  { chave: 'salada-simples', nome: 'Salada simples (alface, tomate, pepino)', tipo: 'salada', refeicao: 'almoco', lactose: 'sem', congela: 'nao', congelaNota: 'Geladeira por 3 a 4 dias', finalizacao: 'Fria', itens: ['alface', 'tomate', 'pepino', 'azeite', 'limao', 'sal'] },
  { chave: 'salada-repolho', nome: 'Salada de repolho', tipo: 'salada', refeicao: 'almoco', lactose: 'sem', congela: 'nao', congelaNota: 'Geladeira por até 4 dias', finalizacao: 'Fria', itens: ['repolho', 'cenoura', 'limao', 'azeite', 'sal'] },
];
