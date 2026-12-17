import { describe, expect, it } from 'vitest';
import type { ItemDeCompra, Receita, RefeicaoDaSemana } from '../../comum/tipos.js';
import { acompanhamentosPadrao, agruparCompras, emLista, porId, resumoDaRefeicao, textoLactose } from './semana-tela.js';

const rec = (id: number, nome: string, extra: Partial<Receita> = {}): Receita => ({
  id, nome, tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: null, prazoMeses: 2,
  finalizacao: 'Micro-ondas', favorita: false, papel: null, arquivada: false, nova: false, fonte: null, passos: [],
  itens: [{ ingredienteId: id * 10, nome: nome.split(' ')[0]!, lactose: 'sem', secao: 'mercearia', bloqueado: false, quantidade: 1, unidade: 'g' }],
  ...extra,
});
const arroz = rec(1, 'Arroz branco soltinho', { tipo: 'base', papel: 'carboidrato' });
const feijao = rec(2, 'Feijão carioca', { tipo: 'base', papel: 'leguminosa' });
const lentilha = rec(3, 'Lentilha temperada', { tipo: 'base', papel: 'leguminosa' });
const saladaRepolho = rec(4, 'Salada de repolho', { tipo: 'salada' });
const saladaSimples = rec(5, 'Salada simples', { tipo: 'salada' });
const carne = rec(6, 'Carne moída refogada', { tipo: 'base', papel: 'proteina' });
const strogonoff = rec(7, 'Strogonoff de frango', { lactose: 'troca' });
const todas = [arroz, feijao, lentilha, saladaRepolho, saladaSimples, carne, strogonoff];

const ref = (extra: Partial<RefeicaoDaSemana>): RefeicaoDaSemana =>
  ({ id: 1, dia: 1, momento: 'almoco', pessoa: 'ambos', receitaId: null, acompanhamentos: [], fixada: false, comidaEm: null, ...extra });

describe('tela da semana', () => {
  it('acompanhamentos para começar: arroz, feijão e salada simples; depois, os do último almoço', () => {
    expect(acompanhamentosPadrao({ refeicoes: [] }, todas)).toEqual([1, 2, 5]);
    const semana = { refeicoes: [ref({ receitaId: 7, acompanhamentos: [1, 3, 4] })] };
    expect(acompanhamentosPadrao(semana, todas)).toEqual([1, 3, 4]);
  });

  it('resume a refeição: prato com acompanhamentos ou montada com bases', () => {
    const m = porId(todas);
    expect(resumoDaRefeicao(ref({ receitaId: 7, acompanhamentos: [1, 2, 5] }), m))
      .toEqual({ titulo: 'Strogonoff de frango', detalhe: 'com arroz, feijão e salada simples', lactose: 'troca' });
    expect(resumoDaRefeicao(ref({ acompanhamentos: [1, 2, 6, 5] }), m))
      .toEqual({ titulo: 'Montar com o estoque', detalhe: 'arroz, feijão e carne', lactose: 'sem' });
  });

  it('escreve listas e o contador de lactose', () => {
    expect(emLista(['a'])).toBe('a');
    expect(emLista(['a', 'b', 'c'])).toBe('a, b e c');
    expect(textoLactose(1, 1)).toBe('1 de 1 · no limite');
    expect(textoLactose(0, 1)).toBe('0 de 1');
    expect(textoLactose(3, null)).toBe('3 · sem limite');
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
