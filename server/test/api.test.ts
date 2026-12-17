import { afterEach, describe, expect, it } from 'vitest';
import type { Ingrediente, Receita } from '../../comum/tipos.js';
import { semear } from '../src/semente.js';
import { cliente, entrar, subir } from './apoio.js';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => { await fechar?.(); fechar = null; });

async function app(quem = 'rodnei') {
  const a = await subir();
  fechar = a.fechar;
  const pede = cliente(a.base, await entrar(a.base, quem));
  return { ...a, pede };
}

/** Receita válida para criar, a partir dos ingredientes da semente. */
function receitaCom(ings: Ingrediente[], nomes: string[], extra: Record<string, unknown> = {}) {
  return {
    nome: 'Arroz com frango', tipo: 'prato', refeicao: 'almoco', lactose: 'sem', congela: 'sim',
    congelaNota: null, prazoMeses: 2, finalizacao: 'Micro-ondas', favorita: false,
    itens: nomes.map((n) => ({ ingredienteId: ings.find((i) => i.nome === n)!.id, quantidade: null, unidade: null })),
    ...extra,
  };
}

describe('login', () => {
  it('sem login a API responde 401', async () => {
    const { base } = await app();
    expect((await fetch(`${base}/api/receitas`)).status).toBe(401);
  });

  it('conta Google de fora da casa não entra', async () => {
    const { base } = await app();
    const ida = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const estado = new URL(ida.headers.get('location')!).searchParams.get('state')!;
    const cookie = (ida.headers.get('set-cookie') ?? '').split(';')[0]!;
    const volta = await fetch(`${base}/auth/google/volta?code=alguem@exemplo.com&state=${estado}`, { redirect: 'manual', headers: { cookie } });
    expect(volta.status).toBe(403);
  });

  it('morador entra pelo Google e vê o limite de lactose dele', async () => {
    const { base } = await app();
    const ida = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const estado = new URL(ida.headers.get('location')!).searchParams.get('state')!;
    const cookie = (ida.headers.get('set-cookie') ?? '').split(';')[0]!;
    const volta = await fetch(`${base}/auth/google/volta?code=RODNEI@exemplo.com&state=${estado}`, { redirect: 'manual', headers: { cookie } });
    expect(volta.status).toBe(302);
    const sessao = /sessao_cozinha=[^;]+/.exec(volta.headers.get('set-cookie') ?? '')![0];
    const eu = await cliente(base, sessao)('/api/eu');
    expect(eu.dados).toEqual({ id: 'rodnei', nome: 'Rodnei', limiteLactose: 1 });
    const erika = await cliente(base, await entrar(base, 'erika'))('/api/eu');
    expect(erika.dados.limiteLactose).toBeNull();
  });

  it('recusa mudança vinda de outra origem', async () => {
    const { base } = await app();
    const r = await fetch(`${base}/api/receitas/1`, { method: 'DELETE', headers: { cookie: await entrar(base, 'rodnei'), origin: 'https://outro.site' } });
    expect(r.status).toBe(403);
  });
});

describe('semente', () => {
  it('traz as 32 receitas e bloqueia fígado e beterraba', async () => {
    const { pede } = await app();
    const receitas = (await pede('/api/receitas')).dados as Receita[];
    expect(receitas).toHaveLength(32);
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    expect(ings.filter((i) => i.bloqueado).map((i) => i.nome).sort()).toEqual(['Beterraba', 'Fígado']);
    // Nenhuma receita da semente usa ingrediente bloqueado.
    const bloqueados = new Set(ings.filter((i) => i.bloqueado).map((i) => i.id));
    expect(receitas.flatMap((r) => r.itens).some((i) => bloqueados.has(i.ingredienteId))).toBe(false);
    // A pizza é a única "contém lactose".
    expect(receitas.filter((r) => r.lactose === 'contem').map((r) => r.nome)).toEqual(['Pizza caseira']);
  });

  it('subir de novo não duplica nem desfaz o que foi mudado', async () => {
    const { pede, db, config } = await app();
    const [primeira] = (await pede('/api/receitas')).dados as Receita[];
    await pede(`/api/receitas/${primeira!.id}`, 'DELETE');
    await semear(db, config);
    expect(((await pede('/api/receitas')).dados as Receita[])).toHaveLength(31);
    expect(((await pede('/api/ingredientes')).dados as Ingrediente[]).filter((i) => i.nome === 'Arroz')).toHaveLength(1);
  });
});

describe('receitas', () => {
  it('cria, muda, favorita e arquiva', async () => {
    const { pede } = await app();
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    const criada = await pede('/api/receitas', 'POST', receitaCom(ings, ['Arroz', 'Peito de frango', 'Cebola']));
    expect(criada.status).toBe(201);
    const r = criada.dados as Receita;
    expect(r.itens.map((i) => i.nome)).toEqual(['Arroz', 'Peito de frango', 'Cebola']);

    const mudada = await pede(`/api/receitas/${r.id}`, 'PUT', receitaCom(ings, ['Arroz', 'Peito de frango'], { nome: 'Galinhada' }));
    expect(mudada.dados.nome).toBe('Galinhada');
    expect(mudada.dados.itens).toHaveLength(2);

    expect((await pede(`/api/receitas/${r.id}/favorita`, 'PATCH', { favorita: true })).status).toBe(204);
    expect((await pede(`/api/receitas/${r.id}`)).dados.favorita).toBe(true);

    expect((await pede(`/api/receitas/${r.id}`, 'DELETE')).status).toBe(204);
    expect((await pede(`/api/receitas/${r.id}`)).status).toBe(404);
  });

  it('não deixa etiqueta de lactose mais leve que os ingredientes', async () => {
    const { pede } = await app();
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    const r = await pede('/api/receitas', 'POST', receitaCom(ings, ['Peito de frango', 'Creme de leite']));
    expect(r.status).toBe(400);
    expect(r.dados.erro).toContain('Troca zero lactose');
    const ok = await pede('/api/receitas', 'POST', receitaCom(ings, ['Peito de frango', 'Creme de leite'], { lactose: 'contem' }));
    expect(ok.status).toBe(201);
  });

  it('não aceita ingrediente bloqueado', async () => {
    const { pede } = await app();
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    const r = await pede('/api/receitas', 'POST', receitaCom(ings, ['Fígado', 'Cebola']));
    expect(r.status).toBe(400);
    expect(r.dados.erro).toContain('Fígado');
  });

  it('valida o que vem da tela', async () => {
    const { pede } = await app();
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    const base = receitaCom(ings, ['Arroz']);
    expect((await pede('/api/receitas', 'POST', { ...base, nome: '  ' })).status).toBe(400);
    expect((await pede('/api/receitas', 'POST', { ...base, itens: [] })).status).toBe(400);
    expect((await pede('/api/receitas', 'POST', { ...base, prazoMeses: 30 })).status).toBe(400);
    expect((await pede('/api/receitas', 'POST', { ...base, itens: [...base.itens, ...base.itens] })).status).toBe(400);
    expect((await pede('/api/receitas', 'POST', { ...base, tipo: 'jantar' })).status).toBe(400);
    // Não congela: o prazo é ignorado.
    const sem = await pede('/api/receitas', 'POST', { ...base, congela: 'nao', prazoMeses: 3 });
    expect(sem.dados.prazoMeses).toBeNull();
  });
});

describe('ingredientes', () => {
  it('cria sem duplicar nome (ignorando acento e caixa)', async () => {
    const { pede } = await app();
    const novo = { nome: 'Mandioca', secao: 'hortifruti', loja: 'supermercado', lactose: 'sem' };
    expect((await pede('/api/ingredientes', 'POST', novo)).status).toBe(201);
    const dup = await pede('/api/ingredientes', 'POST', { ...novo, nome: 'MANDIÓCA' });
    expect(dup.status).toBe(400);
  });

  it('bloquear tira o ingrediente das receitas novas', async () => {
    const { pede } = await app();
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    const pepino = ings.find((i) => i.nome === 'Pepino')!;
    expect((await pede(`/api/ingredientes/${pepino.id}/bloqueio`, 'PATCH', { bloqueado: true })).dados.bloqueado).toBe(true);
    expect((await pede('/api/receitas', 'POST', receitaCom(ings, ['Pepino']))).status).toBe(400);
  });

  it('não deixa a lactose do ingrediente passar a etiqueta de uma receita', async () => {
    const { pede } = await app();
    const ings = (await pede('/api/ingredientes')).dados as Ingrediente[];
    const cebola = ings.find((i) => i.nome === 'Cebola')!;
    const r = await pede(`/api/ingredientes/${cebola.id}`, 'PUT', { ...cebola, lactose: 'contem' });
    expect(r.status).toBe(400);
    const pao = ings.find((i) => i.nome === 'Pão de hambúrguer')!;
    const ok = await pede(`/api/ingredientes/${pao.id}`, 'PUT', { ...pao, loja: 'atacarejo' });
    expect(ok.dados.loja).toBe('atacarejo');
  });
});
