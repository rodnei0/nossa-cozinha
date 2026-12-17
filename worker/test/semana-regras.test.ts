import { describe, expect, it } from 'vitest';
import {
  dataNoFuso, proximaSegunda, segundaDe, sequenciaDeDomingos, textoDaSemana, textoDoDia,
} from '../../comum/datas.js';
import {
  celulasFaltando, errosNovos, formataQuantidade, repetidosDaSemanaAnterior, impedimentosDeAprovar, lactoseNaSemana, somarCompras, validarSemana,
  type EntradaDaSemana, type ReceitaDaRegra, type RefeicaoDaRegra,
} from '../../comum/regras.js';
import type { Lactose, Papel, Secao, TipoDeReceita } from '../../comum/tipos.js';

let proximoId = 1;
const ing = (nome: string, secao: Secao = 'mercearia', lactose: Lactose = 'sem', bloqueado = false) =>
  ({ ingredienteId: proximoId++, nome, secao, lactose, bloqueado, quantidade: 100, unidade: 'g' });

const ARROZ = ing('Arroz'); const FEIJAO = ing('Feijão'); const ALFACE = ing('Alface', 'hortifruti');
const FRANGO = ing('Peito de frango', 'acougue'); const CARNE = ing('Carne moída', 'acougue');
const CREME = ing('Creme de leite', 'laticinios', 'troca'); const QUEIJO = ing('Muçarela', 'laticinios', 'troca');
const ABOBRINHA = ing('Abobrinha', 'hortifruti'); const PAO = ing('Pão', 'padaria');

const rec = (id: number, nome: string, tipo: TipoDeReceita, itens: ReceitaDaRegra['itens'], extra: Partial<ReceitaDaRegra> = {}): ReceitaDaRegra => ({
  id, nome, tipo, refeicao: tipo === 'lanche' ? 'janta' : tipo === 'doce' ? 'sobremesa' : 'almoco',
  lactose: 'sem', papel: null, arquivada: false, itens, ...extra,
});
const base = (id: number, nome: string, papel: Papel, itens: ReceitaDaRegra['itens']) => rec(id, nome, 'base', itens, { papel });

const R = {
  arroz: base(1, 'Arroz', 'carboidrato', [ARROZ]),
  feijao: base(2, 'Feijão', 'leguminosa', [FEIJAO]),
  salada: rec(3, 'Salada', 'salada', [ALFACE]),
  strogonoff: rec(4, 'Strogonoff', 'prato', [FRANGO, CREME], { lactose: 'troca' }),
  hamburguer: rec(5, 'Hambúrguer', 'lanche', [CARNE, PAO]),
  pizza: rec(6, 'Pizza', 'lanche', [QUEIJO, PAO], { lactose: 'contem' }),
  carneMoida: base(7, 'Carne moída refogada', 'proteina', [CARNE]),
  abobrinha: base(8, 'Abobrinha refogada', 'legume', [ABOBRINHA]),
  bolo: rec(9, 'Bolo', 'doce', [ARROZ]),
  cookie: rec(10, 'Cookie', 'doce', [ARROZ]),
  frangoXadrez: rec(11, 'Frango xadrez', 'prato', [FRANGO]),
};
const TODAS = Object.values(R);
const ACOMP = [R.arroz.id, R.feijao.id, R.salada.id];

const almoco = (dia: 1 | 2 | 3 | 4 | 5, receitaId: number | null, acompanhamentos = ACOMP, pessoa: RefeicaoDaRegra['pessoa'] = 'ambos'): RefeicaoDaRegra =>
  ({ dia, momento: 'almoco', pessoa, receitaId, acompanhamentos });
const janta = (dia: 1 | 2 | 3 | 4 | 5, receitaId: number, pessoa: RefeicaoDaRegra['pessoa'] = 'ambos'): RefeicaoDaRegra =>
  ({ dia, momento: 'janta', pessoa, receitaId, acompanhamentos: [] });

const semana = (refeicoes: RefeicaoDaRegra[], extra: Partial<EntradaDaSemana> = {}): EntradaDaSemana =>
  ({ refeicoes, doceReceitaId: null, receitas: TODAS, limites: { rodnei: 1, erika: null }, ...extra });
const erros = (e: EntradaDaSemana) => validarSemana(e).filter((p) => p.gravidade === 'erro').map((p) => p.mensagem);

describe('almoço é comida', () => {
  it('prato com arroz, feijão e salada vale', () => {
    expect(erros(semana([almoco(1, R.strogonoff.id)]))).toEqual([]);
  });

  it('sem salada, sem arroz ou com duas proteínas não vale', () => {
    expect(erros(semana([almoco(1, R.strogonoff.id, [R.arroz.id, R.feijao.id])])).join()).toContain('falta a salada');
    expect(erros(semana([almoco(1, R.strogonoff.id, [R.feijao.id, R.salada.id])])).join()).toContain('falta o arroz');
    expect(erros(semana([almoco(1, R.strogonoff.id, [...ACOMP, R.carneMoida.id])])).join()).toContain('uma proteína só');
  });

  it('montado com bases precisa de proteína e legume', () => {
    expect(erros(semana([almoco(1, null, [...ACOMP, R.carneMoida.id, R.abobrinha.id])]))).toEqual([]);
    expect(erros(semana([almoco(1, null, [...ACOMP, R.carneMoida.id])])).join()).toContain('falta o legume');
    expect(erros(semana([almoco(1, null, [...ACOMP, R.abobrinha.id])])).join()).toContain('falta a proteína');
  });

  it('lanche não é almoço, e prato não é janta', () => {
    expect(erros(semana([almoco(1, R.hamburguer.id)])).join()).toContain('não é prato de almoço');
    expect(erros(semana([janta(1, R.strogonoff.id)])).join()).toContain('a janta é lanche');
  });
});

describe('outras regras da semana', () => {
  it('ingrediente bloqueado e receita arquivada viram erro', () => {
    const bloqueada = { ...R.hamburguer, itens: [{ ...CARNE }, { ...PAO, bloqueado: true }] };
    expect(erros(semana([janta(1, R.hamburguer.id)], { receitas: [...TODAS.filter((r) => r !== R.hamburguer), bloqueada] })).join()).toContain('bloqueado');
    const arquivada = { ...R.hamburguer, arquivada: true };
    expect(erros(semana([janta(1, R.hamburguer.id)], { receitas: [...TODAS.filter((r) => r !== R.hamburguer), arquivada] })).join()).toContain('arquivada');
  });

  it('lactose: no limite é aviso, passar é erro; a Erika não tem limite', () => {
    const umaPizza = semana([janta(5, R.pizza.id)]);
    expect(lactoseNaSemana(umaPizza)).toEqual({ rodnei: 1, erika: 1 });
    expect(validarSemana(umaPizza).map((p) => p.gravidade)).toEqual(['aviso']);
    expect(erros(semana([janta(5, R.pizza.id), janta(4, R.pizza.id)])).join()).toContain('Rodnei passou do limite');
    expect(erros(semana([janta(5, R.pizza.id), janta(4, R.pizza.id, 'erika'), janta(4, R.hamburguer.id, 'rodnei')]))).toEqual([]);
  });

  it('a etiqueta da refeição é a mais pesada (prato ou acompanhamento)', () => {
    const saladaComQueijo = rec(20, 'Salada com queijo', 'salada', [ALFACE, QUEIJO], { lactose: 'contem' });
    const e = semana([almoco(1, R.strogonoff.id, [R.arroz.id, R.feijao.id, 20]), janta(5, R.pizza.id)], { receitas: [...TODAS, saladaComQueijo] });
    expect(lactoseNaSemana(e).rodnei).toBe(2);
  });

  it('a mesma proteína no máximo 3 vezes', () => {
    const tres = [janta(1, R.hamburguer.id), janta(2, R.hamburguer.id), janta(3, R.hamburguer.id)];
    expect(erros(semana(tres))).toEqual([]);
    expect(erros(semana([...tres, almoco(4, null, [...ACOMP, R.carneMoida.id, R.abobrinha.id])])).join()).toContain('Carne moída aparece em 4');
    // Uma célula dividida conta as duas refeições.
    expect(erros(semana([...tres.slice(0, 2), janta(3, R.hamburguer.id, 'rodnei'), janta(3, R.hamburguer.id, 'erika')])).join()).toContain('Carne moída aparece em 4');
  });

  it('até 1 doce, e o doce precisa ser doce', () => {
    expect(erros(semana([], { doceReceitaId: R.bolo.id }))).toEqual([]);
    expect(erros(semana([], { doceReceitaId: R.strogonoff.id })).join()).toContain('não é doce');
    expect(erros(semana([almoco(1, R.cookie.id)], { doceReceitaId: R.bolo.id })).join()).toContain('No máximo 1 doce');
  });

  it('célula com "os dois" e uma pessoa ao mesmo tempo é erro', () => {
    expect(erros(semana([janta(1, R.hamburguer.id), janta(1, R.hamburguer.id, 'rodnei')])).join()).toContain('ao mesmo tempo');
  });

  it('erros que já existiam não contam como novos', () => {
    const antes = validarSemana(semana([janta(5, R.pizza.id), janta(4, R.pizza.id)]));
    const depois = validarSemana(semana([janta(5, R.pizza.id), janta(4, R.pizza.id), janta(1, R.hamburguer.id)]));
    expect(errosNovos(antes, depois)).toEqual([]);
    expect(errosNovos([], depois).length).toBe(1);
  });

  it('para aprovar, as 10 células precisam ter refeição para os dois', () => {
    expect(celulasFaltando([])).toHaveLength(10);
    const quase = [1, 2, 3, 4, 5].flatMap((d) => [almoco(d as 1, R.strogonoff.id), janta(d as 1, R.pizza.id, 'erika')]);
    expect(celulasFaltando(quase)).toHaveLength(5);
    expect(impedimentosDeAprovar(semana(quase))[0]).toContain('Falta escolher 5 refeições');
  });
});

describe('repetição entre semanas', () => {
  it('prato ou lanche da semana passada vira aviso, menos se fixado; bases podem repetir', () => {
    const anterior = [janta(1, R.hamburguer.id), almoco(2, R.strogonoff.id)];
    const agora = [{ ...janta(3, R.hamburguer.id) }, { ...almoco(1, R.strogonoff.id), fixada: true }];
    const p = repetidosDaSemanaAnterior(agora, anterior, TODAS);
    expect(p.map((x) => x.mensagem)).toEqual(['"Hambúrguer" já estava na semana passada. Troque ou fixe o prato.']);
    expect(p[0]!.gravidade).toBe('aviso');
  });
});

describe('lista de compras', () => {
  const ingredientes = [
    { id: FRANGO.ingredienteId, nome: 'Peito de frango', secao: 'acougue' as const, loja: 'supermercado' as const, lactose: 'sem' as const },
    { id: CREME.ingredienteId, nome: 'Creme de leite', secao: 'laticinios' as const, loja: 'supermercado' as const, lactose: 'troca' as const },
    { id: QUEIJO.ingredienteId, nome: 'Muçarela', secao: 'laticinios' as const, loja: 'supermercado' as const, lactose: 'troca' as const },
    { id: PAO.ingredienteId, nome: 'Pão', secao: 'padaria' as const, loja: 'supermercado' as const, lactose: 'sem' as const },
    { id: ARROZ.ingredienteId, nome: 'Arroz', secao: 'mercearia' as const, loja: 'atacarejo' as const, lactose: 'sem' as const },
  ];

  it('soma por ingrediente, uma porção por pessoa; "troca" pede zero lactose, menos em receita "contém"', () => {
    const e = semana([almoco(1, R.strogonoff.id, []), almoco(2, R.frangoXadrez.id, [], 'rodnei'), janta(5, R.pizza.id)]);
    const linhas = somarCompras(e, ingredientes);
    const frango = linhas.find((l) => l.nome === 'Peito de frango')!;
    expect(frango.quantidade).toBe(300); // 100 g × 2 (strogonoff) + 100 g × 1 (xadrez só do Rodnei)
    expect(frango.receitas).toEqual(['Strogonoff', 'Frango xadrez']);
    expect(linhas.find((l) => l.nome === 'Creme de leite')!.zeroLactose).toBe(true);
    expect(linhas.find((l) => l.nome === 'Muçarela')!.zeroLactose).toBe(false);
    expect(linhas.find((l) => l.nome === 'Pão')!.quantidade).toBe(200);
  });

  it('o doce conta 10 porções', () => {
    const linhas = somarCompras(semana([], { doceReceitaId: R.bolo.id }), ingredientes);
    expect(linhas).toEqual([expect.objectContaining({ nome: 'Arroz', quantidade: 1000, loja: 'atacarejo', receitas: ['Bolo'] })]);
  });

  it('formata a quantidade para o mercado', () => {
    expect(formataQuantidade(1500, 'g', true)).toBe('1,5 kg');
    expect(formataQuantidade(543, 'g', true)).toBe('550 g');
    expect(formataQuantidade(2.3, 'un', true)).toBe('3 un.');
    expect(formataQuantidade(0.25, 'un')).toBe('0,25 un.');
    expect(formataQuantidade(5, 'dente', true)).toBe('5 dentes');
    expect(formataQuantidade(1200, 'ml', true)).toBe('1,2 L');
    expect(formataQuantidade(null, 'a gosto')).toBe('a gosto');
  });
});

describe('datas', () => {
  it('acha a segunda da semana e a próxima', () => {
    expect(segundaDe('2026-12-17')).toBe('2026-12-14');
    expect(segundaDe('2026-12-20')).toBe('2026-12-14'); // domingo fecha a semana
    expect(segundaDe('2026-12-21')).toBe('2026-12-21');
    expect(proximaSegunda('2026-12-17')).toBe('2026-12-21');
  });

  it('escreve como as telas', () => {
    expect(textoDaSemana('2026-12-21')).toBe('21 a 25 de dezembro');
    expect(textoDaSemana('2026-12-28')).toBe('28 de dezembro a 1 de janeiro');
    expect(textoDoDia('2026-12-17')).toBe('Quinta, 17 de dezembro');
  });

  it('usa o fuso da casa', () => {
    expect(dataNoFuso('America/Cuiaba', new Date('2026-12-18T02:00:00Z'))).toBe('2026-12-17');
  });

  it('conta domingos seguidos', () => {
    expect(sequenciaDeDomingos([], '2026-12-17')).toBe(0);
    expect(sequenciaDeDomingos(['2026-12-14', '2026-12-07', '2026-11-30'], '2026-12-17')).toBe(3);
    expect(sequenciaDeDomingos(['2026-12-14', '2026-11-30'], '2026-12-17')).toBe(1);
    // No domingo, depois de preparar a semana seguinte, ela já conta.
    expect(sequenciaDeDomingos(['2026-12-21', '2026-12-14'], '2026-12-20')).toBe(2);
    // Pulou a semana passada: zera.
    expect(sequenciaDeDomingos(['2026-12-07'], '2026-12-17')).toBe(0);
  });
});
