import { describe, expect, it } from 'vitest';
import {
  dataNoFuso, proximaSegunda, segundaDe, sequenciaDeDomingos, textoDaSemana, textoDoDia,
} from '../../comum/datas.js';
import {
  BLOCOS_POR_CATEGORIA, categoriaDaReceita, formataQuantidade, impedimentosDeAprovar, porcoesDosBlocos, porcoesSugeridas,
  somarCompras, sortearCom, sortearRefeicao, sortearSemana, sortearTroca, trocarItem, validarBlocos,
  type BlocoDaRegra, type NoEstoque, type ReceitaDaRegra,
} from '../../comum/regras.js';
import { CATEGORIAS, type Lactose, type Papel, type Secao, type TipoDeReceita } from '../../comum/tipos.js';

let proximoId = 1;
const ing = (nome: string, secao: Secao = 'mercearia', lactose: Lactose = 'sem', bloqueado = false) =>
  ({ ingredienteId: proximoId++, nome, secao, lactose, bloqueado, quantidade: 100, unidade: 'g' });

const ARROZ = ing('Arroz'); const FEIJAO = ing('Feijão'); const ALFACE = ing('Alface', 'hortifruti');
const FRANGO = ing('Peito de frango', 'acougue'); const CARNE = ing('Carne moída', 'acougue');
const CREME = ing('Creme de leite', 'laticinios', 'troca'); const QUEIJO = ing('Muçarela', 'laticinios', 'contem');
const ABOBRINHA = ing('Abobrinha', 'hortifruti'); const PAO = ing('Pão', 'padaria');
const FIGADO = ing('Fígado', 'acougue', 'sem', true);

const rec = (id: number, nome: string, tipo: TipoDeReceita, itens: ReceitaDaRegra['itens'], extra: Partial<ReceitaDaRegra> = {}): ReceitaDaRegra => ({
  id, nome, tipo, refeicao: tipo === 'lanche' ? 'janta' : tipo === 'doce' ? 'sobremesa' : 'almoco',
  lactose: 'sem', papel: null, arquivada: false, favorita: false, nova: false, itens, ...extra,
});
const base = (id: number, nome: string, papel: Papel | null, itens: ReceitaDaRegra['itens']) => rec(id, nome, 'base', itens, { papel });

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
  frangoXadrez: rec(11, 'Frango xadrez', 'prato', [FRANGO]),
  wrap: rec(12, 'Wrap', 'lanche', [CARNE, PAO]),
  molho: base(13, 'Molho de tomate', null, [ABOBRINHA]),
  figado: rec(14, 'Fígado acebolado', 'prato', [FIGADO]),
  nova: rec(15, 'Costelinha', 'prato', [CARNE], { nova: true }),
  velha: rec(16, 'Panqueca', 'lanche', [CARNE], { arquivada: true }),
  mandioca: base(17, 'Mandioca', 'carboidrato', [ARROZ]),
};
const TODAS = Object.values(R);
const LIMITES = { rodnei: 1, erika: null };

/** Sequência fixa de "aleatórios", em ciclo. */
const sequencia = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]!; };
const bloco = (receitaId: number, porcoes = 10, fixado = false): BlocoDaRegra => ({ receitaId, porcoes, fixado });
const categoriaDe = (id: number) => categoriaDaReceita(TODAS.find((r) => r.id === id)!);

describe('categorias', () => {
  it('prato é proteína, base vai pelo papel, base sem papel fica fora', () => {
    expect(categoriaDaReceita(R.strogonoff)).toBe('proteina');
    expect(categoriaDaReceita(R.carneMoida)).toBe('proteina');
    expect(categoriaDaReceita(R.feijao)).toBe('leguminosa');
    expect(categoriaDaReceita(R.hamburguer)).toBe('lanche');
    expect(categoriaDaReceita(R.molho)).toBeNull();
  });

  it('porções sugeridas: as 10 refeições divididas entre os blocos; doce rende 10', () => {
    expect(porcoesSugeridas('proteina', 2)).toBe(5);
    expect(porcoesSugeridas('proteina', 3)).toBe(4);
    expect(porcoesSugeridas('carboidrato', 1)).toBe(10);
    expect(porcoesSugeridas('doce', 1)).toBe(10);
  });

  it('sorteio com peso', () => {
    expect(sortearCom([], () => 1, Math.random)).toBeNull();
    expect(sortearCom(['a', 'b'], (x) => (x === 'a' ? 1 : 3), () => 0.2)).toBe('a');
    expect(sortearCom(['a', 'b'], (x) => (x === 'a' ? 1 : 3), () => 0.3)).toBe('b');
  });
});

describe('gerar semana', () => {
  const entrada = (extra: Partial<Parameters<typeof sortearSemana>[0]> = {}) =>
    ({ receitas: TODAS, atuais: [], semanaPassada: [], estoque: new Map<number, number>(), ...extra });

  it('sorteia cada categoria até o número da roleta, sem bloqueado, arquivada, para experimentar nem sem categoria', () => {
    for (let n = 0; n < 20; n++) {
      const s = sortearSemana(entrada(), Math.random);
      const ids = s.map((b) => b.receitaId);
      expect(new Set(ids).size).toBe(ids.length);
      for (const proibida of [R.figado, R.nova, R.velha, R.molho]) expect(ids).not.toContain(proibida.id);
      for (const c of CATEGORIAS) {
        const n = s.filter((b) => categoriaDe(b.receitaId) === c).length;
        expect(n).toBeLessThanOrEqual(BLOCOS_POR_CATEGORIA[c].max);
      }
      // Pizza (contém lactose) só se não houver outra; aqui há hambúrguer e wrap.
      expect(ids).not.toContain(R.pizza.id);
      expect(s.filter((b) => categoriaDe(b.receitaId) === 'proteina').map((b) => b.porcoes)).toEqual([5, 5]);
    }
  });

  it('mantém o fixado e evita a semana passada e o que já tem no congelador', () => {
    const s = sortearSemana(entrada({
      atuais: [bloco(R.carneMoida.id, 7, true), bloco(R.frangoXadrez.id)],
      semanaPassada: [R.arroz.id],
      estoque: new Map([[R.strogonoff.id, 6]]),
    }), sequencia(0.1, 0.9, 0.5));
    expect(s).toContainEqual(bloco(R.carneMoida.id, 7, true));
    const proteinas = s.filter((b) => categoriaDe(b.receitaId) === 'proteina').map((b) => b.receitaId);
    // Strogonoff tem 6 no congelador: sai o frango xadrez, o único que sobra.
    expect(proteinas).toEqual([R.carneMoida.id, R.frangoXadrez.id]);
    expect(s.filter((b) => categoriaDe(b.receitaId) === 'carboidrato').map((b) => b.receitaId)).toEqual([R.mandioca.id]);
  });

  it('sem outra opção, repete a semana passada', () => {
    const s = sortearSemana(entrada({ receitas: [R.arroz, R.strogonoff], semanaPassada: [R.arroz.id] }), Math.random);
    expect(s.map((b) => b.receitaId)).toEqual([R.strogonoff.id, R.arroz.id]);
  });

  it('trocar um bloco: outra da mesma categoria, fora da semana', () => {
    const atuais = [bloco(R.hamburguer.id), bloco(R.arroz.id)];
    expect(sortearTroca(R.hamburguer.id, { receitas: TODAS, atuais, semanaPassada: [] }, Math.random)).toBe(R.wrap.id);
    expect(sortearTroca(R.hamburguer.id, { receitas: TODAS, atuais: [...atuais, bloco(R.wrap.id)], semanaPassada: [] }, Math.random)).toBe(R.pizza.id);
    expect(sortearTroca(R.salada.id, { receitas: TODAS, atuais: [bloco(R.salada.id)], semanaPassada: [] }, Math.random)).toBeNull();
  });
});

describe('regras dos blocos', () => {
  const completa = [bloco(R.strogonoff.id, 5), bloco(R.frangoXadrez.id, 5), bloco(R.arroz.id), bloco(R.salada.id), bloco(R.hamburguer.id)];

  it('semana completa não tem erro', () => {
    const p = validarBlocos(completa, TODAS, [], LIMITES);
    expect(p.filter((x) => x.gravidade === 'erro')).toEqual([]);
    expect(impedimentosDeAprovar(completa, p)).toEqual([]);
    expect(impedimentosDeAprovar([], [])).toEqual(['Gere ou monte a semana antes de aprovar.']);
  });

  it('falta e excesso por categoria', () => {
    const p = validarBlocos([...completa, bloco(R.carneMoida.id)].filter((b) => b.receitaId !== R.salada.id), TODAS, [], LIMITES);
    expect(p.filter((x) => x.gravidade === 'erro').map((x) => x.chave).sort()).toEqual(['max:proteina', 'min:salada']);
  });

  it('bloqueado, arquivada e sem categoria são erro; nova, repetida, lactose e poucas porções são aviso', () => {
    const p = validarBlocos([...completa, bloco(R.figado.id), bloco(R.velha.id), bloco(R.molho.id)], TODAS, [], LIMITES);
    expect(p.filter((x) => x.gravidade === 'erro').map((x) => x.chave)).toEqual(expect.arrayContaining([
      `bloqueado:${R.figado.id}`, `arquivada:${R.velha.id}`, `categoria:${R.molho.id}`,
    ]));
    const avisos = validarBlocos(
      [bloco(R.nova.id, 3), bloco(R.arroz.id), bloco(R.salada.id), bloco(R.pizza.id, 4)], TODAS, [R.arroz.id], LIMITES,
    ).filter((x) => x.gravidade === 'aviso').map((x) => x.chave);
    expect(avisos.sort()).toEqual([`lactose:${R.pizza.id}`, `nova:${R.nova.id}`, 'porcoes:lanche', 'porcoes:proteina', `repetido:${R.arroz.id}`].sort());
    // Fixado não avisa repetição; a Erika sozinha não tem limite.
    expect(validarBlocos([bloco(R.arroz.id, 10, true)], TODAS, [R.arroz.id], LIMITES).some((x) => x.chave.startsWith('repetido'))).toBe(false);
    expect(validarBlocos([bloco(R.pizza.id)], TODAS, [], { rodnei: null, erika: null }).some((x) => x.chave.startsWith('lactose'))).toBe(false);
  });
});

describe('roleta do dia a dia', () => {
  const lote = (receitaId: number, quantidade: number, extra: Partial<NoEstoque> = {}): NoEstoque => {
    const r = TODAS.find((x) => x.id === receitaId)!;
    return { receitaId, tipo: r.tipo, papel: r.papel, quantidade, venceEm: null, local: r.tipo === 'salada' ? 'geladeira' : 'congelador', ...extra };
  };
  const HOJE = '2026-12-21';
  const estoque = [
    lote(R.arroz.id, 6), lote(R.feijao.id, 4), lote(R.strogonoff.id, 1), lote(R.strogonoff.id, 1), lote(R.frangoXadrez.id, 4),
    lote(R.salada.id, 4), lote(R.hamburguer.id, 1), lote(R.wrap.id, 4),
  ];

  it('almoço: um de cada categoria que tiver, com porção para todos', () => {
    const s = sortearRefeicao(estoque, 'almoco', 2, HOJE, () => 0);
    expect(s.itens.map((i) => i.categoria)).toEqual(['carboidrato', 'leguminosa', 'proteina', 'salada']);
    // Dois lotes de 1 somam 2: strogonoff dá para os dois.
    expect(s.itens.find((i) => i.categoria === 'proteina')!.receitaId).toBe(R.strogonoff.id);
    expect(s.falta).toEqual([]);
  });

  it('janta: um lanche com porção para todos; sem nada, diz o que falta', () => {
    expect(sortearRefeicao(estoque, 'janta', 2, HOJE, Math.random).itens).toEqual([{ categoria: 'lanche', receitaId: R.wrap.id }]);
    expect(sortearRefeicao([], 'janta', 1, HOJE, Math.random)).toEqual({ itens: [], falta: ['lanche'] });
    expect(sortearRefeicao([lote(R.salada.id, 2)], 'almoco', 1, HOJE, Math.random).falta).toEqual(['carboidrato', 'proteina']);
  });

  it('evita o que foi comido ontem e prefere o que vence logo', () => {
    expect(sortearRefeicao(estoque, 'almoco', 2, HOJE, () => 0, { evitar: [R.strogonoff.id] }).itens
      .find((i) => i.categoria === 'proteina')!.receitaId).toBe(R.frangoXadrez.id);
    // Vencendo em 3 dias: peso 3 contra 1.
    const comVencimento = [lote(R.strogonoff.id, 2), lote(R.frangoXadrez.id, 2, { venceEm: '2026-12-24' })];
    expect(sortearRefeicao(comVencimento, 'almoco', 2, HOJE, () => 0.3).itens[0]!.receitaId).toBe(R.frangoXadrez.id);
    // Só do congelador (para descongelar amanhã): a salada da geladeira não entra.
    expect(sortearRefeicao(estoque, 'almoco', 2, HOJE, () => 0, { soCongelador: true }).itens.map((i) => i.categoria)).not.toContain('salada');
  });

  it('trocar um item mantém os outros', () => {
    const s = sortearRefeicao(estoque, 'almoco', 2, HOJE, () => 0);
    const t = trocarItem(estoque, s, 'proteina', 'almoco', 2, HOJE, () => 0);
    expect(t.itens.find((i) => i.categoria === 'proteina')!.receitaId).toBe(R.frangoXadrez.id);
    expect(t.itens.filter((i) => i.categoria !== 'proteina')).toEqual(s.itens.filter((i) => i.categoria !== 'proteina'));
    // Sem outra opção, fica o mesmo.
    expect(trocarItem(estoque, s, 'leguminosa', 'almoco', 2, HOJE, () => 0)).toEqual(s);
  });
});

describe('lista de compras', () => {
  const ingredientes = [ARROZ, FEIJAO, ALFACE, FRANGO, CARNE, CREME, QUEIJO, ABOBRINHA, PAO].map((i) => ({
    id: i.ingredienteId, nome: i.nome, secao: i.secao, loja: i.nome === 'Arroz' ? 'atacarejo' as const : 'supermercado' as const, lactose: i.lactose,
  }));

  it('soma blocos × porções; "troca" vira zero lactose, salvo em receita "contém"', () => {
    const linhas = somarCompras(porcoesDosBlocos([bloco(R.strogonoff.id, 4), bloco(R.frangoXadrez.id, 6), bloco(R.pizza.id, 2), bloco(R.hamburguer.id, 0)]), TODAS, ingredientes);
    const frango = linhas.find((l) => l.nome === 'Peito de frango')!;
    expect(frango.quantidade).toBe(1000);
    expect(frango.receitas).toEqual(['Strogonoff', 'Frango xadrez']);
    expect(linhas.find((l) => l.nome === 'Creme de leite')!.zeroLactose).toBe(true);
    expect(linhas.find((l) => l.nome === 'Muçarela')!.zeroLactose).toBe(false);
    // Bloco com 0 porções não entra.
    expect(linhas.find((l) => l.nome === 'Pão')!.quantidade).toBe(200);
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
