/**
 * Guia de congelamento. Prazos de qualidade a -18 °C, de guias de extensão universitária
 * baseados no USDA (Kansas State University e Mississippi State University; links no README).
 * Comida guardada sempre congelada é segura; o prazo é de qualidade.
 */

export interface ItemDoGuia {
  alimento: string;
  /** Texto curto: "2 a 3 meses", "Não congelar". */
  prazo: string;
  dica: string;
}

export interface Finalizacao {
  como: string;
  para: string;
}

export const PRAZOS: ItemDoGuia[] = [
  { alimento: 'Carne cozida (moída, assada, bife)', prazo: '2 a 3 meses', dica: 'Congelar com um pouco do caldo para não ressecar.' },
  { alimento: 'Frango cozido', prazo: '4 meses', dica: 'Desfiado congela muito bem.' },
  { alimento: 'Pratos prontos e tortas com carne ou frango', prazo: '2 a 3 meses', dica: 'Strogonoff: congelar sem o creme (ver abaixo).' },
  { alimento: 'Sopas, ensopados e feijão', prazo: '2 a 3 meses', dica: 'Feijão com bacon ou calabresa: até 2 semanas.' },
  { alimento: 'Carne moída crua', prazo: '3 a 4 meses', dica: 'Hambúrguer cru moldado entra aqui.' },
  { alimento: 'Bifes e peças cruas', prazo: '4 a 12 meses', dica: 'Separar os bifes com plástico.' },
  { alimento: 'Frango cru em pedaços', prazo: '9 meses', dica: 'Pode congelar já temperado.' },
  { alimento: 'Legumes (abobrinha, cabotiá)', prazo: '8 a 12 meses', dica: 'Branqueados ou já assados.' },
  { alimento: 'Queijo', prazo: '2 a 3 meses', dica: 'Fica quebradiço: bom para gratinar, não para sanduíche frio.' },
];

export const NAO_CONGELAR: ItemDoGuia[] = [
  { alimento: 'Alface, tomate cru, pepino', prazo: 'Não congelar', dica: 'Ficam moles e aguados. Salada vai para a geladeira, 3 a 4 dias.' },
  { alimento: 'Creme de leite, maionese, molho branco', prazo: 'Não congelar', dica: 'Separam e talham. Congele a base do strogonoff sem o creme e junte o creme zero lactose ao esquentar.' },
  { alimento: 'Frituras (frango frito, bife à milanesa)', prazo: 'Com ressalva', dica: 'Perdem a crocância: finalize na airfryer, não no micro-ondas.' },
  { alimento: 'Batata inglesa cozida', prazo: 'Não congelar', dica: 'Esfarela e fica aguada. Faça no dia, ou use cabotiá no lugar.' },
  { alimento: 'Ovo cozido', prazo: 'Não congelar', dica: 'A clara fica borrachuda.' },
  { alimento: 'Arroz e macarrão puros', prazo: 'Com ressalva', dica: 'Podem ficar moles: cozinhe um pouco al dente e congele achatado em saco.' },
];

export const COMO_CONGELAR: string[] = [
  'Esfriar rápido: espalhar em travessa rasa, depois geladeira, e só então o congelador.',
  'Porcionar em sacos zip achatados (ocupam menos espaço no congelador da geladeira) ou em potes, tirando o ar.',
  'Etiquetar com nome, data e como finalizar.',
  'Temperar levemente e acertar o sal na hora de servir.',
];

export const COMO_DESCONGELAR: string[] = [
  'Geladeira, na véspera: o padrão.',
  'Água fria, em saco bem fechado, trocando a água a cada 30 minutos: para quando esqueceram.',
  'Micro-ondas na função descongelar: só se for comer logo em seguida.',
  'Comida descongelada e reaquecida não volta ao congelador.',
];

export const FINALIZACOES: Finalizacao[] = [
  { como: 'Micro-ondas', para: 'Arroz, feijão, carne moída, frango desfiado, pratos com molho' },
  { como: 'Panela', para: 'Strogonoff (para juntar o creme), molhos que separaram, legumes refogados' },
  { como: 'Airfryer', para: 'Hambúrguer, torta, empanados, cookie congelado, o que precisa ficar crocante' },
];

export const REAQUECER = 'Reaquecer até ficar bem quente no centro (74 °C), mexendo na metade do tempo no micro-ondas.';
