import { describe, expect, it } from 'vitest';
import type { Lote } from '../../comum/tipos.js';
import { comUnidade, ddmm, palavraDaUnidade, porReceita, relogio } from './domingo-tela.js';

describe('telas do domingo e do congelador', () => {
  it('relógio do timer', () => {
    expect(relogio(14 * 60_000 + 32_000)).toBe('14:32');
    expect(relogio(65 * 60_000)).toBe('1:05:00');
    expect(relogio(-5)).toBe('00:00');
    expect(relogio(400)).toBe('00:01');
  });

  it('unidades e datas', () => {
    expect(comUnidade(1, 'pote')).toBe('1 pote');
    expect(comUnidade(6, 'cubo')).toBe('6 cubos');
    expect(palavraDaUnidade(0, 'cubo')).toBe('acabou');
    expect(ddmm('2026-12-20')).toBe('20/12');
  });

  it('junta os lotes por receita', () => {
    const l = (id: number, receitaId: number, nome: string, quantidade: number, feitaEm: string, venceEm: string | null): Lote => ({
      id, receitaId, nome, tipo: 'base', papel: 'carboidrato', finalizacao: null, congelaNota: null, quantidade, unidade: 'cubo', feitaEm, venceEm, local: 'congelador',
    });
    const r = porReceita([l(1, 2, 'Feijão', 3, '2026-12-20', '2027-03-20'), l(2, 1, 'Arroz', 4, '2026-12-20', null), l(3, 2, 'Feijão', 2, '2026-11-25', '2027-02-25')]);
    expect(r.map((x) => [x.nome, x.total, x.feitaEm, x.venceEm])).toEqual([['Arroz', 4, '2026-12-20', null], ['Feijão', 5, '2026-11-25', '2027-02-25']]);
  });
});
