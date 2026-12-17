import type { Equipamento, Papel } from '../../../comum/tipos.js';

/** [texto, equipamento, minutos, pode rodar em paralelo] */
type PassoDaSemente = [string, Equipamento, number, boolean?];

export interface PreparoDaSemente {
  /** Só nas bases: o lugar delas no prato do almoço. */
  papel?: Papel;
  /** Chave do ingrediente → [quantidade por porção, unidade]. Uma porção = uma pessoa, uma refeição. */
  itens: Record<string, [number, string]>;
  passos: PassoDaSemente[];
}

/** Tempero de refogado por porção: cebola, alho, sal e óleo. */
const refogado = (cebola = 20, alho = 1): Record<string, [number, string]> => ({
  cebola: [cebola, 'g'], alho: [alho, 'dente'], sal: [1, 'g'], oleo: [5, 'ml'],
});

/**
 * Quantidades e modo de preparo das 32 receitas iniciais (chaves de dados/receitas.ts).
 * Quantidades caseiras comuns por porção: a lista de compras multiplica pelas refeições da semana
 * (2 porções quando é dos dois). Doces: por porção individual (fatia ou 2 cookies).
 * Gera a migração 0003_preparo.sql (scripts/preparo-sql.ts), que só preenche o que ainda está vazio.
 */
export const PREPARO: Record<string, PreparoDaSemente> = {
  // Bases
  arroz: {
    papel: 'carboidrato',
    itens: { arroz: [60, 'g'], alho: [0.5, 'dente'], sal: [1, 'g'], oleo: [3, 'ml'] },
    passos: [
      ['Lavar o arroz e refogar no óleo com o alho picado', 'fogao', 5],
      ['Juntar água quente (2 partes para 1 de arroz) e o sal; cozinhar tampado em fogo baixo', 'fogao', 15, true],
      ['Deixar um pouco al dente, esfriar espalhado e congelar achatado em saco', 'nenhum', 15],
    ],
  },
  feijao: {
    papel: 'leguminosa',
    itens: { feijao: [50, 'g'], ...refogado(15, 0.5), oleo: [3, 'ml'] },
    passos: [
      ['Deixar o feijão de molho na véspera e escorrer', 'nenhum', 5],
      ['Cozinhar na pressão com água cobrindo dois dedos', 'pressao', 30, true],
      ['Refogar cebola e alho no óleo, juntar o feijão e o sal e apurar', 'fogao', 10],
      ['Esfriar e porcionar em potes ou cubos', 'nenhum', 10],
    ],
  },
  lentilha: {
    papel: 'leguminosa',
    itens: { lentilha: [50, 'g'], ...refogado(15, 0.5), oleo: [3, 'ml'] },
    passos: [
      ['Refogar cebola e alho no óleo', 'fogao', 5],
      ['Juntar a lentilha lavada, água cobrindo e o sal; cozinhar até ficar macia sem desmanchar', 'fogao', 20, true],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
  'carne-moida': {
    papel: 'proteina',
    itens: { 'carne-moida': [120, 'g'], ...refogado(20, 1), oleo: [3, 'ml'], 'cheiro-verde': [3, 'g'] },
    passos: [
      ['Refogar cebola e alho no óleo', 'fogao', 5],
      ['Juntar a carne moída e o sal e mexer até soltar e secar a água', 'fogao', 15],
      ['Desligar, juntar o cheiro-verde, esfriar e porcionar', 'nenhum', 10],
    ],
  },
  'frango-desfiado': {
    papel: 'proteina',
    itens: { 'peito-frango': [120, 'g'], ...refogado(20, 1), oleo: [3, 'ml'], tomate: [30, 'g'] },
    passos: [
      ['Cozinhar o peito de frango na pressão com água e sal', 'pressao', 15, true],
      ['Desfiar o frango ainda morno', 'nenhum', 10],
      ['Refogar cebola, alho e tomate, juntar o frango e apurar', 'fogao', 10],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
  cabotia: {
    papel: 'legume',
    itens: { cabotia: [150, 'g'], azeite: [5, 'ml'], sal: [1, 'g'] },
    passos: [
      ['Cortar a cabotiá em cubos com casca, temperar com azeite e sal', 'nenhum', 10],
      ['Assar na airfryer a 200 °C, mexendo na metade', 'airfryer', 25, true],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
  abobrinha: {
    papel: 'legume',
    itens: { abobrinha: [120, 'g'], ...refogado(15, 0.5), oleo: [3, 'ml'] },
    passos: [
      ['Cortar a abobrinha em meia-lua', 'nenhum', 5],
      ['Refogar cebola e alho, juntar a abobrinha e o sal e cozinhar sem deixar amolecer demais', 'fogao', 10],
      ['Esfriar e porcionar', 'nenhum', 5],
    ],
  },
  'molho-tomate': {
    itens: { 'tomate-pelado': [100, 'g'], cebola: [15, 'g'], alho: [0.5, 'dente'], azeite: [5, 'ml'], sal: [1, 'g'] },
    passos: [
      ['Refogar cebola e alho no azeite', 'fogao', 5],
      ['Juntar o tomate pelado amassado e o sal; cozinhar em fogo baixo, tampado pela metade', 'fogao', 25, true],
      ['Esfriar e porcionar', 'nenhum', 5],
    ],
  },
  'repolho-refogado': {
    papel: 'legume',
    itens: { repolho: [100, 'g'], ...refogado(15, 0.5), oleo: [3, 'ml'] },
    passos: [
      ['Fatiar o repolho fino', 'nenhum', 5],
      ['Refogar cebola e alho, juntar o repolho e o sal e mexer até murchar', 'fogao', 10],
      ['Esfriar e porcionar', 'nenhum', 5],
    ],
  },
  // Pratos de almoço
  'strogonoff-frango': {
    itens: {
      'peito-frango': [150, 'g'], 'creme-leite': [50, 'g'], champignon: [25, 'g'], 'extrato-tomate': [10, 'g'],
      mostarda: [5, 'g'], ...refogado(),
    },
    passos: [
      ['Cortar o frango em cubos e temperar com sal', 'nenhum', 10],
      ['Dourar o frango no óleo com cebola e alho', 'fogao', 12],
      ['Juntar extrato, mostarda, champignon e um pouco de água; cozinhar', 'fogao', 10],
      ['Esfriar e congelar sem o creme; o creme entra na hora de esquentar', 'nenhum', 10],
    ],
  },
  'strogonoff-carne': {
    itens: {
      'alcatra-cubos': [150, 'g'], 'creme-leite': [50, 'g'], champignon: [25, 'g'], 'extrato-tomate': [10, 'g'],
      mostarda: [5, 'g'], ...refogado(),
    },
    passos: [
      ['Temperar a alcatra em cubos com sal', 'nenhum', 5],
      ['Selar a carne em fogo alto, aos poucos, e reservar', 'fogao', 12],
      ['Refogar cebola e alho, voltar a carne com extrato, mostarda, champignon e água; cozinhar', 'fogao', 15],
      ['Esfriar e congelar sem o creme; o creme entra na hora de esquentar', 'nenhum', 10],
    ],
  },
  'frango-xadrez': {
    itens: {
      'peito-frango': [150, 'g'], pimentao: [60, 'g'], cebola: [40, 'g'], shoyu: [15, 'ml'], amido: [5, 'g'],
      amendoim: [15, 'g'], alho: [1, 'dente'], oleo: [5, 'ml'],
    },
    passos: [
      ['Cortar frango, pimentão e cebola em cubos', 'nenhum', 10],
      ['Dourar o frango no óleo com alho', 'fogao', 10],
      ['Juntar pimentão e cebola, o shoyu e o amido dissolvido em água; engrossar', 'fogao', 8],
      ['Juntar o amendoim, esfriar e porcionar', 'nenhum', 10],
    ],
  },
  'carne-assada-cabotia': {
    itens: {
      'carne-assar': [150, 'g'], cabotia: [150, 'g'], cebola: [30, 'g'], alho: [1, 'dente'], sal: [1.5, 'g'], azeite: [5, 'ml'],
    },
    passos: [
      ['Temperar a carne com alho, sal e azeite', 'nenhum', 10],
      ['Cozinhar a carne na pressão com cebola e um pouco de água', 'pressao', 40, true],
      ['Assar a cabotiá em cubos na airfryer', 'airfryer', 25, true],
      ['Fatiar a carne, juntar com a cabotiá e o caldo, esfriar e porcionar', 'nenhum', 15],
    ],
  },
  'carne-panela': {
    itens: { 'carne-panela': [150, 'g'], cenoura: [60, 'g'], tomate: [40, 'g'], ...refogado(30, 1) },
    passos: [
      ['Cortar a carne em cubos grandes e temperar com sal', 'nenhum', 5],
      ['Dourar a carne na própria panela de pressão com cebola e alho', 'pressao', 10],
      ['Juntar tomate e água e cozinhar na pressão', 'pressao', 35, true],
      ['Juntar a cenoura em rodelas e cozinhar mais um pouco sem pressão', 'pressao', 10],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
  'frango-airfryer': {
    itens: { 'coxa-frango': [250, 'g'], alho: [1, 'dente'], limao: [0.25, 'un'], sal: [1.5, 'g'], oleo: [5, 'ml'] },
    passos: [
      ['Temperar a coxa e sobrecoxa com alho, limão e sal', 'nenhum', 10],
      ['Assar na airfryer a 200 °C, pincelando óleo e virando na metade', 'airfryer', 30, true],
      ['Esfriar e congelar em porções', 'nenhum', 10],
    ],
  },
  'bife-acebolado': {
    itens: { bife: [150, 'g'], cebola: [60, 'g'], alho: [1, 'dente'], sal: [1, 'g'], oleo: [5, 'ml'] },
    passos: [
      ['Temperar os bifes com alho e sal', 'nenhum', 5],
      ['Congelar os bifes crus, separados com plástico, e a cebola fatiada à parte', 'nenhum', 10],
      ['No dia: fritar os bifes em frigideira bem quente e dourar a cebola no mesmo óleo', 'fogao', 10],
    ],
  },
  almondegas: {
    itens: {
      'carne-moida': [130, 'g'], ovo: [0.25, 'un'], 'farinha-rosca': [10, 'g'], 'tomate-pelado': [100, 'g'],
      'cheiro-verde': [3, 'g'], ...refogado(),
    },
    passos: [
      ['Misturar carne, ovo, farinha de rosca, cheiro-verde, metade da cebola, alho e sal; enrolar as bolinhas', 'nenhum', 20],
      ['Dourar as almôndegas na airfryer', 'airfryer', 15, true],
      ['Fazer o molho com o resto da cebola e o tomate pelado', 'fogao', 15],
      ['Juntar as almôndegas ao molho, cozinhar mais um pouco, esfriar e porcionar', 'fogao', 10],
    ],
  },
  escondidinho: {
    itens: { 'carne-moida': [120, 'g'], cabotia: [200, 'g'], mucarela: [30, 'g'], ...refogado(), sal: [1.5, 'g'] },
    passos: [
      ['Cozinhar a cabotiá em pedaços na pressão', 'pressao', 10, true],
      ['Refogar a carne moída com cebola, alho e sal', 'fogao', 15],
      ['Amassar a cabotiá com sal até virar purê', 'nenhum', 5],
      ['Montar em potes: carne, purê e muçarela por cima; esfriar e congelar', 'nenhum', 15],
    ],
  },
  picadinho: {
    itens: { 'alcatra-cubos': [150, 'g'], abobrinha: [60, 'g'], cenoura: [50, 'g'], tomate: [40, 'g'], ...refogado() },
    passos: [
      ['Selar a alcatra em cubos com sal', 'fogao', 10],
      ['Refogar cebola, alho e tomate, juntar a carne e um pouco de água; cozinhar', 'fogao', 20, true],
      ['Juntar cenoura e abobrinha em cubos e cozinhar até ficarem macias', 'fogao', 10],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
  'frango-molho': {
    itens: { 'peito-frango': [150, 'g'], 'tomate-pelado': [100, 'g'], 'cheiro-verde': [3, 'g'], ...refogado() },
    passos: [
      ['Cortar o frango em cubos e temperar com sal', 'nenhum', 5],
      ['Dourar o frango com cebola e alho', 'fogao', 10],
      ['Juntar o tomate pelado e cozinhar em fogo baixo', 'fogao', 20, true],
      ['Juntar o cheiro-verde, esfriar e porcionar', 'nenhum', 10],
    ],
  },
  // Lanches da janta
  hamburguer: {
    itens: {
      'carne-moida': [150, 'g'], 'pao-hamburguer': [1, 'un'], alface: [15, 'g'], tomate: [40, 'g'], cebola: [15, 'g'], sal: [1, 'g'],
    },
    passos: [
      ['Misturar a carne com cebola ralada e sal e moldar os hambúrgueres', 'nenhum', 15],
      ['Congelar crus, separados com plástico', 'nenhum', 5],
      ['No dia: assar na airfryer e montar no pão com alface e tomate', 'airfryer', 15],
    ],
  },
  'torta-frango': {
    itens: {
      'peito-frango': [100, 'g'], leite: [60, 'ml'], ovo: [0.5, 'un'], oleo: [15, 'ml'], 'farinha-trigo': [40, 'g'],
      fermento: [3, 'g'], 'milho-ervilha': [30, 'g'], tomate: [30, 'g'], cebola: [15, 'g'], sal: [1, 'g'],
    },
    passos: [
      ['Cozinhar e desfiar o frango; refogar com tomate, cebola, milho e ervilha', 'fogao', 20],
      ['Bater no liquidificador leite, ovos, óleo, farinha e sal; juntar o fermento', 'nenhum', 10],
      ['Montar massa, recheio e massa na forma e assar a 180 °C', 'forno', 40, true],
      ['Esfriar, cortar em fatias e congelar', 'nenhum', 15],
    ],
  },
  'sanduiche-natural': {
    itens: {
      'pao-forma': [2, 'fatia'], 'peito-frango': [80, 'g'], requeijao: [20, 'g'], cenoura: [30, 'g'], alface: [10, 'g'], tomate: [30, 'g'],
    },
    passos: [
      ['Cozinhar e desfiar o frango; misturar com requeijão e cenoura ralada', 'pressao', 20, true],
      ['Montar os sanduíches com alface e tomate na hora de levar, e guardar na geladeira', 'nenhum', 10],
    ],
  },
  wrap: {
    itens: {
      tortilha: [1, 'un'], 'carne-moida': [120, 'g'], alface: [15, 'g'], tomate: [40, 'g'], cebola: [15, 'g'], sal: [1, 'g'],
    },
    passos: [
      ['Refogar a carne moída com cebola e sal', 'fogao', 15],
      ['Esfriar e congelar só o recheio, em porções', 'nenhum', 10],
      ['No dia: esquentar o recheio e a tortilha na frigideira e enrolar com alface e tomate', 'fogao', 10],
    ],
  },
  panqueca: {
    itens: {
      'farinha-trigo': [40, 'g'], leite: [80, 'ml'], ovo: [0.5, 'un'], 'carne-moida': [100, 'g'], 'tomate-pelado': [60, 'g'],
      cebola: [15, 'g'], sal: [1, 'g'], oleo: [5, 'ml'],
    },
    passos: [
      ['Bater leite, ovos, farinha e sal no liquidificador', 'nenhum', 5],
      ['Fazer os discos na frigideira untada', 'fogao', 20],
      ['Refogar a carne com cebola e metade do tomate pelado', 'fogao', 15],
      ['Rechear, enrolar, cobrir com o resto do molho e congelar', 'nenhum', 15],
    ],
  },
  esfiha: {
    itens: {
      'farinha-trigo': [80, 'g'], 'fermento-biologico': [2, 'g'], leite: [40, 'ml'], 'carne-moida': [80, 'g'], tomate: [30, 'g'],
      cebola: [15, 'g'], limao: [0.25, 'un'], sal: [1, 'g'], oleo: [10, 'ml'],
    },
    passos: [
      ['Fazer a massa com farinha, fermento, leite morno, óleo e sal; deixar crescer', 'nenhum', 45, true],
      ['Misturar a carne crua com tomate, cebola picados, limão e sal', 'nenhum', 10],
      ['Abrir os discos, cobrir com o recheio e assar a 200 °C', 'forno', 20, true],
      ['Esfriar e congelar', 'nenhum', 10],
    ],
  },
  pizza: {
    itens: {
      'farinha-trigo': [100, 'g'], 'fermento-biologico': [2, 'g'], mucarela: [60, 'g'], 'tomate-pelado': [40, 'g'],
      tomate: [30, 'g'], azeite: [5, 'ml'], sal: [1, 'g'],
    },
    passos: [
      ['Fazer a massa com farinha, fermento, água morna, azeite e sal; deixar crescer', 'nenhum', 60, true],
      ['Abrir a massa, cobrir com tomate pelado e pré-assar a 220 °C', 'forno', 10, true],
      ['Cobrir com muçarela e tomate e terminar de assar', 'forno', 10],
      ['Esfriar, cortar em fatias e congelar', 'nenhum', 10],
    ],
  },
  // Doces (porção individual)
  'bolo-cenoura': {
    itens: {
      cenoura: [30, 'g'], ovo: [0.3, 'un'], oleo: [10, 'ml'], acucar: [20, 'g'], 'farinha-trigo': [20, 'g'], fermento: [1.5, 'g'],
      cacau: [4, 'g'], manteiga: [3, 'g'], leite: [8, 'ml'],
    },
    passos: [
      ['Bater cenoura, ovos, óleo e açúcar no liquidificador; misturar a farinha e o fermento', 'nenhum', 10],
      ['Assar a 180 °C', 'forno', 40, true],
      ['Fazer a cobertura com cacau, açúcar, manteiga e leite', 'fogao', 8],
      ['Esfriar, cortar em fatias e congelar', 'nenhum', 15],
    ],
  },
  'bolo-banana': {
    itens: {
      banana: [0.3, 'un'], ovo: [0.2, 'un'], oleo: [8, 'ml'], 'acucar-mascavo': [12, 'g'], aveia: [10, 'g'],
      'farinha-trigo': [12, 'g'], canela: [0.5, 'g'], fermento: [1.5, 'g'],
    },
    passos: [
      ['Amassar as bananas e misturar ovos, óleo e açúcar mascavo', 'nenhum', 10],
      ['Juntar aveia, farinha, canela e por último o fermento', 'nenhum', 5],
      ['Assar a 180 °C', 'forno', 35, true],
      ['Esfriar, cortar em fatias e congelar', 'nenhum', 15],
    ],
  },
  cookie: {
    itens: {
      manteiga: [10, 'g'], 'acucar-mascavo': [8, 'g'], acucar: [5, 'g'], ovo: [0.1, 'un'], 'farinha-trigo': [15, 'g'],
      chocolate: [10, 'g'], fermento: [0.5, 'g'],
    },
    passos: [
      ['Misturar manteiga e açúcares, juntar o ovo, a farinha, o fermento e o chocolate picado', 'nenhum', 15],
      ['Fazer bolinhas e congelar a massa crua', 'nenhum', 10],
      ['No dia: assar as bolinhas na airfryer a 160 °C', 'airfryer', 10],
    ],
  },
  // Saladas
  'salada-simples': {
    itens: { alface: [30, 'g'], tomate: [50, 'g'], pepino: [40, 'g'], azeite: [5, 'ml'], limao: [0.1, 'un'], sal: [0.5, 'g'] },
    passos: [
      ['Lavar e secar bem as folhas; picar tomate e pepino', 'nenhum', 15],
      ['Guardar em pote fechado na geladeira, sem tempero; temperar na hora', 'nenhum', 5],
    ],
  },
  'salada-repolho': {
    itens: { repolho: [60, 'g'], cenoura: [30, 'g'], limao: [0.1, 'un'], azeite: [5, 'ml'], sal: [0.5, 'g'] },
    passos: [
      ['Fatiar o repolho bem fino e ralar a cenoura', 'nenhum', 10],
      ['Guardar em pote fechado na geladeira; temperar com limão, azeite e sal na hora', 'nenhum', 5],
    ],
  },
};
