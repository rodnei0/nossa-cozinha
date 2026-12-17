import { describe, expect, it } from 'vitest';
import { somaMeses } from '../../comum/datas.js';
import {
  duracaoDoRoteiro, lotesDaBaixa, montagemPossivel, montarRoteiro, passoDaVez, porcoesDaSemana, unidadeDaPorcao, vencendo,
  type EstadoDoPasso, type PassoParaRoteiro,
} from '../../comum/regras.js';

const p = (receitaId: number, ordem: number, equipamento: PassoParaRoteiro['equipamento'], minutos: number, podeParalelo = false): PassoParaRoteiro =>
  ({ receitaId, ordem, equipamento, minutos, podeParalelo });

describe('roteiro do domingo', () => {
  it('começa pelo que roda sozinho (pressão) e cozinha o resto enquanto isso', () => {
    const roteiro = montarRoteiro([
      p(1, 0, 'nenhum', 5), p(1, 1, 'fogao', 15),           // carne moída: picar, refogar
      p(2, 0, 'nenhum', 2), p(2, 1, 'pressao', 30, true),    // feijão: lavar, pressão
      p(3, 0, 'airfryer', 25, true),                          // cabotiá
    ]);
    const ordem = roteiro.map((x) => `${x.passo.receitaId}:${x.passo.ordem}`);
    expect(ordem.indexOf('2:1')).toBeLessThan(ordem.indexOf('1:1'));
    expect(ordem.indexOf('3:0')).toBeLessThan(ordem.indexOf('1:1'));
    // Cada receita na sua ordem.
    expect(ordem.indexOf('1:0')).toBeLessThan(ordem.indexOf('1:1'));
    expect(ordem.indexOf('2:0')).toBeLessThan(ordem.indexOf('2:1'));
    // Em paralelo leva menos que a soma (77 min).
    expect(duracaoDoRoteiro(roteiro)).toBeLessThan(77);
  });

  it('dois passos na pressão não se sobrepõem', () => {
    const r = montarRoteiro([p(1, 0, 'pressao', 30, true), p(2, 0, 'pressao', 20, true)]);
    const [a, b] = r;
    expect(b!.inicio).toBeGreaterThanOrEqual(a!.inicio + a!.passo.minutos);
  });

  it('passo da vez: respeita a ordem da receita e o equipamento ocupado', () => {
    const e = (id: number, posicao: number, receitaId: number, equipamento: EstadoDoPasso['equipamento'], extra: Partial<EstadoDoPasso> = {}): EstadoDoPasso =>
      ({ id, posicao, receitaId, equipamento, minutos: 10, podeParalelo: true, inicioEm: null, feitoEm: null, ...extra });
    const passos = [e(1, 0, 1, 'pressao', { inicioEm: 'x' }), e(2, 1, 1, 'nenhum'), e(3, 2, 2, 'pressao'), e(4, 3, 3, 'fogao')];
    // 2 espera o 1 terminar; 3 espera a pressão; sobra o 4.
    expect(passoDaVez(passos)!.id).toBe(4);
    passos[0]!.feitoEm = 'y';
    expect(passoDaVez(passos)!.id).toBe(2);
    expect(passoDaVez(passos.map((x) => ({ ...x, feitoEm: 'z' })))).toBeNull();
  });
});

describe('porções e estoque', () => {
  it('porções da semana: uma por pessoa que come; o doce rende 10', () => {
    const m = porcoesDaSemana([
      { dia: 1, momento: 'almoco', pessoa: 'ambos', receitaId: 10, acompanhamentos: [1, 2] },
      { dia: 1, momento: 'janta', pessoa: 'rodnei', receitaId: 20, acompanhamentos: [] },
      { dia: 1, momento: 'janta', pessoa: 'erika', receitaId: 21, acompanhamentos: [] },
    ], 30);
    expect(Object.fromEntries(m)).toEqual({ 10: 2, 1: 2, 2: 2, 20: 1, 21: 1, 30: 10 });
    expect(unidadeDaPorcao({ tipo: 'base', papel: 'carboidrato' })).toBe('cubo');
    expect(unidadeDaPorcao({ tipo: 'lanche', papel: null })).toBe('unidade');
    expect(unidadeDaPorcao({ tipo: 'base', papel: 'proteina' })).toBe('pote');
  });

  it('baixa sai do lote que vence antes; sem prazo por último', () => {
    const lotes = [
      { id: 1, quantidade: 3, venceEm: null, feitaEm: '2026-12-01' },
      { id: 2, quantidade: 1, venceEm: '2027-02-01', feitaEm: '2026-12-01' },
      { id: 3, quantidade: 2, venceEm: '2027-01-15', feitaEm: '2026-11-15' },
    ];
    expect(lotesDaBaixa(lotes, 4)).toEqual([{ id: 3, quantidade: 2 }, { id: 2, quantidade: 1 }, { id: 1, quantidade: 1 }]);
    expect(lotesDaBaixa(lotes, 10).reduce((s, x) => s + x.quantidade, 0)).toBe(6);
  });

  it('montar com o que tem: um de cada papel, com porção para todos', () => {
    const { opcoes, falta } = montagemPossivel([
      { receitaId: 1, papel: 'carboidrato', quantidade: 3, venceEm: '2027-03-01' },
      { receitaId: 2, papel: 'leguminosa', quantidade: 1, venceEm: null },
      { receitaId: 3, papel: 'leguminosa', quantidade: 2, venceEm: null },
      { receitaId: 4, papel: 'proteina', quantidade: 1, venceEm: '2027-01-01' },
      { receitaId: 4, papel: 'proteina', quantidade: 1, venceEm: '2027-02-01' },
      { receitaId: 5, papel: 'proteina', quantidade: 5, venceEm: '2027-03-01' },
      { receitaId: 6, papel: null, quantidade: 5, venceEm: null },
    ], 2);
    expect(opcoes.carboidrato.map((o) => o.receitaId)).toEqual([1]);
    expect(opcoes.leguminosa.map((o) => o.receitaId)).toEqual([3]);
    expect(opcoes.proteina.map((o) => o.receitaId)).toEqual([4, 5]);
    expect(falta).toEqual(['legume']);
  });

  it('vencimento: soma meses e lista o que vence até a data', () => {
    expect(somaMeses('2026-12-20', 2)).toBe('2027-02-20');
    expect(somaMeses('2027-01-31', 1)).toBe('2027-02-28');
    const l = [{ venceEm: '2027-01-10', quantidade: 2 }, { venceEm: '2026-12-30', quantidade: 1 }, { venceEm: '2027-01-05', quantidade: 0 }, { venceEm: null, quantidade: 3 }];
    expect(vencendo(l, '2027-01-16').map((x) => x.venceEm)).toEqual(['2026-12-30', '2027-01-10']);
  });
});
