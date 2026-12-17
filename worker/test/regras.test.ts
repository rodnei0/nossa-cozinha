import { describe, expect, it } from 'vitest';
import { lactoseMinima, lactoseRestante, lactoseValida, normaliza } from '../../comum/regras.js';

describe('etiqueta de lactose', () => {
  it('a mínima é a do ingrediente mais pesado', () => {
    expect(lactoseMinima([])).toBe('sem');
    expect(lactoseMinima([{ lactose: 'sem' }, { lactose: 'troca' }])).toBe('troca');
    expect(lactoseMinima([{ lactose: 'troca' }, { lactose: 'contem' }, { lactose: 'sem' }])).toBe('contem');
  });

  it('pode ser mais pesada que a mínima, nunca mais leve', () => {
    const strogonoff = [{ lactose: 'sem' as const }, { lactose: 'troca' as const }];
    expect(lactoseValida('troca', strogonoff)).toBe(true);
    expect(lactoseValida('contem', strogonoff)).toBe(true);
    expect(lactoseValida('sem', strogonoff)).toBe(false);
  });

  it('o que resta na semana nunca fica negativo; sem limite é null', () => {
    expect(lactoseRestante(1, 0)).toBe(1);
    expect(lactoseRestante(1, 1)).toBe(0);
    expect(lactoseRestante(1, 3)).toBe(0);
    expect(lactoseRestante(null, 5)).toBeNull();
  });
});

describe('normaliza', () => {
  it('ignora acento, caixa e espaços repetidos', () => {
    expect(normaliza('  Abóbora   Cabotiá ')).toBe('abobora cabotia');
    expect(normaliza('FEIJÃO')).toBe(normaliza('feijao'));
  });
});

describe('dados da semente', () => {
  it('passam nas regras (sem bloqueado, lactose coerente, ingredientes existentes)', async () => {
    const { sqlDaSemente } = await import('../scripts/semente-sql.js');
    expect(() => sqlDaSemente()).not.toThrow();
  });
});
