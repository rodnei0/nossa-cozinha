import { describe, expect, it } from 'vitest';
import type { ItemDeCompra, Receita } from '../../comum/tipos.js';
import { agruparCompras, blocosPorCategoria, emLista, momentoDaHora, nomeDaSemana, opcoesDoBloco, pessoasDe } from './semana-tela.js';

const rec = (id: number, nome: string, extra: Partial<Receita> = {}): Receita => ({
  id, nome, tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: null, prazoMeses: 2, finalizacao: 'Micro-ondas',
  favorita: false, papel: null, arquivada: false, nova: false, fonte: null,
  itens: [{ ingredienteId: id * 10, nome: nome.split(' ')[0]!, lactose: 'sem', secao: 'mercearia', bloqueado: false, quantidade: 1, unidade: 'g' }],
  passos: [], ...extra,
});
const arroz = rec(1, 'Arroz branco', { tipo: 'base', papel: 'carboidrato' });
const strogonoff = rec(2, 'Strogonoff');
const xadrez = rec(3, 'Frango xadrez', { favorita: true });
const costelinha = rec(4, 'Costelinha', { nova: true });
const bife = rec(5, 'Bife', { arquivada: true });
const molho = rec(6, 'Molho de tomate', { tipo: 'base', papel: null });
const alho = rec(7, 'Alho frito');
alho.itens[0]!.bloqueado = true;

describe('tela da semana', () => {
  it('agrupa os blocos por categoria', () => {
    const g = blocosPorCategoria({ blocos: [{ receitaId: 2, porcoes: 5, fixado: false }, { receitaId: 1, porcoes: 10, fixado: true }, { receitaId: 6, porcoes: 1, fixado: false }], receitas: [arroz, strogonoff, molho] });
    expect(g.proteina.map((b) => b.receita.nome)).toEqual(['Strogonoff']);
    expect(g.carboidrato[0]).toMatchObject({ receitaId: 1, fixado: true });
    expect(g.lanche).toEqual([]);
  });

  it('opções de um bloco: dia a dia e favoritas primeiro, para experimentar no fim, sem as da semana', () => {
    const todas = [arroz, strogonoff, xadrez, costelinha, bife, molho, alho];
    expect(opcoesDoBloco('proteina', todas, { blocos: [] }).map((r) => r.id)).toEqual([3, 2, 4]);
    expect(opcoesDoBloco('proteina', todas, { blocos: [{ receitaId: 3, porcoes: 5, fixado: false }] }).map((r) => r.id)).toEqual([2, 4]);
  });

  it('nome da semana, lista, momento e pessoas', () => {
    expect(nomeDaSemana('2026-12-21', '2026-12-17')).toBe('Próxima semana');
    expect(nomeDaSemana('2026-12-14', '2026-12-17')).toBe('Esta semana');
    expect(emLista(['arroz', 'feijão', 'salada'])).toBe('arroz, feijão e salada');
    expect(momentoDaHora(11)).toBe('almoco');
    expect(momentoDaHora(19)).toBe('janta');
    expect(pessoasDe('ambos')).toBe(2);
    expect(pessoasDe('erika')).toBe(1);
  });
});

describe('lista de compras', () => {
  const item = (id: number, nome: string, secao: ItemDeCompra['secao'], extra: Partial<ItemDeCompra> = {}): ItemDeCompra => ({
    id, ingredienteId: id, nome, quantidade: 1, unidade: 'g', secao, loja: 'supermercado', zeroLactose: false, comprado: false,
    receitas: [], avulso: false, ...extra,
  });

  it('agrupa por seção, com os zero lactose à parte, e separa as lojas', () => {
    const itens = [
      item(1, 'Tomate', 'hortifruti'), item(2, 'Carne moída', 'acougue'), item(3, 'Creme de leite zero lactose', 'laticinios', { zeroLactose: true }),
      item(4, 'Muçarela', 'laticinios'), item(5, 'Arroz', 'mercearia', { loja: 'atacarejo' }),
    ];
    expect(agruparCompras(itens, 'supermercado').map((s) => [s.nome, s.itens.map((i) => i.id)])).toEqual([
      ['Açougue', [2]], ['Hortifruti', [1]], ['Laticínios zero lactose', [3]], ['Laticínios', [4]],
    ]);
    expect(agruparCompras(itens, 'atacarejo').map((s) => s.nome)).toEqual(['Mercearia']);
  });
});
