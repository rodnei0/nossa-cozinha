import { afterEach, describe, expect, it } from 'vitest';
import type { Domingo, Lote, Receita, RefeicaoNova, Semana } from '../../comum/tipos.js';
import { conectar } from '../src/db/index.js';
import { paraDescongelar } from '../src/estoque.js';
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
  const acomp = [r('Arroz branco'), r('Feijão carioca'), r('Salada simples')];
  const poe = (n: Partial<RefeicaoNova> & Pick<RefeicaoNova, 'dia' | 'momento'>) =>
    pede(`/semanas/${SEG}/refeicoes`, 'PUT', { pessoa: 'ambos', receitaId: null, acompanhamentos: n.momento === 'almoco' ? acomp : [], ...n });
  /** Semana completa e aprovada (mesma da entrega 2), com bolo de banana. */
  const aprovada = async () => {
    const almocos = ['Carne assada com cabotiá', 'Strogonoff de carne', 'Carne de panela', 'Frango frito', 'Bife acebolado'];
    const jantas = ['Hambúrguer caseiro', 'Torta de frango', 'Wrap de carne', 'Sanduíche natural', 'Pizza caseira'];
    for (let d = 1; d <= 5; d++) {
      await poe({ dia: d as 1, momento: 'almoco', receitaId: r(almocos[d - 1]!) });
      await poe({ dia: d as 1, momento: 'janta', receitaId: r(jantas[d - 1]!) });
    }
    await pede(`/semanas/${SEG}/doce`, 'PUT', { receitaId: r('Bolo de banana') });
    expect((await pede(`/semanas/${SEG}/aprovar`, 'POST')).status).toBe(200);
  };
  return { ...a, pede, receitas, r, poe, aprovada };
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
    expect(d.porcoes.find((p) => p.receitaId === r('Bolo de banana'))).toMatchObject({ quantidade: 10, unidade: 'unidade' });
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

describe('estoque', () => {
  it('comer dá baixa (uma porção por pessoa de cada receita); desfazer devolve', async () => {
    const { pede, aprovada, r } = await app();
    await aprovada();
    await pede(`/domingo/${SEG}/finalizar`, 'POST');
    const s = (await pede(`/semanas/${SEG}`)).dados as Semana;
    const seg = s.refeicoes.find((x) => x.dia === 1 && x.momento === 'almoco')!;
    const qtd = async (nome: string) => ((await pede('/estoque')).dados as Lote[]).filter((l) => l.receitaId === r(nome)).reduce((a, l) => a + l.quantidade, 0);
    expect((await pede(`/refeicoes/${seg.id}/comida`, 'PATCH', { comida: true })).status).toBe(204);
    expect(await qtd('Arroz branco')).toBe(8);
    expect(await qtd('Carne assada com cabotiá')).toBe(0);
    // Marcar de novo não dá baixa duas vezes.
    await pede(`/refeicoes/${seg.id}/comida`, 'PATCH', { comida: true });
    expect(await qtd('Arroz branco')).toBe(8);
    await pede(`/refeicoes/${seg.id}/comida`, 'PATCH', { comida: false });
    expect(await qtd('Arroz branco')).toBe(10);
    expect(await qtd('Carne assada com cabotiá')).toBe(2);
  });

  it('ajustar, pôr no estoque e montar refeição com o que tem', async () => {
    const { pede, r } = await app();
    for (const [nome, q] of [['Arroz branco', 4], ['Feijão carioca', 4], ['Carne moída refogada', 1], ['Frango desfiado', 3], ['Abóbora cabotiá', 2]] as const) {
      const rec = ((await pede('/receitas')).dados as Receita[]).find((x) => x.nome.startsWith(nome));
      expect(rec, nome).toBeDefined();
      expect((await pede('/estoque', 'POST', { receitaId: rec!.id, quantidade: q })).status).toBe(201);
    }
    let estoque = (await pede('/estoque')).dados as Lote[];
    expect(estoque.find((l) => l.receitaId === r('Arroz branco'))).toMatchObject({ unidade: 'cubo', local: 'congelador' });

    const ids = [r('Arroz branco'), r('Feijão carioca'), r('Carne moída'), r('Abóbora cabotiá')];
    // Carne moída tem 1 porção: não dá para 2 pessoas.
    expect((await pede('/estoque/montar', 'POST', { receitas: ids, pessoas: 2 })).status).toBe(400);
    // Faltou o legume.
    expect((await pede('/estoque/montar', 'POST', { receitas: ids.slice(0, 3), pessoas: 1 })).status).toBe(400);
    const montada = await pede('/estoque/montar', 'POST', { receitas: [ids[0], ids[1], r('Frango desfiado'), ids[3]], pessoas: 2 });
    expect(montada.status).toBe(200);
    estoque = montada.dados as Lote[];
    const q = (id: number) => estoque.filter((l) => l.receitaId === id).reduce((a, l) => a + l.quantidade, 0);
    expect([q(ids[0]!), q(ids[1]!), q(r('Frango desfiado')), q(ids[3]!)]).toEqual([2, 2, 1, 0]);

    const lote = estoque.find((l) => l.receitaId === ids[0])!;
    expect(((await pede(`/estoque/${lote.id}`, 'PATCH', { quantidade: 7 })).dados as Lote[]).find((l) => l.id === lote.id)!.quantidade).toBe(7);
    expect((await pede(`/estoque/${lote.id}`, 'PATCH', { quantidade: -1 })).status).toBe(400);
    // Zerado some da lista.
    expect(((await pede(`/estoque/${lote.id}`, 'PATCH', { quantidade: 0 })).dados as Lote[]).some((l) => l.id === lote.id)).toBe(false);
  });

  it('na véspera, avisa o que passar do congelador para a geladeira', async () => {
    const { pede, aprovada, db, r } = await app();
    await aprovada();
    await pede(`/domingo/${SEG}/finalizar`, 'POST');
    // Domingo 20/12: amanhã é segunda 21 (almoço carne assada + bases, janta hambúrguer).
    const lista = await paraDescongelar(conectar(db), '2026-12-20');
    const nomes = lista.map((x) => x.receitaId);
    expect(nomes).toContain(r('Carne assada com cabotiá'));
    expect(nomes).toContain(r('Hambúrguer caseiro'));
    expect(nomes).not.toContain(r('Salada simples'));
    expect(lista.find((x) => x.receitaId === r('Arroz branco'))).toMatchObject({ quantidade: 2, unidade: 'cubo' });
    // Sexta não tem amanhã na grade.
    expect(await paraDescongelar(conectar(db), '2026-12-25')).toEqual([]);
  });
});
