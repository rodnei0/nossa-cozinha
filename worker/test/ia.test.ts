import { afterEach, describe, expect, it } from 'vitest';
import type { Alternativa, Proposta, Receita, Semana, Sugestao } from '../../comum/tipos.js';
import type { PedidoIa } from '../src/ia.js';
import { subir } from './apoio.js';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => { await fechar?.(); fechar = null; });

const SEG = '2026-12-21';
const PASSADA = '2026-12-14';

/** Sobe a API com um Gemini falso que devolve as respostas da fila, na ordem, e guarda os pedidos. */
async function app(respostas: (string | object)[] = []) {
  const fila = [...respostas];
  const pedidos: PedidoIa[] = [];
  const a = await subir({
    IA_FALSA: async (p) => {
      pedidos.push(p);
      const r = fila.shift();
      if (r === undefined) throw new Error('o teste não preparou resposta');
      return typeof r === 'string' ? r : JSON.stringify(r);
    },
  });
  fechar = a.fechar;
  const pede = a.pede('rodnei');
  const receitas = (await pede('/receitas')).dados as Receita[];
  const r = (nome: string) => receitas.find((x) => x.nome.startsWith(nome))!.id;
  const acomp = [r('Arroz branco'), r('Feijão carioca'), r('Salada simples')];
  const ALMOCOS = ['Carne assada com cabotiá', 'Strogonoff de carne', 'Carne de panela', 'Frango frito', 'Bife acebolado'];
  const JANTAS = ['Hambúrguer caseiro', 'Torta de frango', 'Wrap de carne', 'Sanduíche natural', 'Pizza caseira'];
  /** Uma semana válida no formato que o Gemini responde; `troca` muda células. */
  const semana = (troca: Record<string, string> = {}, extra: object = {}) => ({
    explicacao: 'Semana variada, com a pizza na sexta.',
    doceReceitaId: r('Bolo de banana'),
    refeicoes: [1, 2, 3, 4, 5].flatMap((d) => [
      { dia: d, momento: 'almoco', pessoa: 'ambos', receitaId: r(troca[`${d}a`] ?? ALMOCOS[d - 1]!), acompanhamentos: acomp },
      { dia: d, momento: 'janta', pessoa: 'ambos', receitaId: r(troca[`${d}j`] ?? JANTAS[d - 1]!), acompanhamentos: [] },
    ]),
    ...extra,
  });
  const fila_ = (...mais: (string | object)[]) => fila.push(...mais);
  return { ...a, pede, receitas, r, acomp, semana, pedidos, responde: fila_ };
}

describe('sugerir a semana', () => {
  it('monta a semana inteira com a resposta do Gemini', async () => {
    const { pede, semana, pedidos, responde, r } = await app();
    responde(semana());
    const s = await pede(`/semanas/${SEG}/sugerir`, 'POST', {});
    expect(s.status).toBe(200);
    const sug = s.dados as Sugestao;
    expect(sug.semana.refeicoes).toHaveLength(10);
    expect(sug.semana.doceReceitaId).toBe(r('Bolo de banana'));
    expect(sug.explicacao).toContain('pizza');
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]!.sistema).toContain('Almoço é "comida"');
    expect(pedidos[0]!.texto).toContain('"rodnei":1');
  });

  it('o pedido livre vai para o Gemini', async () => {
    const { pede, semana, pedidos, responde } = await app();
    responde(semana());
    await pede(`/semanas/${SEG}/sugerir`, 'POST', { pedido: 'essa semana quero cabotiá' });
    expect(pedidos[0]!.texto).toContain('Pedido do casal para esta semana: "essa semana quero cabotiá"');
  });

  it('se violar as regras, pede de novo com os problemas', async () => {
    const { pede, semana, pedidos, responde } = await app();
    responde(semana({ '4j': 'Pizza caseira' }), 'isto não é json', semana());
    const s = await pede(`/semanas/${SEG}/sugerir`, 'POST', {});
    expect(s.status).toBe(200);
    expect(pedidos).toHaveLength(3);
    expect(pedidos[1]!.texto).toContain('Rodnei passou do limite');
    expect(pedidos[2]!.texto).toContain('JSON');
  });

  it('depois de 2 tentativas extras sem acertar, desiste e não mexe na semana', async () => {
    const { pede, semana, pedidos, responde } = await app();
    const ruim = semana({ '1j': 'Strogonoff de frango' });
    responde(ruim, ruim, ruim);
    const s = await pede(`/semanas/${SEG}/sugerir`, 'POST', {});
    expect(s.status).toBe(502);
    expect(s.dados.erro).toContain('a janta é lanche');
    expect(pedidos).toHaveLength(3);
    expect(((await pede(`/semanas/${SEG}`)).dados as Semana).refeicoes).toHaveLength(0);
  });

  it('refeição fixada não muda', async () => {
    const { pede, semana, responde, r } = await app();
    await pede(`/semanas/${SEG}/refeicoes`, 'PUT', { dia: 1, momento: 'janta', pessoa: 'ambos', receitaId: r('Panqueca'), acompanhamentos: [] });
    expect((await pede(`/semanas/${SEG}/refeicoes/1/janta/ambos/fixada`, 'PATCH', { fixada: true })).status).toBe(200);
    // O Gemini responde hambúrguer na segunda; a panqueca fixada fica. Carne moída: panqueca + wrap = 2.
    responde(semana());
    const s = (await pede(`/semanas/${SEG}/sugerir`, 'POST', {})).dados as Sugestao;
    const seg = s.semana.refeicoes.find((x) => x.dia === 1 && x.momento === 'janta')!;
    expect(seg).toMatchObject({ receitaId: r('Panqueca'), fixada: true });
    expect(s.semana.refeicoes).toHaveLength(10);
  });

  it('não repete prato da semana passada (a não ser fixado)', async () => {
    const { pede, semana, pedidos, responde, r } = await app();
    await pede(`/semanas/${PASSADA}/refeicoes`, 'PUT', { dia: 3, momento: 'janta', pessoa: 'ambos', receitaId: r('Hambúrguer'), acompanhamentos: [] });
    responde(semana(), semana({ '1j': 'Panqueca' }));
    expect((await pede(`/semanas/${SEG}/sugerir`, 'POST', {})).status).toBe(200);
    expect(pedidos[0]!.texto).toContain('Semana passada: Quarta janta (ambos): Hambúrguer caseiro');
    expect(pedidos[1]!.texto).toContain('"Hambúrguer caseiro" já estava na semana passada');
  });

  it('sem chave do Gemini, avisa que falta configurar', async () => {
    const a = await subir();
    fechar = a.fechar;
    const s = await a.pede('rodnei')(`/semanas/${SEG}/sugerir`, 'POST', {});
    expect(s.status).toBe(503);
    expect(s.dados.erro).toContain('GEMINI_API_KEY');
  });
});

describe('receitas novas da IA', () => {
  const proposta = (ingrediente: string, extra: object = {}) => ({
    nome: 'Cabotiá recheada com carne moída', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim',
    finalizacao: 'Airfryer', prazoMeses: 6, motivo: 'Vocês pediram cabotiá.',
    itens: [{ ingrediente, quantidade: 200, unidade: 'g' }, { ingrediente: 'Carne moída', quantidade: 120, unidade: 'g' }],
    passos: [{ texto: 'Assar a cabotiá', equipamento: 'airfryer', minutos: 25, podeParalelo: true }],
    ...extra,
  });

  it('só entram depois de aprovadas; ingrediente bloqueado ou desconhecido descarta', async () => {
    const { pede, semana, responde } = await app();
    responde(semana({}, { receitasNovas: [proposta('abóbora cabotiá'), proposta('Fígado'), proposta('Jiló')] }));
    const s = (await pede(`/semanas/${SEG}/sugerir`, 'POST', { pedido: 'cabotiá' })).dados as Sugestao;
    expect(s.propostas).toBe(1);
    expect(((await pede('/receitas')).dados as Receita[])).toHaveLength(32);

    const [p] = (await pede('/propostas')).dados as Proposta[];
    expect(p!.receita).toMatchObject({ nome: 'Cabotiá recheada com carne moída', prazoMeses: null });
    expect(p!.receita.passos).toHaveLength(1);
    const criada = await pede(`/propostas/${p!.id}/aprovar`, 'POST');
    expect(criada.status).toBe(201);
    expect(criada.dados.itens.map((i: { nome: string }) => i.nome)).toEqual(['Abóbora cabotiá', 'Carne moída']);
    expect(((await pede('/propostas')).dados as Proposta[])).toHaveLength(0);
    expect(((await pede('/receitas')).dados as Receita[])).toHaveLength(33);
  });

  it('a etiqueta de lactose sobe se os ingredientes pedirem, e recusar tira da fila', async () => {
    const { pede, semana, responde } = await app();
    responde(semana({}, { receitasNovas: [proposta('Muçarela', { nome: 'Cabotiá gratinada' })] }));
    await pede(`/semanas/${SEG}/sugerir`, 'POST', {});
    const [p] = (await pede('/propostas')).dados as Proposta[];
    expect(p!.receita.lactose).toBe('troca');
    expect((await pede(`/propostas/${p!.id}`, 'DELETE')).status).toBe(204);
    expect((await pede(`/propostas/${p!.id}/aprovar`, 'POST')).status).toBe(404);
  });
});

describe('trocar uma refeição', () => {
  it('sugere só opções que cabem nas regras com o resto da semana', async () => {
    const { pede, semana, responde, r, acomp } = await app();
    responde(semana());
    await pede(`/semanas/${SEG}/sugerir`, 'POST', {});
    responde({
      opcoes: [
        { receitaId: r('Strogonoff de frango'), acompanhamentos: [], motivo: 'prato não é janta' },
        { receitaId: r('Pizza caseira'), acompanhamentos: [], motivo: 'segunda pizza passa o limite' },
        { receitaId: r('Panqueca'), acompanhamentos: [], motivo: 'carne moída ainda cabe' },
        { receitaId: r('Hambúrguer'), acompanhamentos: [], motivo: 'o mesmo de agora' },
      ],
    });
    const alt = await pede(`/semanas/${SEG}/alternativas`, 'POST', { dia: 1, momento: 'janta', pessoa: 'ambos' });
    expect(alt.status).toBe(200);
    expect((alt.dados as Alternativa[]).map((a) => a.refeicao.receitaId)).toEqual([r('Panqueca')]);
    expect(acomp).toHaveLength(3);
  });

  it('nenhuma opção válida: pede de novo', async () => {
    const { pede, responde, r, pedidos } = await app();
    responde({ opcoes: [{ receitaId: r('Strogonoff de frango'), acompanhamentos: [] }] }, { opcoes: [{ receitaId: r('Wrap'), acompanhamentos: [] }] });
    const alt = await pede(`/semanas/${SEG}/alternativas`, 'POST', { dia: 2, momento: 'janta', pessoa: 'rodnei' });
    expect((alt.dados as Alternativa[])[0]!.refeicao).toMatchObject({ receitaId: r('Wrap'), pessoa: 'rodnei' });
    expect(pedidos).toHaveLength(2);
  });
});
