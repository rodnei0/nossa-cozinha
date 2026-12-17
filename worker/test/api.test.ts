import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Ingrediente, Receita } from '../../comum/tipos.js';
import type { Ambiente } from '../src/acesso.js';
import { subir } from './apoio.js';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => { vi.unstubAllGlobals(); await fechar?.(); fechar = null; });

async function app(extra: Partial<Ambiente> = {}) {
  const a = await subir(extra);
  fechar = a.fechar;
  return { ...a, pede: a.pede('rodnei') };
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

describe('acesso', () => {
  it('sem Access configurado e fora do desenvolvimento, fica bloqueado', async () => {
    const { pede } = await app({ LOGIN_DEV: undefined });
    expect((await pede('/receitas')).status).toBe(503);
  });

  it('e-mail que não é da casa recebe 403', async () => {
    const a = await subir();
    fechar = a.fechar;
    expect((await a.pede('alguem')('/receitas')).status).toBe(403);
  });

  it('com Access, sem token ou com token inválido recebe 401', async () => {
    const { pede } = await app({ POLICY_AUD: 'aud-teste' });
    expect((await pede('/receitas')).status).toBe(401);
    expect((await pede('/receitas', 'GET', undefined, { 'cf-access-jwt-assertion': 'nao.e.jwt' })).status).toBe(401);
  });

  it('com Access, token assinado vale; o modo de desenvolvimento é ignorado', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };
    const original = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, init?: RequestInit) =>
      String(url).includes('/cdn-cgi/access/certs')
        ? new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'content-type': 'application/json' } })
        : original(url, init));
    const token = (email: string, aud = 'aud-teste') => new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer('https://bitter-rice-980e.cloudflareaccess.com').setAudience(aud)
      .setIssuedAt().setExpirationTime('5m').sign(privateKey);

    const { pede } = await app({ POLICY_AUD: 'aud-teste' });
    const eu = await pede('/eu', 'GET', undefined, { 'cf-access-jwt-assertion': await token('ERIKA@exemplo.com') });
    expect(eu.dados).toEqual({ id: 'erika', nome: 'Erika', limiteLactose: null });
    // Token de outra aplicação do Access não serve.
    expect((await pede('/eu', 'GET', undefined, { 'cf-access-jwt-assertion': await token('erika@exemplo.com', 'outra') })).status).toBe(401);
  });

  it('cada um vê o próprio limite de lactose', async () => {
    const a = await subir();
    fechar = a.fechar;
    expect((await a.pede('rodnei')('/eu')).dados).toEqual({ id: 'rodnei', nome: 'Rodnei', limiteLactose: 1 });
    expect((await a.pede('erika')('/eu')).dados.limiteLactose).toBeNull();
  });

  it('recusa mudança vinda de outra origem', async () => {
    const { pede } = await app();
    expect((await pede('/receitas/1', 'DELETE', undefined, { origin: 'https://outro.site' })).status).toBe(403);
  });
});

describe('semente', () => {
  it('traz 37 receitas do dia a dia e 24 para experimentar, e bloqueia fígado e beterraba', async () => {
    const { pede } = await app();
    const receitas = (await pede('/receitas')).dados as Receita[];
    expect(receitas.filter((r) => !r.nova)).toHaveLength(37);
    const novas = receitas.filter((r) => r.nova);
    expect(novas).toHaveLength(24);
    expect(novas.every((r) => r.fonte?.startsWith('https://'))).toBe(true);
    expect(receitas.filter((r) => !r.nova).every((r) => r.fonte === null)).toBe(true);
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    expect(ings).toHaveLength(95);
    expect(ings.filter((i) => i.bloqueado).map((i) => i.nome).sort()).toEqual(['Beterraba', 'Fígado']);
    const bloqueados = new Set(ings.filter((i) => i.bloqueado).map((i) => i.id));
    expect(receitas.flatMap((r) => r.itens).some((i) => bloqueados.has(i.ingredienteId))).toBe(false);
    expect(receitas.filter((r) => r.lactose === 'contem' && !r.nova).map((r) => r.nome)).toEqual(['Pizza caseira']);
    const strogonoff = receitas.find((r) => r.nome === 'Strogonoff de frango')!;
    expect(strogonoff.itens.map((i) => i.nome).slice(0, 2)).toEqual(['Peito de frango', 'Creme de leite']);
  });

  it('rodar a semente de novo não duplica nem desfaz o que foi mudado', async () => {
    const { pede, db } = await app();
    const [primeira] = (await pede('/receitas')).dados as Receita[];
    await pede(`/receitas/${primeira!.id}`, 'DELETE');
    const sql = readFileSync(fileURLToPath(new URL('../drizzle/0001_semente.sql', import.meta.url).href), 'utf8');
    await db.batch(sql.split(/;\s*\n/).map((c) => c.replace(/^--.*$/gm, '').trim()).filter(Boolean).map((c) => db.prepare(c)));
    expect(((await pede('/receitas')).dados as Receita[])).toHaveLength(60);
    expect(((await pede('/ingredientes')).dados as Ingrediente[])).toHaveLength(95);
  });
});

describe('receitas', () => {
  it('para experimentar: "Já fiz" leva para o dia a dia; a fonte só aceita link e fica ao editar', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const ruim = await pede('/receitas', 'POST', { ...receitaCom(ings, ['Arroz']), nova: true, fonte: 'javascript:alert(1)' });
    expect(ruim.status).toBe(400);
    const criada = await pede('/receitas', 'POST', { ...receitaCom(ings, ['Arroz', 'Cebola']), nova: true, fonte: 'https://www.youtube.com/watch?v=abc' });
    expect(criada.status).toBe(201);
    expect(criada.dados).toMatchObject({ nova: true, fonte: 'https://www.youtube.com/watch?v=abc' });
    const id = (criada.dados as Receita).id;
    // Editar pela tela (sem mandar fonte nem nova) não apaga a fonte nem tira de "Para experimentar".
    const mudada = await pede(`/receitas/${id}`, 'PUT', receitaCom(ings, ['Arroz'], { nome: 'Arroz novo' }));
    expect(mudada.dados).toMatchObject({ nome: 'Arroz novo', nova: true, fonte: 'https://www.youtube.com/watch?v=abc' });
    expect((await pede(`/receitas/${id}/feita`, 'PATCH')).status).toBe(204);
    expect((await pede(`/receitas/${id}`)).dados).toMatchObject({ nova: false });
    expect((await pede('/receitas/999999/feita', 'PATCH')).status).toBe(404);
  });

  it('cria, muda, favorita e arquiva', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const criada = await pede('/receitas', 'POST', receitaCom(ings, ['Arroz', 'Peito de frango', 'Cebola']));
    expect(criada.status).toBe(201);
    const r = criada.dados as Receita;
    expect(r.nome).toBe('Arroz com frango');
    expect(r.itens.map((i) => i.nome)).toEqual(['Arroz', 'Peito de frango', 'Cebola']);

    const mudada = await pede(`/receitas/${r.id}`, 'PUT', receitaCom(ings, ['Arroz', 'Peito de frango'], { nome: 'Galinhada' }));
    expect(mudada.dados.nome).toBe('Galinhada');
    expect(mudada.dados.itens).toHaveLength(2);

    expect((await pede(`/receitas/${r.id}/favorita`, 'PATCH', { favorita: true })).status).toBe(204);
    expect((await pede(`/receitas/${r.id}`)).dados.favorita).toBe(true);

    expect((await pede(`/receitas/${r.id}`, 'DELETE')).status).toBe(204);
    expect((await pede(`/receitas/${r.id}`)).status).toBe(404);
    expect((await pede(`/receitas/${r.id}`, 'PUT', receitaCom(ings, ['Arroz']))).status).toBe(404);
  });

  it('duas receitas seguidas ficam com os próprios ingredientes', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const a = (await pede('/receitas', 'POST', receitaCom(ings, ['Arroz'], { nome: 'A' }))).dados as Receita;
    const b = (await pede('/receitas', 'POST', receitaCom(ings, ['Feijão carioca', 'Alho'], { nome: 'B' }))).dados as Receita;
    expect(a.itens.map((i) => i.nome)).toEqual(['Arroz']);
    expect(b.itens.map((i) => i.nome)).toEqual(['Feijão carioca', 'Alho']);
  });

  it('não deixa etiqueta de lactose mais leve que os ingredientes', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const r = await pede('/receitas', 'POST', receitaCom(ings, ['Peito de frango', 'Creme de leite']));
    expect(r.status).toBe(400);
    expect(r.dados.erro).toContain('Troca zero lactose');
    expect((await pede('/receitas', 'POST', receitaCom(ings, ['Peito de frango', 'Creme de leite'], { lactose: 'contem' }))).status).toBe(201);
  });

  it('não aceita ingrediente bloqueado', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const r = await pede('/receitas', 'POST', receitaCom(ings, ['Fígado', 'Cebola']));
    expect(r.status).toBe(400);
    expect(r.dados.erro).toContain('Fígado');
  });

  it('valida o que vem da tela', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const base = receitaCom(ings, ['Arroz']);
    expect((await pede('/receitas', 'POST', { ...base, nome: '  ' })).status).toBe(400);
    expect((await pede('/receitas', 'POST', { ...base, itens: [] })).status).toBe(400);
    expect((await pede('/receitas', 'POST', { ...base, prazoMeses: 30 })).status).toBe(400);
    expect((await pede('/receitas', 'POST', { ...base, itens: [...base.itens, ...base.itens] })).status).toBe(400);
    expect((await pede('/receitas', 'POST', { ...base, tipo: 'jantar' })).status).toBe(400);
    const sem = await pede('/receitas', 'POST', { ...base, congela: 'nao', prazoMeses: 3 });
    expect(sem.dados.prazoMeses).toBeNull();
  });
});

describe('ingredientes', () => {
  it('cria sem duplicar nome (ignorando acento e caixa)', async () => {
    const { pede } = await app();
    const novo = { nome: 'Jiló', secao: 'hortifruti', loja: 'supermercado', lactose: 'sem' };
    expect((await pede('/ingredientes', 'POST', novo)).status).toBe(201);
    expect((await pede('/ingredientes', 'POST', { ...novo, nome: 'JILO' })).status).toBe(400);
  });

  it('bloquear tira o ingrediente das receitas novas', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const pepino = ings.find((i) => i.nome === 'Pepino')!;
    expect((await pede(`/ingredientes/${pepino.id}/bloqueio`, 'PATCH', { bloqueado: true })).dados.bloqueado).toBe(true);
    expect((await pede('/receitas', 'POST', receitaCom(ings, ['Pepino']))).status).toBe(400);
  });

  it('não deixa a lactose do ingrediente passar a etiqueta de uma receita', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const cebola = ings.find((i) => i.nome === 'Cebola')!;
    expect((await pede(`/ingredientes/${cebola.id}`, 'PUT', { ...cebola, lactose: 'contem' })).status).toBe(400);
    const pao = ings.find((i) => i.nome === 'Pão de hambúrguer')!;
    expect((await pede(`/ingredientes/${pao.id}`, 'PUT', { ...pao, loja: 'atacarejo' })).dados.loja).toBe('atacarejo');
  });
});
