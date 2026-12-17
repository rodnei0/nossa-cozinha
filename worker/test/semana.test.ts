import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import type { Ingrediente, ItemDeCompra, Receita, RefeicaoNova, Semana } from '../../comum/tipos.js';
import { subir } from './apoio.js';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => { await fechar?.(); fechar = null; });

const SEG = '2026-12-21';

async function app() {
  const a = await subir();
  fechar = a.fechar;
  const pede = a.pede('rodnei');
  const receitas = (await pede('/receitas')).dados as Receita[];
  const r = (nome: string) => {
    const achada = receitas.find((x) => x.nome.startsWith(nome));
    if (!achada) throw new Error(`receita ${nome}`);
    return achada.id;
  };
  const acomp = [r('Arroz branco'), r('Feijão carioca'), r('Salada simples')];
  const poe = (n: Partial<RefeicaoNova> & Pick<RefeicaoNova, 'dia' | 'momento'>) =>
    pede(`/semanas/${SEG}/refeicoes`, 'PUT', { pessoa: 'ambos', receitaId: null, acompanhamentos: n.momento === 'almoco' ? acomp : [], ...n });
  /** Uma semana completa e válida: 5 proteínas diferentes no almoço, carne moída e frango 2 vezes cada na janta, 1 pizza. */
  const semanaCompleta = async () => {
    const almocos = ['Carne assada com cabotiá', 'Strogonoff de carne', 'Carne de panela', 'Frango frito', 'Bife acebolado'];
    const jantas = ['Hambúrguer caseiro', 'Torta de frango', 'Wrap de carne', 'Sanduíche natural', 'Pizza caseira'];
    for (let d = 1; d <= 5; d++) {
      expect((await poe({ dia: d as 1, momento: 'almoco', receitaId: r(almocos[d - 1]!) })).status).toBe(200);
      expect((await poe({ dia: d as 1, momento: 'janta', receitaId: r(jantas[d - 1]!) })).status).toBe(200);
    }
  };
  return { ...a, pede, receitas, r, acomp, poe, semanaCompleta };
}

describe('preparo das receitas', () => {
  it('as 61 receitas ativas (37 do dia a dia e 24 para experimentar) têm quantidade em todos os ingredientes, passos e papel nas bases', async () => {
    const { receitas } = await app();
    expect(receitas).toHaveLength(61);
    for (const r of receitas) {
      expect(r.itens.every((i) => i.quantidade !== null && i.unidade !== null), r.nome).toBe(true);
      expect(r.passos.length, r.nome).toBeGreaterThan(0);
    }
    const arroz = receitas.find((r) => r.nome.startsWith('Arroz'))!;
    expect(arroz.papel).toBe('carboidrato');
    expect(arroz.itens[0]).toMatchObject({ nome: 'Arroz', quantidade: 60, unidade: 'g', secao: 'mercearia' });
    expect(receitas.find((r) => r.nome === 'Feijão carioca na pressão')!.passos.some((p) => p.equipamento === 'pressao' && p.podeParalelo)).toBe(true);
  });

  it('rodar a migração do preparo de novo não desfaz o que foi mudado pela tela', async () => {
    const { pede, db, r } = await app();
    const id = r('Arroz branco');
    const arroz = (await pede(`/receitas/${id}`)).dados as Receita;
    const corpo = {
      ...arroz,
      itens: arroz.itens.map((i, n) => ({ ingredienteId: i.ingredienteId, quantidade: n === 0 ? 80 : i.quantidade, unidade: i.unidade })),
      passos: [{ texto: 'Do nosso jeito', equipamento: 'fogao', minutos: 20, podeParalelo: false }],
    };
    expect((await pede(`/receitas/${id}`, 'PUT', corpo)).status).toBe(200);
    const sql = readFileSync(fileURLToPath(new URL('../drizzle/0003_preparo.sql', import.meta.url).href), 'utf8');
    await db.batch(sql.split(/;\s*\n/).map((c) => c.replace(/^--.*$/gm, '').trim()).filter(Boolean).map((c) => db.prepare(c)));
    const depois = (await pede(`/receitas/${id}`)).dados as Receita;
    expect(depois.itens[0]!.quantidade).toBe(80);
    expect(depois.passos.map((p) => p.texto)).toEqual(['Do nosso jeito']);
  });

  it('cria receita com passos e papel; editar sem mandar passos mantém os que existem', async () => {
    const { pede } = await app();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    const id = (n: string) => ings.find((i) => i.nome === n)!.id;
    const nova = {
      nome: 'Purê de cabotiá', tipo: 'base', refeicao: 'almoco', lactose: 'sem', congela: 'sim', congelaNota: null,
      prazoMeses: 2, finalizacao: 'Micro-ondas', favorita: false, papel: 'legume',
      itens: [{ ingredienteId: id('Abóbora cabotiá'), quantidade: 150, unidade: 'g' }],
      passos: [{ texto: 'Cozinhar na pressão', equipamento: 'pressao', minutos: 10, podeParalelo: true }],
    };
    const criada = (await pede('/receitas', 'POST', nova)).dados as Receita;
    expect(criada.papel).toBe('legume');
    expect(criada.passos).toEqual([{ texto: 'Cozinhar na pressão', equipamento: 'pressao', minutos: 10, podeParalelo: true }]);
    const { passos: _p, ...semPassos } = nova;
    const mudada = (await pede(`/receitas/${criada.id}`, 'PUT', { ...semPassos, nome: 'Purê' })).dados as Receita;
    expect(mudada.passos).toHaveLength(1);
    expect((await pede('/receitas', 'POST', { ...nova, passos: [{ texto: 'x', equipamento: 'micro', minutos: 1 }] })).status).toBe(400);
    expect((await pede('/receitas', 'POST', { ...nova, passos: [{ texto: 'x', equipamento: 'fogao', minutos: 0 }] })).status).toBe(400);
  });
});

describe('semana', () => {
  it('semana que não existe vem vazia, em rascunho', async () => {
    const { pede } = await app();
    const s = (await pede(`/semanas/${SEG}`)).dados as Semana;
    expect(s).toMatchObject({ segunda: SEG, status: 'rascunho', refeicoes: [], limites: { rodnei: 1, erika: null } });
    expect((await pede('/semanas/2026-12-22')).status).toBe(400); // não é segunda
  });

  it('monta, aprova e gera a lista de compras somada', async () => {
    const { pede, semanaCompleta, r } = await app();
    await semanaCompleta();
    expect((await pede(`/semanas/${SEG}/doce`, 'PUT', { receitaId: r('Cookie') })).status).toBe(200);
    const aprovada = await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect(aprovada.status).toBe(200);
    expect(aprovada.dados.status).toBe('aprovada');

    const lista = (await pede(`/semanas/${SEG}/compras`)).dados as ItemDeCompra[];
    const item = (nome: string) => lista.find((i) => i.nome === nome);
    // Carne moída: hambúrguer 150 g + wrap 120 g, para os dois.
    expect(item('Carne moída')).toMatchObject({ quantidade: 540, unidade: 'g', secao: 'acougue', receitas: ['Hambúrguer caseiro', 'Wrap de carne moída'] });
    // Arroz: 60 g × 5 almoços × 2 pessoas.
    expect(item('Arroz')).toMatchObject({ quantidade: 600, loja: 'atacarejo' });
    expect(item('Creme de leite zero lactose')).toBeTruthy();
    expect(item('Requeijão zero lactose')).toBeTruthy();
    // Muçarela da pizza ("contém") é a comum.
    expect(item('Muçarela')).toBeTruthy();
    expect(item('Chocolate meio amargo zero lactose')!.quantidade).toBe(100); // 10 g × 10 porções do cookie
    expect(lista.every((i) => !i.avulso)).toBe(true);
  });

  it('não aprova semana incompleta', async () => {
    const { pede, poe, r } = await app();
    await poe({ dia: 1, momento: 'janta', receitaId: r('Hambúrguer') });
    const a = await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect(a.status).toBe(400);
    expect(a.dados.erro).toContain('Falta escolher 9 refeições');
  });

  it('janta é lanche e almoço precisa dos acompanhamentos', async () => {
    const { poe, r } = await app();
    const j = await poe({ dia: 1, momento: 'janta', receitaId: r('Strogonoff de frango') });
    expect(j.status).toBe(400);
    expect(j.dados.erro).toContain('a janta é lanche');
    const a = await poe({ dia: 1, momento: 'almoco', receitaId: r('Strogonoff de frango'), acompanhamentos: [r('Arroz branco')] });
    expect(a.status).toBe(400);
    expect(a.dados.erro).toContain('falta o feijão');
  });

  it('bloqueia a segunda refeição "contém lactose" do Rodnei, mas a Erika pode', async () => {
    const { poe, r } = await app();
    expect((await poe({ dia: 5, momento: 'janta', receitaId: r('Pizza') })).status).toBe(200);
    const segunda = await poe({ dia: 4, momento: 'janta', receitaId: r('Pizza') });
    expect(segunda.status).toBe(400);
    expect(segunda.dados.erro).toContain('Rodnei passou do limite');
    expect((await poe({ dia: 4, momento: 'janta', pessoa: 'erika', receitaId: r('Pizza') })).status).toBe(200);
  });

  it('a mesma proteína não passa de 3 refeições', async () => {
    const { poe, r } = await app();
    for (const [d, nome] of [[1, 'Hambúrguer'], [2, 'Wrap'], [3, 'Esfiha']] as const) {
      expect((await poe({ dia: d, momento: 'janta', receitaId: r(nome) })).status).toBe(200);
    }
    const quarta = await poe({ dia: 4, momento: 'janta', receitaId: r('Esfiha') });
    expect(quarta.status).toBe(400);
    expect(quarta.dados.erro).toContain('Carne moída aparece em 4');
  });

  it('para uma pessoa só, a outra fica com o prato que havia', async () => {
    const { poe, r } = await app();
    await poe({ dia: 1, momento: 'janta', receitaId: r('Hambúrguer') });
    const s = (await poe({ dia: 1, momento: 'janta', pessoa: 'rodnei', receitaId: r('Wrap') })).dados as Semana;
    const celula = s.refeicoes.filter((x) => x.dia === 1 && x.momento === 'janta').map((x) => [x.pessoa, x.receitaId]);
    expect(celula.sort()).toEqual([['erika', r('Hambúrguer')], ['rodnei', r('Wrap')]].sort());
    const ambos = (await poe({ dia: 1, momento: 'janta', receitaId: r('Torta') })).dados as Semana;
    expect(ambos.refeicoes.filter((x) => x.dia === 1 && x.momento === 'janta').map((x) => x.pessoa)).toEqual(['ambos']);
  });

  it('ingrediente bloqueado depois impede aprovar, mas não impede mexer em outra coisa', async () => {
    const { pede, poe, semanaCompleta, r } = await app();
    await semanaCompleta();
    const ings = (await pede('/ingredientes')).dados as Ingrediente[];
    await pede(`/ingredientes/${ings.find((i) => i.nome === 'Pepino')!.id}/bloqueio`, 'PATCH', { bloqueado: true });
    expect((await poe({ dia: 1, momento: 'janta', receitaId: r('Esfiha') })).status).toBe(200);
    const a = await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect(a.status).toBe(400);
    expect(a.dados.erro).toContain('Pepino');
  });

  it('o doce precisa ser doce', async () => {
    const { pede, r } = await app();
    expect((await pede(`/semanas/${SEG}/doce`, 'PUT', { receitaId: r('Pizza') })).status).toBe(400);
    expect(((await pede(`/semanas/${SEG}/doce`, 'PUT', { receitaId: r('Cookie') })).dados as Semana).doceReceitaId).toBe(r('Cookie'));
    expect(((await pede(`/semanas/${SEG}/doce`, 'PUT', { receitaId: null })).dados as Semana).doceReceitaId).toBeNull();
  });

  it('aprovada não muda; reabrir e aprovar de novo mantém o que já foi comprado e os avulsos', async () => {
    const { pede, poe, semanaCompleta, r } = await app();
    await semanaCompleta();
    await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect((await poe({ dia: 1, momento: 'janta', receitaId: r('Esfiha') })).status).toBe(400);

    let lista = (await pede(`/semanas/${SEG}/compras`)).dados as ItemDeCompra[];
    const arroz = lista.find((i) => i.nome === 'Arroz')!;
    expect((await pede(`/compras/${arroz.id}`, 'PATCH', { comprado: true })).status).toBe(204);
    const avulso = await pede(`/semanas/${SEG}/compras`, 'POST', { texto: 'Detergente', loja: 'atacarejo' });
    expect(avulso.status).toBe(201);
    expect(avulso.dados).toMatchObject({ nome: 'Detergente', avulso: true, secao: 'outros', loja: 'atacarejo' });

    expect((await pede(`/semanas/${SEG}/reabrir`, 'POST')).dados.status).toBe('rascunho');
    expect((await poe({ dia: 1, momento: 'janta', receitaId: r('Esfiha') })).status).toBe(200);
    await pede(`/semanas/${SEG}/aprovar`, 'POST');
    lista = (await pede(`/semanas/${SEG}/compras`)).dados as ItemDeCompra[];
    expect(lista.find((i) => i.nome === 'Arroz')!.comprado).toBe(true);
    expect(lista.find((i) => i.nome === 'Detergente')).toBeTruthy();
    expect(lista.find((i) => i.nome === 'Pão de hambúrguer')).toBeUndefined();

    expect((await pede(`/compras/${arroz.id}`, 'DELETE')).status).toBe(404); // item do cardápio não se apaga
    expect((await pede(`/compras/${avulso.dados.id}`, 'DELETE')).status).toBe(204);
  });

  it('hoje mostra a semana atual e marcar como comido grava', async () => {
    const { pede } = await app();
    const hoje = (await pede('/hoje')).dados;
    expect(hoje.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(hoje.sequencia).toBe(0);
    expect(hoje.semana.status).toBe('rascunho');
    expect((await pede('/refeicoes/999/comida', 'PATCH', { comida: true })).status).toBe(404);
  });
});
