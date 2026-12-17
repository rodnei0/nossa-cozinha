/**
 * API para o Nossa Rotina (homelab): cardápio do dia, lista de compras da semana e estado do domingo.
 * Fica fora do login dos moradores: entra pelo Service Token do Access na borda e, aqui, pelo token
 * compartilhado TOKEN_INTEGRACAO (cabeçalho Authorization: Bearer).
 */
import { Hono } from 'hono';
import { dataNoFuso, diaDaGrade, proximaSegunda, segundaDe } from '../../comum/datas.js';
import { formataQuantidade, lactoseDaRefeicao, passoDaVez, quemCome, receitasDaRefeicao } from '../../comum/regras.js';
import {
  NOMES_EQUIPAMENTO, NOMES_LOJA, NOMES_SECAO,
  type ComprasIntegracao, type DomingoIntegracao, type HojeIntegracao, type Receita,
} from '../../comum/tipos.js';
import type { Ambiente } from './acesso.js';
import { Invalido } from './cardapio.js';
import { conectar, type Db } from './db/index.js';
import { lerDomingo, segundaDoDomingo } from './estoque.js';
import { lerHoje, lerSemana, listarCompras, marcarComprado } from './semana.js';

const FUSO_PADRAO = 'America/Cuiaba';

/** Compara o token sem vazar, pelo tempo, quantos caracteres batem. */
export async function tokenConfere(recebido: string, esperado: string): Promise<boolean> {
  const cod = new TextEncoder();
  const [a, b] = await Promise.all([recebido, esperado].map((t) => crypto.subtle.digest('SHA-256', cod.encode(t))));
  const x = new Uint8Array(a!);
  const y = new Uint8Array(b!);
  let dif = 0;
  for (let i = 0; i < x.length; i++) dif |= x[i]! ^ y[i]!;
  return dif === 0;
}

/** Como na tela: a base pelo ingrediente principal ("arroz"), o resto pelo nome. */
const nomeCurto = (r: Receita): string => (r.tipo === 'base' && r.itens[0] ? r.itens[0].nome : r.nome).toLowerCase();
const emLista = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);

/** Semana da lista: a próxima, se já foi aprovada; senão, a atual. */
async function semanaDaLista(db: Db, hoje: string): Promise<string> {
  const proxima = await lerSemana(db, proximaSegunda(hoje));
  return proxima.status !== 'rascunho' ? proxima.segunda : segundaDe(hoje);
}

export const integracao = new Hono<{ Bindings: Ambiente; Variables: { db: Db } }>();

integracao.use('*', async (c, next) => {
  const esperado = c.env.TOKEN_INTEGRACAO?.trim();
  if (!esperado) return c.json({ erro: 'Integração desligada: falta o secret TOKEN_INTEGRACAO.' }, 503);
  const recebido = /^Bearer\s+(.+)$/i.exec(c.req.header('authorization') ?? '')?.[1]?.trim() ?? '';
  if (!recebido || !(await tokenConfere(recebido, esperado))) return c.json({ erro: 'Token inválido.' }, 401);
  c.set('db', conectar(c.env.DB));
  await next();
});

integracao.get('/hoje', async (c) => {
  const db = c.var.db;
  const h = await lerHoje(db, c.env.FUSO ?? FUSO_PADRAO, new Date());
  const porId = new Map<number, Receita>(h.semana.receitas.map((r) => [r.id, r]));
  const dia = diaDaGrade(h.data);
  const doDia = dia && (h.semana.status === 'aprovada' || h.semana.status === 'preparada')
    ? h.semana.refeicoes.filter((r) => r.dia === dia) : [];
  const refeicoes = doDia.map((r) => {
    const recs = receitasDaRefeicao(r, porId) as Receita[];
    const principal = r.receitaId !== null ? porId.get(r.receitaId) : undefined;
    const acomp = r.acompanhamentos.map((id) => porId.get(id)).filter((x): x is Receita => !!x);
    return {
      momento: r.momento, pessoa: r.pessoa,
      titulo: principal?.nome ?? 'Montar com o estoque',
      detalhe: principal ? (acomp.length ? `com ${emLista(acomp.map(nomeCurto))}` : '') : emLista(acomp.filter((a) => a.tipo === 'base').map(nomeCurto)),
      lactose: lactoseDaRefeicao(recs),
      finalizacao: principal?.finalizacao ?? acomp[0]?.finalizacao ?? null,
      comida: !!r.comidaEm,
    };
  }).sort((a, b) => a.momento.localeCompare(b.momento) || a.pessoa.localeCompare(b.pessoa));
  const lactase = h.semana.limites.rodnei !== null && refeicoes.some((r, i) => r.lactose === 'contem' && quemCome(doDia[i]!.pessoa).includes('rodnei'));
  const corpo: HojeIntegracao = { data: h.data, refeicoes, lactase, descongelar: h.descongelar, sequencia: h.sequencia };
  return c.json(corpo);
});

integracao.get('/compras', async (c) => {
  const db = c.var.db;
  const segunda = await semanaDaLista(db, dataNoFuso(c.env.FUSO ?? FUSO_PADRAO, new Date()));
  const [semana, itens] = await Promise.all([lerSemana(db, segunda), listarCompras(db, segunda)]);
  const corpo: ComprasIntegracao = {
    segunda, status: semana.status,
    itens: itens.map((i) => ({
      id: i.id, nome: i.nome, quantidade: i.quantidade === null ? null : formataQuantidade(i.quantidade, i.unidade, true) || null,
      secao: NOMES_SECAO[i.secao], loja: NOMES_LOJA[i.loja], comprado: i.comprado,
    })),
  };
  return c.json(corpo);
});

/** Marcar comprado pelo Nossa Rotina (a lista é a mesma nos dois apps). */
integracao.patch('/compras/:id', async (c) => {
  const id = Number(c.req.param('id'));
  let comprado: unknown;
  try { comprado = ((await c.req.json()) as { comprado?: unknown })?.comprado; } catch { throw new Invalido('Pedido inválido.'); }
  if (!Number.isInteger(id) || id < 1) return c.json({ erro: 'Item não encontrado.' }, 404);
  if (typeof comprado !== 'boolean') return c.json({ erro: 'Diga se foi comprado.' }, 400);
  if (!(await marcarComprado(c.var.db, id, comprado))) return c.json({ erro: 'Item não encontrado.' }, 404);
  return c.body(null, 204);
});

integracao.get('/domingo', async (c) => {
  const db = c.var.db;
  const d = await lerDomingo(db, await segundaDoDomingo(db, c.env.FUSO ?? FUSO_PADRAO, new Date()));
  const feitos = d.passos.filter((p) => p.feitoEm).length;
  const atual = passoDaVez(d.passos);
  const corpo: DomingoIntegracao = {
    segunda: d.segunda, status: d.status,
    emPreparo: d.status === 'aprovada' && d.passos.some((p) => p.inicioEm || p.feitoEm),
    feitos, total: d.passos.length,
    agora: atual ? { receita: atual.receita, texto: atual.texto, equipamento: NOMES_EQUIPAMENTO[atual.equipamento] } : null,
    timers: d.passos.filter((p) => p.inicioEm && !p.feitoEm && p.fimEm)
      .map((p) => ({ equipamento: NOMES_EQUIPAMENTO[p.equipamento], receita: p.receita, fimEm: p.fimEm! })),
    porcoes: d.porcoes.reduce((s, p) => s + p.quantidade, 0),
    domingoFeitoEm: d.domingoFeitoEm,
  };
  return c.json(corpo);
});

