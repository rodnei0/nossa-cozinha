/**
 * Receitas para experimentar (dezembro de 2026): achadas em sites de receita (TudoGostoso e Receiteria)
 * por serem parecidas com as do dia a dia. Entram com `nova` = verdadeiro: ficam na aba "Para experimentar"
 * e só vão para as sugestões quando marcadas como feitas.
 *
 * Quantidades: as da fonte, convertidas para g/ml (1 xícara de líquido = 240 ml, de farinha = 120 g,
 * de açúcar = 180 g; colher de sopa = 15 ml; colher de chá = 5 g; copo americano = 190 ml; cebola média
 * = 150 g; batata média = 150 g; tomate = 100 g; maço de couve = 200 g, de brócolis = 500 g, de ervas = 50 g)
 * e divididas pelo rendimento. "A gosto" virou um valor pequeno de referência. Água não entra.
 * Prazos do guia (comum/guia.ts), pelo menor valor da faixa; sem linha no guia, sem prazo.
 * Vira a migração 0008 por `pnpm --filter worker receitas-pesquisa`.
 */
import type { Equipamento, Papel } from '../../../comum/tipos.js';
import type { IngredienteDaSemente } from './ingredientes.js';
import type { PreparoDaSemente } from './preparo.js';
import type { ReceitaDaSemente } from './receitas.js';

const i = (chave: string, nome: string, secao: IngredienteDaSemente['secao'], lactose: IngredienteDaSemente['lactose'] = 'sem', loja: IngredienteDaSemente['loja'] = 'supermercado'): IngredienteDaSemente =>
  ({ chave, nome, secao, loja, lactose });

export const INGREDIENTES_DA_PESQUISA: IngredienteDaSemente[] = [
  i('costelinha-porco', 'Costelinha de porco', 'acougue'),
  i('costela-bovina', 'Costela bovina', 'acougue'),
  i('linguica-toscana', 'Linguiça toscana', 'acougue'),
  i('calabresa', 'Linguiça calabresa', 'acougue'),
  i('bacon', 'Bacon', 'acougue'),
  i('brocolis', 'Brócolis', 'hortifruti'),
  i('batata-doce', 'Batata-doce', 'hortifruti'),
  i('couve', 'Couve', 'hortifruti'),
  i('abobora-pescoco', 'Abóbora de pescoço', 'hortifruti'),
  i('banana-terra', 'Banana-da-terra', 'hortifruti'),
  i('coentro', 'Coentro', 'hortifruti'),
  i('hortela', 'Hortelã', 'hortifruti'),
  i('laranja', 'Laranja', 'hortifruti'),
  i('queijo-ralado', 'Queijo ralado', 'laticinios', 'contem'),
  i('margarina', 'Margarina', 'laticinios', 'troca'),
  i('grao-de-bico', 'Grão-de-bico', 'mercearia'),
  i('feijao-fradinho', 'Feijão-fradinho', 'mercearia'),
  i('farinha-mandioca', 'Farinha de mandioca', 'mercearia'),
  i('triguilho', 'Trigo para quibe', 'mercearia'),
  i('polvilho', 'Polvilho doce', 'mercearia'),
  i('milho', 'Milho-verde em lata', 'mercearia'),
  i('caldo-tablete', 'Caldo em tablete', 'mercearia'),
  i('vinho-tinto', 'Vinho tinto seco', 'mercearia'),
  i('vinagre', 'Vinagre', 'mercearia'),
  i('pimenta-reino', 'Pimenta-do-reino', 'mercearia'),
  i('paprica', 'Páprica', 'mercearia'),
  i('cominho', 'Cominho', 'mercearia'),
  i('louro', 'Louro', 'mercearia'),
  i('noz-moscada', 'Noz-moscada', 'mercearia'),
  i('gergelim', 'Gergelim', 'mercearia'),
  i('baunilha', 'Essência de baunilha', 'mercearia'),
  i('bicarbonato', 'Bicarbonato de sódio', 'mercearia'),
];

type Item = [chave: string, quantidade: number, unidade: string];
type PassoDaPesquisa = [texto: string, equipamento: Equipamento, minutos: number, paralelo?: boolean];

interface ReceitaDaPesquisa extends Omit<ReceitaDaSemente, 'itens'> {
  fonte: string;
  /** Porções (uma pessoa, uma refeição) que a receita da fonte rende. */
  porcoes: number;
  papel?: Papel;
  /** Quantidades da receita inteira, já em g/ml/un/dente. */
  total: Item[];
  passos: PassoDaPesquisa[];
}

const almoco = { refeicao: 'almoco', finalizacao: 'Micro-ondas' } as const;

const PESQUISA: ReceitaDaPesquisa[] = [
  // Proteínas
  {
    chave: 'escondidinho-mandioca', nome: 'Escondidinho de mandioca com carne moída', tipo: 'prato', ...almoco, finalizacao: 'Forno ou airfryer',
    lactose: 'contem', congela: 'sim', congelaNota: 'Montado, em porções. Leite, creme e requeijão podem ser zero lactose; o queijo ralado é comum', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/receita/131644-escondidinho-de-mandioca-com-carne-moida.html', porcoes: 6,
    total: [['mandioca', 1000, 'g'], ['carne-moida', 500, 'g'], ['creme-leite', 200, 'g'], ['leite', 240, 'ml'], ['manteiga', 15, 'g'], ['milho', 170, 'g'], ['requeijao', 100, 'g'], ['queijo-ralado', 50, 'g'], ['sal', 6, 'g']],
    passos: [
      ['Cozinhar a mandioca na pressão até ficar bem macia e amassar ainda quente', 'pressao', 20, true],
      ['Levar o purê ao fogo com manteiga, leite e sal; juntar o creme de leite no fim', 'fogao', 8],
      ['Refogar a carne moída com um pouco de caldo e misturar o milho', 'fogao', 15],
      ['Montar: purê, carne com requeijão e queijo, purê por cima', 'nenhum', 5],
      ['Gratinar no forno até o queijo derreter', 'forno', 20, true],
    ],
  },
  {
    chave: 'costelinha-batata', nome: 'Costelinha de porco com batata na pressão', tipo: 'prato', ...almoco,
    lactose: 'sem', congela: 'parcial', congelaNota: 'A carne congela bem; a batata fica farinhenta', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/receita/62221-costelinha-de-porco-com-batata.html', porcoes: 5,
    total: [['costelinha-porco', 1000, 'g'], ['limao', 1, 'un'], ['oleo', 30, 'ml'], ['caldo-tablete', 3, 'un'], ['extrato-tomate', 15, 'g'], ['batata', 500, 'g'], ['cheiro-verde', 10, 'g']],
    passos: [
      ['Esfregar limão na costelinha', 'nenhum', 5],
      ['Dourar a costelinha no óleo na própria panela de pressão', 'pressao', 10],
      ['Juntar o caldo dissolvido em água fervente e cozinhar na pressão', 'pressao', 30, true],
      ['Sem pressão, juntar extrato, um pouco de água e as batatas e cozinhar até amaciar', 'fogao', 15],
      ['Finalizar com salsa, esfriar e porcionar', 'nenhum', 10],
    ],
  },
  {
    chave: 'lombo-acebolado', nome: 'Lombo acebolado na pressão', tipo: 'prato', ...almoco,
    lactose: 'sem', congela: 'sim', congelaNota: 'Fatiado e coberto com o caldo', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/receita/95184-lombo-acebolado.html', porcoes: 8,
    total: [['lombo-suino', 1500, 'g'], ['cebola', 600, 'g'], ['shoyu', 60, 'ml'], ['alho', 4, 'dente'], ['caldo-tablete', 3, 'un'], ['sal', 8, 'g'], ['oleo', 30, 'ml']],
    passos: [
      ['Refogar o alho no óleo e dourar o lombo dos dois lados', 'pressao', 7],
      ['Juntar caldo dissolvido, shoyu, sal e água e cozinhar na pressão', 'pressao', 40, true],
      ['Forrar uma forma com a cebola em rodelas temperada', 'nenhum', 5],
      ['Pôr o lombo sobre a cebola, cobrir com papel-alumínio e assar', 'forno', 20, true],
      ['Fatiar e porcionar com a cebola e o caldo', 'nenhum', 10],
    ],
  },
  {
    chave: 'vaca-atolada', nome: 'Vaca atolada (carne com mandioca)', tipo: 'prato', ...almoco,
    lactose: 'sem', congela: 'sim', congelaNota: 'Em porções com o caldo; não recongelar', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/receita/174821-vaca-atolada.html', porcoes: 6,
    total: [['costela-bovina', 1000, 'g'], ['carne-panela', 500, 'g'], ['mandioca', 1500, 'g'], ['cebola', 200, 'g'], ['alho', 4, 'dente'], ['pimentao', 100, 'g'], ['cheiro-verde', 20, 'g'], ['sal', 10, 'g'], ['oleo', 30, 'ml']],
    passos: [
      ['Cozinhar a mandioca em água até ficar macia e reservar', 'fogao', 25],
      ['Dourar as carnes temperadas aos poucos e murchar metade da cebola e do alho', 'pressao', 15],
      ['Voltar a carne, cobrir com água e cozinhar na pressão', 'pressao', 20, true],
      ['Juntar pimentão, ervas, o resto da cebola e do alho e um pouco de mandioca amassada para engrossar', 'fogao', 10],
      ['Juntar o resto da mandioca em pedaços, apurar, esfriar e porcionar', 'fogao', 10],
    ],
  },
  {
    chave: 'frango-ensopado-batata', nome: 'Frango ensopado com batatas', tipo: 'prato', ...almoco,
    lactose: 'sem', congela: 'parcial', congelaNota: 'O frango com molho congela bem; a batata, melhor al dente ou sem', prazoMeses: 2,
    fonte: 'https://www.receiteria.com.br/receita/frango-ensopado-com-batatas/', porcoes: 5,
    total: [['coxa-frango', 800, 'g'], ['limao', 1, 'un'], ['sal', 6, 'g'], ['pimenta-reino', 1, 'g'], ['alho', 2, 'dente'], ['cebola', 150, 'g'], ['cheiro-verde', 10, 'g'], ['louro', 1, 'un'], ['oleo', 45, 'ml'], ['batata', 900, 'g'], ['tomate', 400, 'g']],
    passos: [
      ['Marinar o frango com limão, sal, pimenta, alho, cebola, cheiro-verde e louro na geladeira', 'nenhum', 60, true],
      ['Dourar o frango no óleo', 'fogao', 5],
      ['Juntar a batata em quartos e refogar', 'fogao', 3],
      ['Juntar tomate, a marinada e água até a metade e cozinhar tampado até a batata amaciar', 'fogao', 20],
      ['Esfriar e porcionar', 'nenhum', 10],
    ],
  },
  {
    chave: 'linguica-batata', nome: 'Linguiça toscana com batata na pressão', tipo: 'prato', ...almoco,
    lactose: 'sem', congela: 'parcial', congelaNota: 'A linguiça com cebola congela bem; a batata perde textura', prazoMeses: 2,
    fonte: 'https://www.receiteria.com.br/receita/linguica-toscana-na-panela-de-pressao-com-batata/', porcoes: 8,
    total: [['linguica-toscana', 700, 'g'], ['cebola', 400, 'g'], ['batata', 750, 'g'], ['sal', 5, 'g'], ['azeite', 30, 'ml'], ['cheiro-verde', 10, 'g']],
    passos: [
      ['Temperar as batatas com sal e azeite', 'nenhum', 5],
      ['Forrar a panela com azeite e cebola em rodelas e pôr a linguiça e as batatas por cima, sem água', 'nenhum', 3],
      ['Cozinhar na pressão em fogo baixo e esperar a pressão sair sozinha', 'pressao', 20, true],
      ['Cortar a linguiça em rodelas e refogar com um pouco de água para soltar o fundo; devolver as batatas', 'fogao', 5],
    ],
  },
  {
    chave: 'pernil-desfiado', nome: 'Pernil desfiado na pressão', tipo: 'prato', ...almoco,
    lactose: 'sem', congela: 'sim', congelaNota: 'Desfiado com o molho; serve também de recheio de lanche', prazoMeses: 2,
    fonte: 'https://www.receiteria.com.br/receita/pernil-desfiado-na-pressao/', porcoes: 4,
    total: [['pernil', 1000, 'g'], ['acucar-mascavo', 5, 'g'], ['paprica', 5, 'g'], ['cominho', 5, 'g'], ['pimenta-reino', 5, 'g'], ['sal', 5, 'g'], ['vinho-tinto', 360, 'ml'], ['tomate-pelado', 240, 'ml'], ['shoyu', 45, 'ml'], ['cebola', 225, 'g'], ['alho', 4, 'dente'], ['louro', 2, 'un'], ['oleo', 30, 'ml']],
    passos: [
      ['Esfregar os temperos secos no pernil em pedaços e deixar na geladeira', 'nenhum', 180, true],
      ['Dourar o pernil aos poucos; na mesma panela, refogar cebola e alho', 'pressao', 12],
      ['Juntar molho de tomate, shoyu, água, louro e vinho e ferver', 'fogao', 2],
      ['Voltar a carne e cozinhar na pressão', 'pressao', 30, true],
      ['Desfiar no próprio molho, esfriar e porcionar', 'nenhum', 15],
    ],
  },
  // Carboidratos
  {
    chave: 'arroz-brocolis', nome: 'Arroz com brócolis', tipo: 'base', papel: 'carboidrato', ...almoco,
    lactose: 'sem', congela: 'sim', congelaNota: 'Em porções, como o arroz branco',
    fonte: 'https://www.receiteria.com.br/receita/arroz-com-brocolis-facil/', porcoes: 6,
    total: [['brocolis', 410, 'g'], ['oleo', 30, 'ml'], ['alho', 2, 'dente'], ['cebola', 75, 'g'], ['arroz', 360, 'g'], ['sal', 5, 'g']],
    passos: [
      ['Picar os floretes miúdo; bater os talos com a água e coar', 'nenhum', 10],
      ['Refogar alho e cebola no óleo, juntar os floretes e o arroz', 'fogao', 4],
      ['Juntar o caldo verde e o sal e cozinhar até quase secar', 'fogao', 10],
      ['Tampar em fogo baixo até o arroz ficar macio; esfriar e porcionar', 'fogao', 10],
    ],
  },
  {
    chave: 'pure-mandioca', nome: 'Purê de mandioca', tipo: 'base', papel: 'carboidrato', ...almoco,
    lactose: 'troca', congela: 'sim', congelaNota: 'Serve também de cobertura de escondidinho',
    fonte: 'https://www.receiteria.com.br/receita/pure-de-mandioca-simples/', porcoes: 8,
    total: [['mandioca', 800, 'g'], ['leite', 240, 'ml'], ['manteiga', 15, 'g'], ['sal', 8, 'g']],
    passos: [
      ['Cozinhar a mandioca em água com sal até ficar macia', 'fogao', 25],
      ['Tirar os fiapos e amassar', 'nenhum', 5],
      ['Levar ao fogo com leite, manteiga e sal, mexendo até ferver; esfriar e porcionar', 'fogao', 5],
    ],
  },
  {
    chave: 'batata-doce-airfryer', nome: 'Batata-doce na airfryer', tipo: 'base', papel: 'carboidrato', refeicao: 'almoco', finalizacao: 'Airfryer',
    lactose: 'sem', congela: 'parcial', congelaNota: 'Melhor assada no dia: congelada perde a crocância',
    fonte: 'https://www.tudogostoso.com.br/receita/320059-batata-doce-na-airfryer.html', porcoes: 2,
    total: [['batata-doce', 300, 'g'], ['alho', 1, 'dente'], ['paprica', 2, 'g'], ['pimenta-reino', 1, 'g'], ['sal', 2, 'g'], ['azeite', 10, 'ml']],
    passos: [
      ['Cortar a batata-doce em cubos com casca', 'nenhum', 5],
      ['Temperar com os temperos, o alho e azeite', 'nenhum', 2],
      ['Assar na airfryer a 180 °C, sacudindo na metade', 'airfryer', 15, true],
    ],
  },
  // Leguminosas
  {
    chave: 'grao-de-bico-acebolado', nome: 'Grão-de-bico acebolado', tipo: 'base', papel: 'leguminosa', ...almoco,
    lactose: 'sem', congela: 'sim', congelaNota: 'Em porções', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/noticias/grao-de-bico-acebolado-receita-facil-saudavel-e-vegana-ideal-para-um-jantar-rapido-a15699.htm', porcoes: 4,
    total: [['grao-de-bico', 200, 'g'], ['cebola', 400, 'g'], ['azeite', 20, 'ml'], ['noz-moscada', 2, 'g'], ['paprica', 5, 'g'], ['sal', 4, 'g']],
    passos: [
      ['Deixar o grão de molho na véspera e cozinhar na pressão', 'pressao', 25, true],
      ['Refogar a cebola fatiada no azeite até ficar translúcida', 'fogao', 8],
      ['Juntar noz-moscada e páprica', 'fogao', 2],
      ['Juntar o grão-de-bico e cozinhar mexendo às vezes; esfriar e porcionar', 'fogao', 12],
    ],
  },
  {
    chave: 'feijao-tropeiro', nome: 'Feijão tropeiro à mineira', tipo: 'base', papel: 'leguminosa', ...almoco,
    lactose: 'sem', congela: 'parcial', congelaNota: 'Ovo e banana frita, só na hora. Com bacon e calabresa, o guia dá até 2 semanas',
    fonte: 'https://www.tudogostoso.com.br/receita/49849-feijao-tropeiro-a-mineira.html', porcoes: 6,
    total: [['feijao', 300, 'g'], ['farinha-mandioca', 150, 'g'], ['bacon', 150, 'g'], ['cebola', 75, 'g'], ['calabresa', 70, 'g'], ['caldo-tablete', 1, 'un'], ['alho', 2, 'dente'], ['ovo', 2, 'un'], ['couve', 60, 'g'], ['banana-terra', 2, 'un'], ['oleo', 60, 'ml'], ['sal', 4, 'g'], ['cheiro-verde', 10, 'g']],
    passos: [
      ['Cozinhar o feijão firme na pressão e escorrer bem', 'pressao', 30, true],
      ['Fritar bacon, calabresa, cebola, alho e os ovos', 'fogao', 10],
      ['Juntar o caldo, o sal e a couve até murchar', 'fogao', 3],
      ['Em fogo baixo, juntar a farinha mexendo sempre e por fim o feijão', 'fogao', 5],
      ['No dia: fritar a banana-da-terra e servir por cima', 'fogao', 8],
    ],
  },
  // Legumes
  {
    chave: 'quibebe', nome: 'Quibebe (abóbora refogada amassada)', tipo: 'base', papel: 'legume', ...almoco,
    lactose: 'sem', congela: 'sim', congelaNota: 'Em porções, como purê', prazoMeses: 8,
    fonte: 'https://www.receiteria.com.br/receita/quibebe/', porcoes: 5,
    total: [['abobora-pescoco', 1000, 'g'], ['alho', 2, 'dente'], ['cebola', 75, 'g'], ['azeite', 30, 'ml'], ['sal', 5, 'g'], ['cheiro-verde', 10, 'g']],
    passos: [
      ['Descascar e cortar a abóbora em pedaços; picar cebola e alho', 'nenhum', 10],
      ['Refogar a cebola e o alho no azeite', 'fogao', 4],
      ['Juntar a abóbora e o sal e cozinhar sem água, mexendo às vezes', 'fogao', 10],
      ['Tampar até desmanchar e amassar; esfriar e porcionar', 'fogao', 6],
    ],
  },
  {
    chave: 'couve-refogada', nome: 'Couve refogada', tipo: 'base', papel: 'legume', refeicao: 'almoco', finalizacao: 'Frigideira, na hora',
    lactose: 'sem', congela: 'parcial', congelaNota: 'Congelar a couve fatiada crua e refogar no dia',
    fonte: 'https://www.receiteria.com.br/receita/couve-refogada/', porcoes: 4,
    total: [['couve', 200, 'g'], ['azeite', 30, 'ml'], ['alho', 1, 'dente'], ['sal', 2, 'g']],
    passos: [
      ['Lavar, tirar os talos e fatiar a couve bem fino', 'nenhum', 8],
      ['No dia: dourar o alho no azeite', 'fogao', 1],
      ['Juntar a couve e o sal e mexer só até murchar', 'fogao', 2],
    ],
  },
  {
    chave: 'brocolis-alho', nome: 'Brócolis ao alho e óleo', tipo: 'base', papel: 'legume', refeicao: 'almoco', finalizacao: 'Frigideira',
    lactose: 'sem', congela: 'parcial', congelaNota: 'Congelar os floretes branqueados e saltear no dia', prazoMeses: 8,
    fonte: 'https://www.receiteria.com.br/receita/brocolis-ao-alho-e-oleo/', porcoes: 6,
    total: [['brocolis', 500, 'g'], ['alho', 3, 'dente'], ['azeite', 75, 'ml'], ['sal', 3, 'g']],
    passos: [
      ['Separar o brócolis em floretes', 'nenhum', 5],
      ['Branquear até ficar al dente e passar na água gelada', 'fogao', 5],
      ['Dourar o alho fatiado no azeite e reservar', 'fogao', 3],
      ['Saltear os floretes, salgar e pôr o alho por cima', 'fogao', 2],
    ],
  },
  {
    chave: 'legumes-shoyu', nome: 'Legumes salteados no shoyu (vagem, cenoura e abobrinha)', tipo: 'base', papel: 'legume', refeicao: 'almoco', finalizacao: 'Frigideira',
    lactose: 'sem', congela: 'parcial', congelaNota: 'A abobrinha solta água: melhor feito no dia ou geladeira',
    fonte: 'https://www.receiteria.com.br/receita/legumes-salteados-no-shoyu/', porcoes: 6,
    total: [['vagem', 250, 'g'], ['cenoura', 150, 'g'], ['abobrinha', 200, 'g'], ['alho', 2, 'dente'], ['shoyu', 45, 'ml'], ['gergelim', 6, 'g']],
    passos: [
      ['Cortar vagem, cenoura e abobrinha em tiras e picar o alho', 'nenhum', 10],
      ['Cozinhar a vagem com um pouco de água', 'fogao', 2],
      ['Escorrer, juntar cenoura, abobrinha e alho e saltear', 'fogao', 5],
      ['Juntar o shoyu, saltear até ficar firme e finalizar com gergelim', 'fogao', 3],
    ],
  },
  // Saladas
  {
    chave: 'vinagrete-fradinho', nome: 'Vinagrete de feijão-fradinho', tipo: 'salada', refeicao: 'almoco', finalizacao: 'Fria',
    lactose: 'sem', congela: 'nao', congelaNota: 'Geladeira; pode ser feito na véspera',
    fonte: 'https://www.receiteria.com.br/receita/vinagrete-de-feijao-fradinho/', porcoes: 4,
    total: [['feijao-fradinho', 180, 'g'], ['cebola', 150, 'g'], ['pimentao', 75, 'g'], ['tomate', 200, 'g'], ['azeite', 60, 'ml'], ['limao', 1, 'un'], ['vinagre', 30, 'ml'], ['coentro', 15, 'g'], ['sal', 4, 'g']],
    passos: [
      ['Cozinhar o fradinho na pressão', 'pressao', 10, true],
      ['Picar cebola, pimentão e tomate em cubinhos e misturar o coentro', 'nenhum', 10],
      ['Escorrer o feijão e passar em água fria', 'nenhum', 5],
      ['Misturar e temperar com azeite, vinagre, limão e sal; guardar na geladeira', 'nenhum', 3],
    ],
  },
  {
    chave: 'salada-batata', nome: 'Salada de batata sem maionese', tipo: 'salada', refeicao: 'almoco', finalizacao: 'Fria',
    lactose: 'sem', congela: 'nao', congelaNota: 'Geladeira por até 3 dias',
    fonte: 'https://www.tudogostoso.com.br/noticias/elimine-a-maionese-da-sua-salada-de-batata-esse-ingrediente-a-torna-mais-cremosa-e-saborosa-a21393.htm', porcoes: 5,
    total: [['batata', 900, 'g'], ['alho', 2, 'dente'], ['limao', 1, 'un'], ['azeite', 45, 'ml'], ['mostarda', 30, 'g'], ['sal', 15, 'g'], ['pimenta-reino', 3, 'g'], ['bacon', 50, 'g'], ['cheiro-verde', 10, 'g']],
    passos: [
      ['Cozinhar a batata em cubos em água com sal, guardando um pouco da água', 'fogao', 15],
      ['Fritar o bacon picado até ficar crocante', 'fogao', 5],
      ['Bater azeite, limão, alho, pimenta, mostarda e cheiro-verde com a água guardada', 'nenhum', 5],
      ['Misturar o molho na batata e finalizar com bacon; guardar na geladeira', 'nenhum', 10],
    ],
  },
  // Lanches
  {
    chave: 'quibe-assado', nome: 'Quibe assado', tipo: 'lanche', refeicao: 'janta', finalizacao: 'Airfryer ou forno',
    lactose: 'sem', congela: 'sim', congelaNota: 'Assado e cortado em pedaços (2 pedaços por porção)', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/receita/62297-quibe-assado-o-melhor.html', porcoes: 5,
    total: [['carne-moida', 500, 'g'], ['triguilho', 500, 'g'], ['caldo-tablete', 5, 'un'], ['hortela', 50, 'g'], ['cheiro-verde', 50, 'g'], ['cebola', 75, 'g'], ['sal', 5, 'g'], ['azeite', 30, 'ml']],
    passos: [
      ['Ferver água com o caldo, despejar sobre o trigo e esfriar', 'fogao', 30, true],
      ['Sovar com a carne moída, a cebola, as ervas e o sal', 'nenhum', 10],
      ['Forrar a travessa, rechear com carne moída refogada fria e cobrir com mais massa', 'nenhum', 15],
      ['Regar com azeite e assar coberto, depois descoberto', 'forno', 35, true],
      ['Esfriar, cortar e congelar', 'nenhum', 15],
    ],
  },
  {
    chave: 'esfiha-frango', nome: 'Esfiha fechada de frango', tipo: 'lanche', refeicao: 'janta', finalizacao: 'Airfryer',
    lactose: 'troca', congela: 'sim', congelaNota: 'Assada (3 esfihas por porção)', prazoMeses: 2,
    fonte: 'https://www.receiteria.com.br/receita/esfiha-de-frango/', porcoes: 6,
    total: [['farinha-trigo', 500, 'g'], ['leite', 300, 'ml'], ['oleo', 100, 'ml'], ['acucar', 30, 'g'], ['sal', 5, 'g'], ['fermento-biologico', 10, 'g'], ['peito-frango', 300, 'g'], ['ovo', 1, 'un']],
    passos: [
      ['Misturar leite morno, fermento, açúcar e óleo; juntar farinha e sal e sovar', 'nenhum', 15],
      ['Deixar a massa crescer até dobrar', 'nenhum', 60, true],
      ['Fazer bolinhas, rechear com frango desfiado temperado e fechar', 'nenhum', 20],
      ['Pincelar gema e assar a 180 °C', 'forno', 55, true],
    ],
  },
  {
    chave: 'pao-batata-frango', nome: 'Pão de batata recheado com frango', tipo: 'lanche', refeicao: 'janta', finalizacao: 'Airfryer ou forno',
    lactose: 'troca', congela: 'sim', congelaNota: 'Assado (3 pães por porção)', prazoMeses: 2,
    fonte: 'https://www.tudogostoso.com.br/receita/35125-pao-de-batata-com-recheio-de-frango.html', porcoes: 10,
    total: [['farinha-trigo', 1000, 'g'], ['batata', 500, 'g'], ['fermento-biologico', 45, 'g'], ['sal', 10, 'g'], ['ovo', 4, 'un'], ['margarina', 200, 'g'], ['leite', 240, 'ml'], ['peito-frango', 1000, 'g'], ['tomate', 300, 'g'], ['cebola', 150, 'g'], ['cheiro-verde', 20, 'g']],
    passos: [
      ['Refogar o frango desfiado com cebola, tomate e cheiro-verde e esfriar', 'fogao', 15],
      ['Misturar batata espremida, fermento, leite, ovos, margarina, sal e farinha', 'nenhum', 20],
      ['Deixar a massa crescer', 'nenhum', 40, true],
      ['Abrir porções, rechear, enrolar e pincelar gema', 'nenhum', 25],
      ['Assar em forno médio até dourar', 'forno', 30, true],
    ],
  },
  {
    chave: 'pao-de-queijo', nome: 'Pão de queijo para congelar', tipo: 'lanche', refeicao: 'janta', finalizacao: 'Forno ou airfryer, direto do congelador',
    lactose: 'contem', congela: 'sim', congelaNota: 'Cru, em bolinhas (5 por porção)',
    fonte: 'https://www.tudogostoso.com.br/receita/190115-pao-de-queijo-para-congelar.html', porcoes: 10,
    total: [['leite', 190, 'ml'], ['manteiga', 30, 'g'], ['oleo', 95, 'ml'], ['ovo', 3, 'un'], ['queijo-ralado', 100, 'g'], ['sal', 8, 'g'], ['polvilho', 520, 'g']],
    passos: [
      ['Ferver água, leite, manteiga e óleo', 'fogao', 5],
      ['Escaldar o polvilho com o líquido e misturar', 'nenhum', 5],
      ['Amornar, juntar os ovos e o queijo e sovar', 'nenhum', 15],
      ['Enrolar as bolinhas e congelar separadas na bandeja', 'nenhum', 20],
    ],
  },
  // Doces
  {
    chave: 'bolo-laranja', nome: 'Bolo de laranja de liquidificador', tipo: 'doce', refeicao: 'sobremesa', finalizacao: 'Temperatura ambiente',
    lactose: 'sem', congela: 'sim', congelaNota: 'Em fatias',
    fonte: 'https://www.tudogostoso.com.br/receita/96836-bolo-de-laranja-de-liquidificador.html', porcoes: 10,
    total: [['laranja', 2, 'un'], ['oleo', 240, 'ml'], ['acucar', 390, 'g'], ['farinha-trigo', 240, 'g'], ['ovo', 4, 'un'], ['fermento', 15, 'g']],
    passos: [
      ['Bater a laranja com casca, as gemas e o óleo', 'nenhum', 3],
      ['Misturar farinha, açúcar e fermento, juntar o batido e as claras em neve', 'nenhum', 10],
      ['Assar em forno médio até o palito sair limpo', 'forno', 40, true],
      ['Ferver o suco de laranja com açúcar e regar o bolo morno', 'fogao', 5],
      ['Esfriar, cortar e congelar em fatias', 'nenhum', 15],
    ],
  },
  {
    chave: 'brownie', nome: 'Brownie de chocolate', tipo: 'doce', refeicao: 'sobremesa', finalizacao: 'Temperatura ambiente',
    lactose: 'troca', congela: 'sim', congelaNota: 'Em pedaços. Manteiga e chocolate sem lactose (conferir o rótulo)',
    fonte: 'https://www.receiteria.com.br/receita/brownie-de-chocolate/', porcoes: 12,
    total: [['farinha-trigo', 80, 'g'], ['acucar-mascavo', 80, 'g'], ['acucar', 50, 'g'], ['ovo', 4, 'un'], ['manteiga', 100, 'g'], ['cacau', 40, 'g'], ['chocolate', 350, 'g'], ['baunilha', 5, 'ml'], ['bicarbonato', 5, 'g']],
    passos: [
      ['Bater os açúcares com os ovos', 'nenhum', 5],
      ['Derreter chocolate e manteiga e juntar com a baunilha', 'nenhum', 5],
      ['Incorporar farinha, cacau e bicarbonato e metade das gotas', 'nenhum', 5],
      ['Espalhar na forma, cobrir com o resto das gotas e assar a 180 °C', 'forno', 25, true],
      ['Esfriar antes de cortar e congelar em pedaços', 'nenhum', 60, true],
    ],
  },
];

/** Por porção: g e ml com uma casa, unidades com duas; nunca zero. */
const arredonda = (q: number, u: string) => (u === 'un' || u === 'dente' ? Math.round(q * 100) / 100 : Math.round(q * 10) / 10) || 0.1;

export const RECEITAS_DA_PESQUISA: (ReceitaDaSemente & { fonte: string })[] = PESQUISA.map(({ porcoes: _p, papel: _pa, total, passos: _ps, ...r }) =>
  ({ ...r, itens: total.map(([c]) => c) }));

export const PREPARO_DA_PESQUISA: Record<string, PreparoDaSemente> = Object.fromEntries(PESQUISA.map((r) => [r.chave, {
  ...(r.papel ? { papel: r.papel } : {}),
  itens: Object.fromEntries(r.total.map(([c, q, u]) => [c, [arredonda(q / r.porcoes, u), u]])),
  passos: r.passos,
}]));
