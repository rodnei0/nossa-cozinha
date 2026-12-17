import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import type { Hoje, Ingrediente, ItemDeCompra, Receita, Semana } from '../../comum/tipos.js';
import { categoriaDaReceita } from '../../comum/regras.js';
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
  const poe = (nome: string, porcoes?: number) => pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r(nome), porcoes });
  /** Semana completa e válida: 2 proteínas, arroz, feijão, salada, 2 lanches e um doce. */
  const semanaCompleta = async () => {
    for (const [nome, n] of [['Carne de panela', 5], ['Frango xadrez', 5], ['Arroz branco', 10], ['Feijão carioca', 10],
      ['Salada simples', 10], ['Hambúrguer caseiro', 5], ['Wrap de carne', 5], ['Cookie', 10]] as const) {
      expect((await poe(nome, n)).status, nome).toBe(200);
    }
  };
  return { ...a, pede, receitas, r, poe, semanaCompleta };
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

describe('semana por blocos', () => {
  it('semana que não existe vem vazia, em rascunho', async () => {
    const { pede } = await app();
    const s = (await pede(`/semanas/${SEG}`)).dados as Semana;
    expect(s).toMatchObject({ segunda: SEG, status: 'rascunho', blocos: [], semanaPassada: [], limites: { rodnei: 1, erika: null } });
    expect((await pede('/semanas/2026-12-22')).status).toBe(400); // não é segunda
  });

  it('monta, aprova e gera a lista de compras dos blocos × porções', async () => {
    const { pede, semanaCompleta } = await app();
    await semanaCompleta();
    const aprovada = await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect(aprovada.status).toBe(200);
    expect(aprovada.dados.status).toBe('aprovada');
    const lista = (await pede(`/semanas/${SEG}/compras`)).dados as ItemDeCompra[];
    const item = (nome: string) => lista.find((i) => i.nome === nome);
    // Carne moída: hambúrguer 150 g × 5 + wrap 120 g × 5.
    expect(item('Carne moída')).toMatchObject({ quantidade: 1350, unidade: 'g', secao: 'acougue', receitas: ['Hambúrguer caseiro', 'Wrap de carne moída'] });
    // Arroz: 60 g × 10 porções.
    expect(item('Arroz')).toMatchObject({ quantidade: 600, loja: 'atacarejo' });
    expect(item('Chocolate meio amargo zero lactose')!.quantidade).toBe(100); // 10 g × 10 porções do cookie
    expect(lista.every((i) => !i.avulso)).toBe(true);
  });

  it('porções sugeridas: a segunda proteína divide as refeições', async () => {
    const { pede, r } = await app();
    await pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r('Carne de panela') });
    const s = (await pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r('Frango xadrez') })).dados as Semana;
    expect(s.blocos.find((b) => b.receitaId === r('Frango xadrez'))!.porcoes).toBe(5);
    expect(s.blocos.find((b) => b.receitaId === r('Carne de panela'))!.porcoes).toBe(10);
    // Mudar as porções de um bloco que já está.
    const mudada = (await pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r('Carne de panela'), porcoes: 6 })).dados as Semana;
    expect(mudada.blocos.find((b) => b.receitaId === r('Carne de panela'))!.porcoes).toBe(6);
  });

  it('recusa o que não cabe: terceira proteína, ingrediente de receita, porções fora do limite', async () => {
    const { pede, poe, r } = await app();
    await poe('Carne de panela');
    await poe('Frango xadrez');
    const terceira = await poe('Bife acebolado');
    expect(terceira.status).toBe(400);
    expect(terceira.dados.erro).toMatch(/Tire um antes/);
    expect((await poe('Molho de tomate')).status).toBe(400);
    expect((await pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r('Arroz branco'), porcoes: 0 })).status).toBe(400);
    expect((await pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r('Arroz branco'), porcoes: 41 })).status).toBe(400);
  });

  it('não aprova semana incompleta', async () => {
    const { pede, poe } = await app();
    expect((await pede(`/semanas/${SEG}/aprovar`, 'POST')).status).toBe(400);
    await poe('Carne de panela');
    await poe('Arroz branco');
    const r = await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect(r.status).toBe(400);
    expect(r.dados.erro).toMatch(/Falta escolher/);
  });

  it('gerar semana: sorteia dentro das regras, mantém o fixado e não usa receita para experimentar', async () => {
    const { pede, poe, r, receitas } = await app();
    await poe('Strogonoff de frango', 7);
    expect((await pede(`/semanas/${SEG}/blocos/${r('Strogonoff de frango')}/fixado`, 'PATCH', { fixado: true })).status).toBe(200);
    for (let n = 0; n < 3; n++) {
      const g = await pede(`/semanas/${SEG}/gerar`, 'POST');
      expect(g.status).toBe(200);
      const s = g.dados as Semana;
      expect(s.blocos).toContainEqual({ receitaId: r('Strogonoff de frango'), porcoes: 7, fixado: true });
      const recs = s.blocos.map((b) => receitas.find((x) => x.id === b.receitaId)!);
      expect(recs.some((x) => x.nova || x.lactose === 'contem')).toBe(false);
      const conta = (c: string) => recs.filter((x) => categoriaDaReceita(x) === c).length;
      expect([conta('proteina'), conta('carboidrato'), conta('leguminosa'), conta('legume'), conta('salada'), conta('lanche'), conta('doce')])
        .toEqual([2, 1, 1, 1, 1, 2, 1]);
      // Gerada já dá para aprovar.
      expect(s.receitas.length).toBe(s.blocos.length);
    }
    expect((await pede(`/semanas/${SEG}/aprovar`, 'POST')).status).toBe(200);
  });

  it('gerar semana evita os blocos da semana passada; trocar sorteia outro da mesma categoria', async () => {
    const { pede, receitas } = await app();
    const ANTES = '2026-12-14';
    const passada = ((await pede(`/semanas/${ANTES}/gerar`, 'POST')).dados as Semana).blocos.map((b) => b.receitaId);
    const s = (await pede(`/semanas/${SEG}/gerar`, 'POST')).dados as Semana;
    expect(s.semanaPassada.sort()).toEqual([...passada].sort());
    const proteinasAntes = passada.filter((id) => categoriaDaReceita(receitas.find((x) => x.id === id)!) === 'proteina');
    for (const id of proteinasAntes) expect(s.blocos.map((b) => b.receitaId)).not.toContain(id);

    const lanche = s.blocos.find((b) => categoriaDaReceita(receitas.find((x) => x.id === b.receitaId)!) === 'lanche')!;
    const trocada = (await pede(`/semanas/${SEG}/blocos/${lanche.receitaId}/trocar`, 'POST')).dados as Semana;
    expect(trocada.blocos.map((b) => b.receitaId)).not.toContain(lanche.receitaId);
    const novo = trocada.blocos.find((b) => !s.blocos.some((x) => x.receitaId === b.receitaId))!;
    expect(categoriaDaReceita(receitas.find((x) => x.id === novo.receitaId)!)).toBe('lanche');
    expect(novo.porcoes).toBe(lanche.porcoes);
    expect((await pede(`/semanas/${SEG}/blocos/999999/trocar`, 'POST')).status).toBe(400);

    const tirada = (await pede(`/semanas/${SEG}/blocos/${novo.receitaId}`, 'DELETE')).dados as Semana;
    expect(tirada.blocos).toHaveLength(trocada.blocos.length - 1);
  });

  it('aprovada não muda; reabrir e aprovar de novo mantém o que já foi comprado e os avulsos', async () => {
    const { pede, poe, semanaCompleta, r } = await app();
    await semanaCompleta();
    await pede(`/semanas/${SEG}/aprovar`, 'POST');
    expect((await poe('Esfiha', 5)).status).toBe(400);
    expect((await pede(`/semanas/${SEG}/gerar`, 'POST')).status).toBe(400);

    let lista = (await pede(`/semanas/${SEG}/compras`)).dados as ItemDeCompra[];
    const arroz = lista.find((i) => i.nome === 'Arroz')!;
    expect((await pede(`/compras/${arroz.id}`, 'PATCH', { comprado: true })).status).toBe(204);
    const avulso = await pede(`/semanas/${SEG}/compras`, 'POST', { texto: 'Detergente', loja: 'atacarejo' });
    expect(avulso.status).toBe(201);
    expect(avulso.dados).toMatchObject({ nome: 'Detergente', avulso: true, secao: 'outros', loja: 'atacarejo' });

    expect((await pede(`/semanas/${SEG}/reabrir`, 'POST')).dados.status).toBe('rascunho');
    await pede(`/semanas/${SEG}/blocos/${r('Hambúrguer caseiro')}`, 'DELETE');
    expect((await poe('Esfiha', 5)).status).toBe(200);
    await pede(`/semanas/${SEG}/aprovar`, 'POST');
    lista = (await pede(`/semanas/${SEG}/compras`)).dados as ItemDeCompra[];
    expect(lista.find((i) => i.nome === 'Arroz')!.comprado).toBe(true);
    expect(lista.find((i) => i.nome === 'Detergente')).toBeTruthy();
    expect(lista.find((i) => i.nome === 'Pão de hambúrguer')).toBeUndefined();

    expect((await pede(`/compras/${arroz.id}`, 'DELETE')).status).toBe(404); // item do cardápio não se apaga
    expect((await pede(`/compras/${avulso.dados.id}`, 'DELETE')).status).toBe(204);
  });

  it('hoje mostra a semana atual, sem nada comido', async () => {
    const { pede } = await app();
    const hoje = (await pede('/hoje')).dados as Hoje;
    expect(hoje.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(hoje).toMatchObject({ sequencia: 0, comidas: [], recentes: [] });
    expect(hoje.semana.status).toBe('rascunho');
  });
});
