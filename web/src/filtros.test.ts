import { describe, expect, it } from 'vitest';
import type { Receita } from '../../comum/tipos.js';
import { FILTRO_VAZIO, filtra, ordena } from './filtros.js';

const r = (nome: string, extra: Partial<Receita> = {}): Receita => ({
  id: nome.length, nome, tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim',
  congelaNota: null, prazoMeses: 2, finalizacao: 'Micro-ondas', favorita: false, papel: null, arquivada: false, nova: false, fonte: null, itens: [], passos: [], ...extra,
});

const LISTA = [
  r('Strogonoff de frango', { lactose: 'troca', itens: [{ ingredienteId: 1, nome: 'Creme de leite', lactose: 'troca', secao: 'laticinios', bloqueado: false, quantidade: null, unidade: null }] }),
  r('Escondidinho', { itens: [{ ingredienteId: 2, nome: 'Abóbora cabotiá', lactose: 'sem', secao: 'hortifruti', bloqueado: false, quantidade: null, unidade: null }] }),
  r('Salada simples', { tipo: 'salada', congela: 'nao' }),
  r('Cookie de chocolate', { tipo: 'doce', favorita: true }),
];

describe('filtra', () => {
  it('sem filtro devolve tudo', () => {
    expect(filtra(LISTA, FILTRO_VAZIO)).toHaveLength(4);
  });

  it('busca no nome e nos ingredientes, sem acento', () => {
    expect(filtra(LISTA, { ...FILTRO_VAZIO, busca: 'cabotia' }).map((x) => x.nome)).toEqual(['Escondidinho']);
    expect(filtra(LISTA, { ...FILTRO_VAZIO, busca: 'STROGONOFF' })).toHaveLength(1);
  });

  it('combina tipo, lactose, favoritas e congela', () => {
    expect(filtra(LISTA, { ...FILTRO_VAZIO, tipo: 'salada' })).toHaveLength(1);
    expect(filtra(LISTA, { ...FILTRO_VAZIO, lactose: 'troca' }).map((x) => x.nome)).toEqual(['Strogonoff de frango']);
    expect(filtra(LISTA, { ...FILTRO_VAZIO, soFavoritas: true }).map((x) => x.nome)).toEqual(['Cookie de chocolate']);
    expect(filtra(LISTA, { ...FILTRO_VAZIO, soCongela: true })).toHaveLength(3);
  });
});

describe('ordena', () => {
  it('favoritas primeiro, depois por nome', () => {
    expect(ordena(LISTA).map((x) => x.nome)).toEqual(['Cookie de chocolate', 'Escondidinho', 'Salada simples', 'Strogonoff de frango']);
  });
});
