import { isNotNull, sql } from 'drizzle-orm';
import { normaliza } from '../../comum/regras.js';
import { criarReceita } from './cardapio.js';
import type { Config } from './config.js';
import type { Db } from './db/index.js';
import { ingredientes, moradores, receitas } from './db/schema.js';
import { INGREDIENTES } from './dados/ingredientes.js';
import { RECEITAS } from './dados/receitas.js';

/** Limite inicial de refeições "contém lactose" por semana. Depois de criado, vale o do banco. */
const LIMITE_INICIAL: Record<string, number> = { rodnei: 1 };

/**
 * Cria ou atualiza os moradores do .env e cria os ingredientes e receitas iniciais que ainda
 * não existem. O que os dois mudaram pela tela fica como está: a semente só acrescenta.
 */
export async function semear(db: Db, config: Config): Promise<void> {
  for (const m of config.moradores) {
    await db.insert(moradores).values({ ...m, limiteLactose: LIMITE_INICIAL[m.id] ?? null }).onConflictDoUpdate({
      target: moradores.id,
      set: { nome: sql`excluded.nome`, email: sql`excluded.email` },
    });
  }

  await db.insert(ingredientes)
    .values(INGREDIENTES.map((i) => ({ ...i, nomeBusca: normaliza(i.nome), bloqueado: i.bloqueado ?? false })))
    .onConflictDoNothing();
  const ids = new Map((await db.select({ id: ingredientes.id, chave: ingredientes.chave }).from(ingredientes)
    .where(isNotNull(ingredientes.chave))).map((r) => [r.chave!, r.id]));

  const jaTem = new Set((await db.select({ chave: receitas.chave }).from(receitas)
    .where(isNotNull(receitas.chave))).map((r) => r.chave));
  for (const r of RECEITAS) {
    if (jaTem.has(r.chave)) continue;
    const itens = r.itens.map((c) => {
      const id = ids.get(c);
      if (id === undefined) throw new Error(`Semente: ingrediente "${c}" da receita "${r.chave}" não existe.`);
      return { ingredienteId: id, quantidade: null, unidade: null };
    });
    await criarReceita(db, {
      nome: r.nome, tipo: r.tipo, refeicao: r.refeicao, lactose: r.lactose, congela: r.congela,
      congelaNota: r.congelaNota ?? null, prazoMeses: r.prazoMeses ?? null, finalizacao: r.finalizacao,
      favorita: false, itens,
    }, r.chave);
  }
}
