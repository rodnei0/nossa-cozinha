/**
 * Mudanças no banco de receitas pedidas pelo Rodnei para a roleta (dezembro de 2026): carboidratos,
 * feijões, vagem e carne de porco novos; lentilha, panqueca e bolo de banana saem (arquivadas).
 * Vira a migração 0006_receitas_roleta.sql por `pnpm --filter worker receitas-roleta`.
 * Prazos do guia (comum/guia.ts), pelo menor valor da faixa; sem linha no guia, sem prazo.
 */
import type { IngredienteDaSemente } from './ingredientes.js';
import type { PreparoDaSemente } from './preparo.js';
import type { ReceitaDaSemente } from './receitas.js';

const i = (chave: string, nome: string, secao: IngredienteDaSemente['secao'], loja: IngredienteDaSemente['loja'] = 'supermercado'): IngredienteDaSemente =>
  ({ chave, nome, secao, loja, lactose: 'sem' });

export const INGREDIENTES_NOVOS: IngredienteDaSemente[] = [
  i('mandioca', 'Mandioca', 'hortifruti'),
  i('batata', 'Batata', 'hortifruti'),
  i('vagem', 'Vagem', 'hortifruti'),
  i('feijao-preto', 'Feijão preto', 'mercearia', 'atacarejo'),
  i('feijao-vermelho', 'Feijão vermelho', 'mercearia'),
  i('pernil', 'Pernil suíno sem osso', 'acougue'),
  i('lombo-suino', 'Lombo ou alcatra suína', 'acougue'),
  i('picanha-suina', 'Picanha suína', 'acougue'),
];

const TEMPERO = ['cebola', 'alho', 'sal', 'oleo'];

export const RECEITAS_NOVAS: ReceitaDaSemente[] = [
  // Carboidratos
  { chave: 'mandioca', nome: 'Mandioca cozida', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: 'Cozida e escorrida, em porções', finalizacao: 'Micro-ondas ou airfryer', itens: ['mandioca', 'sal'] },
  { chave: 'batata', nome: 'Batata assada na airfryer', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'nao', congelaNota: 'Não congelar: esfarela e fica aguada. Fazer no dia', finalizacao: 'Airfryer', itens: ['batata', 'azeite', 'sal'] },
  // Feijões
  { chave: 'feijao-preto', nome: 'Feijão preto na pressão', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['feijao-preto', ...TEMPERO] },
  { chave: 'feijao-vermelho', nome: 'Feijão vermelho na pressão', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['feijao-vermelho', ...TEMPERO] },
  // Legume
  { chave: 'vagem', nome: 'Vagem refogada', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 8, finalizacao: 'Micro-ondas', itens: ['vagem', 'alho', 'sal', 'azeite'] },
  // Carne de porco
  { chave: 'pernil', nome: 'Pernil assado', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: 'Fatiado ou desfiado, com o caldo', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['pernil', 'cebola', 'alho', 'limao', 'sal', 'oleo'] },
  { chave: 'lombo-suino', nome: 'Lombo suíno assado', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: 'Fatiado, com o caldo', prazoMeses: 2, finalizacao: 'Micro-ondas', itens: ['lombo-suino', 'alho', 'limao', 'sal', 'oleo'] },
  { chave: 'picanha-suina', nome: 'Picanha suína na airfryer', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', prazoMeses: 2, finalizacao: 'Airfryer', itens: ['picanha-suina', 'alho', 'sal'] },
];

const refogado = (cebola = 15, alho = 0.5): Record<string, [number, string]> => ({
  cebola: [cebola, 'g'], alho: [alho, 'dente'], sal: [1, 'g'], oleo: [3, 'ml'],
});

export const PREPARO_NOVO: Record<string, PreparoDaSemente> = {
  mandioca: {
    papel: 'carboidrato',
    itens: { mandioca: [150, 'g'], sal: [1, 'g'] },
    passos: [
      ['Descascar e cortar a mandioca em pedaços, tirando o fio do meio', 'nenhum', 15],
      ['Cozinhar na pressão com água e sal até ficar macia', 'pressao', 20, true],
      ['Escorrer, esfriar e porcionar', 'nenhum', 10],
    ],
  },
  batata: {
    papel: 'carboidrato',
    itens: { batata: [150, 'g'], azeite: [5, 'ml'], sal: [1, 'g'] },
    passos: [
      ['No dia: cortar a batata em gomos com casca e temperar com azeite e sal', 'nenhum', 10],
      ['Assar na airfryer a 200 °C, mexendo na metade', 'airfryer', 25, true],
    ],
  },
  'feijao-preto': {
    papel: 'leguminosa',
    itens: { 'feijao-preto': [50, 'g'], ...refogado() },
    passos: [
      ['Deixar o feijão de molho na véspera e escorrer', 'nenhum', 5],
      ['Cozinhar na pressão com água cobrindo dois dedos', 'pressao', 35, true],
      ['Refogar cebola e alho no óleo, juntar o feijão e o sal e apurar', 'fogao', 10],
      ['Esfriar e porcionar em potes ou cubos', 'nenhum', 10],
    ],
  },
  'feijao-vermelho': {
    papel: 'leguminosa',
    itens: { 'feijao-vermelho': [50, 'g'], ...refogado() },
    passos: [
      ['Deixar o feijão de molho na véspera e escorrer', 'nenhum', 5],
      ['Cozinhar na pressão com água cobrindo dois dedos', 'pressao', 35, true],
      ['Refogar cebola e alho no óleo, juntar o feijão e o sal e apurar', 'fogao', 10],
      ['Esfriar e porcionar em potes ou cubos', 'nenhum', 10],
    ],
  },
  vagem: {
    papel: 'legume',
    itens: { vagem: [80, 'g'], alho: [0.5, 'dente'], sal: [0.5, 'g'], azeite: [5, 'ml'] },
    passos: [
      ['Tirar as pontas e cortar a vagem em pedaços', 'nenhum', 10],
      ['Branquear em água fervente e passar na água gelada', 'fogao', 5],
      ['Refogar com alho e azeite, temperar com sal', 'fogao', 5],
      ['Esfriar e porcionar', 'nenhum', 5],
    ],
  },
  pernil: {
    itens: { pernil: [150, 'g'], cebola: [20, 'g'], alho: [1, 'dente'], limao: [0.25, 'un'], sal: [1.5, 'g'], oleo: [5, 'ml'] },
    passos: [
      ['Temperar o pernil com alho, limão, cebola e sal (de véspera, se der)', 'nenhum', 15],
      ['Assar no forno coberto com papel-alumínio', 'forno', 90, true],
      ['Tirar o papel e dourar', 'forno', 30, true],
      ['Fatiar ou desfiar, juntar o caldo, esfriar e porcionar', 'nenhum', 15],
    ],
  },
  'lombo-suino': {
    itens: { 'lombo-suino': [150, 'g'], alho: [1, 'dente'], limao: [0.25, 'un'], sal: [1.5, 'g'], oleo: [5, 'ml'] },
    passos: [
      ['Temperar o lombo com alho, limão e sal', 'nenhum', 10],
      ['Assar no forno coberto com papel-alumínio', 'forno', 50, true],
      ['Tirar o papel e dourar', 'forno', 20, true],
      ['Fatiar, juntar o caldo, esfriar e porcionar', 'nenhum', 10],
    ],
  },
  'picanha-suina': {
    itens: { 'picanha-suina': [150, 'g'], alho: [0.5, 'dente'], sal: [1.5, 'g'] },
    passos: [
      ['Cortar a picanha em fatias grossas com a gordura e temperar com alho e sal', 'nenhum', 10],
      ['Assar na airfryer a 200 °C, virando na metade', 'airfryer', 25, true],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
};

/** Saem do cardápio: arquivadas (as semanas antigas continuam apontando para elas). */
export const ARQUIVAR = ['lentilha', 'panqueca', 'bolo-banana'];
