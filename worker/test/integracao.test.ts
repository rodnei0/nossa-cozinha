import { afterEach, describe, expect, it } from 'vitest';
import { proximaSegunda, segundaDe, dataNoFuso, diaDaGrade } from '../../comum/datas.js';
import type { ComprasIntegracao, DomingoIntegracao, HojeIntegracao, Receita, RefeicaoNova } from '../../comum/tipos.js';
import { tokenConfere } from '../src/integracao.js';
import { subir } from './apoio.js';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => { await fechar?.(); fechar = null; });

const TOKEN = 'um-token-de-teste-bem-comprido-0123456789';

async function app(token: string | undefined = TOKEN) {
  const a = await subir({ TOKEN_INTEGRACAO: token });
  fechar = a.fechar;
  const pede = a.pede('rodnei');
  /** Pedido do Nossa Rotina: sem login de morador, com o token. */
  const rotina = (caminho: string, metodo = 'GET', corpo?: unknown, chave = TOKEN) =>
    a.pede('ninguem')(caminho, metodo, corpo, chave ? { authorization: `Bearer ${chave}`, 'x-dev-email': '' } : { 'x-dev-email': '' });
  const receitas = (await pede('/receitas')).dados as Receita[];
  const r = (nome: string) => receitas.find((x) => x.nome.startsWith(nome))!.id;
  const acomp = [r('Arroz branco'), r('Feijão carioca'), r('Salada simples')];
  /** Aprova a semana `seg` (a mesma semana completa da entrega 2). */
  const aprova = async (seg: string) => {
    const poe = (n: Partial<RefeicaoNova> & Pick<RefeicaoNova, 'dia' | 'momento'>) =>
      pede(`/semanas/${seg}/refeicoes`, 'PUT', { pessoa: 'ambos', receitaId: null, acompanhamentos: n.momento === 'almoco' ? acomp : [], ...n });
    const almocos = ['Carne assada com cabotiá', 'Strogonoff de carne', 'Carne de panela', 'Frango frito', 'Bife acebolado'];
    const jantas = ['Hambúrguer caseiro', 'Torta de frango', 'Wrap de carne', 'Sanduíche natural', 'Pizza caseira'];
    for (let d = 1; d <= 5; d++) {
      await poe({ dia: d as 1, momento: 'almoco', receitaId: r(almocos[d - 1]!) });
      await poe({ dia: d as 1, momento: 'janta', receitaId: r(jantas[d - 1]!) });
    }
    expect((await pede(`/semanas/${seg}/aprovar`, 'POST')).status).toBe(200);
  };
  return { ...a, pede, rotina, r, aprova };
}

const hoje = () => dataNoFuso('America/Cuiaba', new Date());

describe('integração com o Nossa Rotina', () => {
  it('sem token, com token errado ou sem o secret: recusa', async () => {
    const { rotina } = await app();
    expect((await rotina('/integracao/hoje', 'GET', undefined, '')).status).toBe(401);
    expect((await rotina('/integracao/hoje', 'GET', undefined, 'errado')).status).toBe(401);
    expect((await rotina('/integracao/hoje')).status).toBe(200);
    // O token da integração não abre o resto da API.
    expect((await rotina('/receitas')).status).toBe(401);
    await fechar!(); fechar = null;
    const sem = await app('');
    expect((await sem.rotina('/integracao/hoje')).status).toBe(503);
  });

  it('compara o token inteiro', async () => {
    expect(await tokenConfere('abc', 'abc')).toBe(true);
    expect(await tokenConfere('abc', 'abcd')).toBe(false);
    expect(await tokenConfere('', 'abc')).toBe(false);
  });

  it('lista de compras da próxima semana aprovada, e marcar comprado pelo Nossa Rotina', async () => {
    const { rotina, aprova } = await app();
    const seg = proximaSegunda(hoje());
    const vazia = (await rotina('/integracao/compras')).dados as ComprasIntegracao;
    expect(vazia).toMatchObject({ segunda: segundaDe(hoje()), itens: [] });
    await aprova(seg);
    const lista = (await rotina('/integracao/compras')).dados as ComprasIntegracao;
    expect(lista.segunda).toBe(seg);
    expect(lista.status).toBe('aprovada');
    const carne = lista.itens.find((i) => i.nome === 'Carne moída')!;
    expect(carne).toMatchObject({ quantidade: '540 g', secao: 'Açougue', comprado: false });
    expect(lista.itens.some((i) => i.nome.endsWith('zero lactose'))).toBe(true);
    expect((await rotina(`/integracao/compras/${carne.id}`, 'PATCH', { comprado: true })).status).toBe(204);
    expect(((await rotina('/integracao/compras')).dados as ComprasIntegracao).itens.find((i) => i.id === carne.id)!.comprado).toBe(true);
    expect((await rotina('/integracao/compras/999999', 'PATCH', { comprado: true })).status).toBe(404);
  });

  it('cardápio de hoje e estado do domingo', async () => {
    const { rotina, aprova, pede } = await app();
    const atual = segundaDe(hoje());
    await aprova(atual);
    const h = (await rotina('/integracao/hoje')).dados as HojeIntegracao;
    expect(h.data).toBe(hoje());
    if (diaDaGrade(hoje())) {
      expect(h.refeicoes.map((x) => x.momento)).toEqual(['almoco', 'janta']);
      expect(h.refeicoes[0]!.detalhe).toContain('arroz');
    } else {
      expect(h.refeicoes).toEqual([]);
    }

    const d0 = (await rotina('/integracao/domingo')).dados as DomingoIntegracao;
    expect(d0.segunda).toBe(proximaSegunda(hoje()) === atual ? atual : d0.segunda);
    // O domingo da semana atual aprovada (a próxima está em rascunho).
    expect(d0).toMatchObject({ segunda: atual, status: 'aprovada', emPreparo: false, feitos: 0 });
    expect(d0.total).toBeGreaterThan(0);
    expect(d0.agora).not.toBeNull();
    const roteiro = (await pede(`/domingo/${atual}`)).dados as { passos: { id: number }[] };
    await pede(`/roteiro/${roteiro.passos[0]!.id}`, 'PATCH', { timer: true });
    const d1 = (await rotina('/integracao/domingo')).dados as DomingoIntegracao;
    expect(d1.emPreparo).toBe(true);
    expect(d1.timers).toHaveLength(1);
  });
});
