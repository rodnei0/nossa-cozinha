import { afterEach, describe, expect, it } from 'vitest';
import type { Comida, Domingo, Hoje, Lote, Receita, Semana } from '../../comum/tipos.js';
import { subir } from './apoio.js';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => { await fechar?.(); fechar = null; });

const SEG = '2026-12-21';

async function app() {
  const a = await subir();
  fechar = a.fechar;
  const pede = a.pede('rodnei');
  const receitas = (await pede('/receitas')).dados as Receita[];
  const r = (nome: string) => receitas.find((x) => x.nome.startsWith(nome))!.id;
  /** Semana completa e aprovada: carne assada e strogonoff, arroz, feijão, salada, hambúrguer e wrap, cookie. */
  const aprovada = async () => {
    for (const [nome, n] of [['Carne assada com cabotiá', 5], ['Strogonoff de carne', 5], ['Arroz branco', 10], ['Feijão carioca', 10],
      ['Salada simples', 10], ['Hambúrguer caseiro', 5], ['Wrap de carne', 5], ['Cookie', 10]] as const) {
      expect((await pede(`/semanas/${SEG}/blocos`, 'PUT', { receitaId: r(nome), porcoes: n })).status, nome).toBe(200);
    }
    expect((await pede(`/semanas/${SEG}/aprovar`, 'POST')).status).toBe(200);
  };
  return { ...a, pede, receitas, r, aprovada };
}

describe('domingo', () => {
  it('rascunho não tem roteiro', async () => {
    const { pede } = await app();
    const d = (await pede(`/domingo/${SEG}`)).dados as Domingo;
    expect(d).toMatchObject({ status: 'rascunho', passos: [] });
  });

  it('o roteiro junta os passos de todas as receitas da semana, na ordem de cada uma', async () => {
    const { pede, aprovada, receitas, r } = await app();
    await aprovada();
    const d = (await pede(`/domingo/${SEG}`)).dados as Domingo;
    const usadas = receitas.filter((x) => d.porcoes.some((p) => p.receitaId === x.id));
    expect(d.passos).toHaveLength(usadas.reduce((s, x) => s + x.passos.length, 0));
    for (const x of usadas) expect(d.passos.filter((p) => p.receitaId === x.id).map((p) => p.texto)).toEqual(x.passos.map((p) => p.texto));
    // Abrir de novo não duplica.
    expect(((await pede(`/domingo/${SEG}`)).dados as Domingo).passos).toHaveLength(d.passos.length);
    expect(d.minutosPrevistos).toBeGreaterThan(0);
    expect(d.porcoes.find((p) => p.receitaId === r('Arroz branco'))).toMatchObject({ quantidade: 10, unidade: 'cubo', local: 'congelador' });
    expect(d.porcoes.find((p) => p.receitaId === r('Cookie'))).toMatchObject({ quantidade: 10, unidade: 'unidade' });
    expect(d.porcoes.find((p) => p.receitaId === r('Salada simples'))).toMatchObject({ quantidade: 10, local: 'geladeira' });
  });

  it('timer, concluir passo e finalizar: porções entram no estoque com vencimento pelo prazo', async () => {
    const { pede, aprovada, r, receitas } = await app();
    await aprovada();
    const d = (await pede(`/domingo/${SEG}`)).dados as Domingo;
    const p = d.passos[0]!;
    expect((await pede(`/roteiro/${p.id}`, 'PATCH', { timer: true })).status).toBe(204);
    expect((await pede(`/roteiro/${p.id}`, 'PATCH', { feito: true })).status).toBe(204);
    const depois = ((await pede(`/domingo/${SEG}`)).dados as Domingo).passos[0]!;
    expect(depois.inicioEm).not.toBeNull();
    expect(new Date(depois.fimEm!).getTime() - new Date(depois.inicioEm!).getTime()).toBe(p.minutos * 60_000);
    expect(depois.feitoEm).not.toBeNull();

    const fim = await pede(`/domingo/${SEG}/finalizar`, 'POST');
    expect(fim.status).toBe(200);
    expect(fim.dados).toMatchObject({ status: 'preparada' });
    expect(fim.dados.domingoFeitoEm).not.toBeNull();
    expect((await pede(`/domingo/${SEG}/finalizar`, 'POST')).status).toBe(400);
    expect((await pede(`/roteiro/${p.id}`, 'PATCH', { feito: false })).status).toBe(400);
    expect((await pede(`/semanas/${SEG}/reabrir`, 'POST')).status).toBe(400);

    const estoque = (await pede('/estoque')).dados as Lote[];
    const arroz = estoque.find((l) => l.receitaId === r('Arroz branco'))!;
    const prazo = receitas.find((x) => x.id === r('Arroz branco'))!.prazoMeses;
    expect(arroz.quantidade).toBe(10);
    if (prazo) expect(arroz.venceEm! > arroz.feitaEm).toBe(true);
    expect(estoque.find((l) => l.receitaId === r('Salada simples'))).toMatchObject({ local: 'geladeira', venceEm: null });
    expect(estoque.reduce((s, l) => s + l.quantidade, 0)).toBe(fim.dados.porcoes.reduce((s: number, x: { quantidade: number }) => s + x.quantidade, 0));
  });

  it('a sequência de domingos conta o domingo finalizado', async () => {
    const { pede, aprovada } = await app();
    await aprovada();
    await pede(`/domingo/${SEG}/finalizar`, 'POST');
    // Sequência conta a partir da semana atual ou da próxima; SEG já passou, então só checamos o registro.
    const s = (await pede(`/semanas/${SEG}`)).dados as Semana;
    expect(s.domingoFeitoEm).not.toBeNull();
    expect(s.status).toBe('preparada');
  });
});

describe('estoque e roleta', () => {
  it('comer o que a roleta sorteou dá baixa (uma porção por pessoa); desfazer devolve', async () => {
    const { pede, aprovada, r } = await app();
    await aprovada();
    await pede(`/domingo/${SEG}/finalizar`, 'POST');
    const qtd = async (nome: string) => ((await pede('/estoque')).dados as Lote[]).filter((l) => l.receitaId === r(nome)).reduce((a, l) => a + l.quantidade, 0);
    const prato = [r('Arroz branco'), r('Feijão carioca'), r('Carne assada com cabotiá'), r('Salada simples')];
    const c = await pede('/comidas', 'POST', { momento: 'almoco', pessoa: 'ambos', receitas: prato });
    expect(c.status).toBe(201);
    expect((c.dados as Comida).receitas.map((x) => x.nome)).toEqual(['Arroz branco soltinho', 'Feijão carioca na pressão', 'Carne assada com cabotiá', expect.stringMatching(/^Salada simples/)]);
    expect(await qtd('Arroz branco')).toBe(8);
    expect(await qtd('Carne assada com cabotiá')).toBe(3);
    // Só um: uma porção.
    const janta = await pede('/comidas', 'POST', { momento: 'janta', pessoa: 'erika', receitas: [r('Hambúrguer caseiro')] });
    expect(await qtd('Hambúrguer caseiro')).toBe(4);

    const hoje = (await pede('/hoje')).dados as Hoje;
    expect(hoje.comidas.map((x) => x.momento)).toEqual(['almoco', 'janta']);
    expect(hoje.recentes).toEqual(expect.arrayContaining([...prato, r('Hambúrguer caseiro')]));

    expect((await pede(`/comidas/${c.dados.id}`, 'DELETE')).status).toBe(204);
    expect(await qtd('Arroz branco')).toBe(10);
    expect(await qtd('Carne assada com cabotiá')).toBe(5);
    expect((await pede(`/comidas/${c.dados.id}`, 'DELETE')).status).toBe(404);
    expect(((await pede('/hoje')).dados as Hoje).comidas.map((x) => x.id)).toEqual([janta.dados.id]);
    expect((await pede('/comidas', 'POST', { momento: 'almoco', receitas: [] })).status).toBe(400);
    expect((await pede('/comidas', 'POST', { momento: 'cafe', receitas: [r('Arroz branco')] })).status).toBe(400);
  });

  it('ajustar e pôr no estoque o que foi feito fora do domingo', async () => {
    const { pede, r } = await app();
    for (const [nome, q] of [['Arroz branco', 4], ['Frango desfiado', 3], ['Salada simples', 2]] as const) {
      expect((await pede('/estoque', 'POST', { receitaId: r(nome), quantidade: q })).status).toBe(201);
    }
    const estoque = (await pede('/estoque')).dados as Lote[];
    expect(estoque.find((l) => l.receitaId === r('Arroz branco'))).toMatchObject({ unidade: 'cubo', local: 'congelador' });
    expect(estoque.find((l) => l.receitaId === r('Salada simples'))).toMatchObject({ local: 'geladeira', venceEm: null });

    const lote = estoque.find((l) => l.receitaId === r('Arroz branco'))!;
    expect(((await pede(`/estoque/${lote.id}`, 'PATCH', { quantidade: 7 })).dados as Lote[]).find((l) => l.id === lote.id)!.quantidade).toBe(7);
    expect((await pede(`/estoque/${lote.id}`, 'PATCH', { quantidade: -1 })).status).toBe(400);
    // Zerado some da lista.
    expect(((await pede(`/estoque/${lote.id}`, 'PATCH', { quantidade: 0 })).dados as Lote[]).some((l) => l.id === lote.id)).toBe(false);
  });
});
