import { describe, expect, it } from 'vitest';
import type { Receita } from '../../comum/tipos.js';
import { doDiaADia, grupoDaReceita, ingredientesNovos, nomeDaFonte, paraExperimentar } from './receitas-abas.js';

const item = (ingredienteId: number, nome: string) =>
  ({ ingredienteId, nome, lactose: 'sem', secao: 'hortifruti', bloqueado: false, quantidade: 1, unidade: 'g' }) as const;
const r = (id: number, nome: string, itens: ReturnType<typeof item>[], extra: Partial<Receita> = {}): Receita => ({
  id, nome, tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: null, prazoMeses: 2,
  finalizacao: 'Micro-ondas', favorita: false, papel: null, arquivada: false, nova: false, fonte: null, itens: [...itens], passos: [], ...extra,
});

const arroz = r(1, 'Arroz', [item(1, 'Arroz'), item(2, 'Alho')]);
const brocolis = r(2, 'Arroz com brócolis', [item(1, 'Arroz'), item(3, 'Brócolis')], { nova: true, fonte: 'https://www.receiteria.com.br/x' });

describe('receitas para experimentar', () => {
  it('separa dia a dia e para experimentar', () => {
    expect(doDiaADia([arroz, brocolis]).map((x) => x.id)).toEqual([1]);
    expect(paraExperimentar([arroz, brocolis]).map((x) => x.id)).toEqual([2]);
  });

  it('ingrediente novo é o que nenhuma receita do dia a dia usa', () => {
    expect([...ingredientesNovos(brocolis, [arroz, brocolis])]).toEqual([3]);
  });

  it('grupo na ordem do prato', () => {
    expect(grupoDaReceita({ tipo: 'prato', papel: null })).toBe('Proteínas');
    expect(grupoDaReceita({ tipo: 'base', papel: 'leguminosa' })).toBe('Feijões e grãos');
    expect(grupoDaReceita({ tipo: 'base', papel: 'legume' })).toBe('Legumes');
    expect(grupoDaReceita({ tipo: 'lanche', papel: null })).toBe('Lanches da janta');
  });

  it('nome curto da fonte', () => {
    expect(nomeDaFonte('https://www.youtube.com/watch?v=1')).toBe('YouTube');
    expect(nomeDaFonte('https://www.tudogostoso.com.br/receita/1')).toBe('TudoGostoso');
    expect(nomeDaFonte('https://exemplo.com.br/a')).toBe('exemplo.com.br');
    expect(nomeDaFonte('não é link')).toBe('Fonte');
  });
});
