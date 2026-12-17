/**
 * Sugestões do Gemini: a semana inteira, o pedido livre, trocas de uma refeição e receitas novas.
 * A resposta vem em JSON e passa pelas mesmas regras de comum/regras.ts; se violar, o Gemini
 * recebe os problemas e tenta de novo (no máximo 2 vezes) antes de qualquer coisa ser mostrada.
 */
import { eq } from 'drizzle-orm';
import { somaDias } from '../../comum/datas.js';
import {
  celulasFaltando, errosNovos, lactoseMinima, lactoseValida, normaliza, proteinasDaRefeicao, repetidosDaSemanaAnterior,
  validarSemana, type RefeicaoDaRegra,
} from '../../comum/regras.js';
import {
  DIAS, MOMENTOS, NOMES_DIA, PESSOAS,
  type Alternativa, type Dia, type Ingrediente, type Momento, type Pessoa, type Proposta, type Receita, type ReceitaNova,
  type RefeicaoNova, type Semana, type Sugestao,
} from '../../comum/tipos.js';
import type { Ambiente } from './acesso.js';
import { Invalido, criarReceita, lerReceitaNova, listarIngredientes, listarReceitas } from './cardapio.js';
import { emPedacos, type Db } from './db/index.js';
import { listarEstoque } from './estoque.js';
import { propostas, refeicoes, semanas } from './db/schema.js';
import { lerSemana, publica } from './semana.js';

/** Falha ao falar com o Gemini ou resposta que não serve: vira 502/503 com a mensagem. */
export class ErroIa extends Error {
  constructor(mensagem: string, readonly status: 502 | 503 = 502) { super(mensagem); }
}

export interface PedidoIa { sistema: string; texto: string }
export type ChamaGemini = (p: PedidoIa) => Promise<string>;

/** Tentativas extras quando a resposta viola as regras. */
export const NOVAS_TENTATIVAS = 2;

const URL_API = 'https://generativelanguage.googleapis.com/v1beta';

/** O cliente do Gemini do ambiente: o falso nos testes, o de verdade com a chave. */
export function geminiDe(env: Ambiente): ChamaGemini {
  if (env.IA_FALSA) return env.IA_FALSA;
  const chave = env.GEMINI_API_KEY?.trim();
  const modelo = env.GEMINI_MODELO?.trim();
  if (!chave || !modelo) throw new ErroIa('A IA não está configurada: falta o secret GEMINI_API_KEY (veja o README).', 503);
  return async ({ sistema, texto }) => {
    let r: Response;
    try {
      r = await fetch(`${URL_API}/models/${encodeURIComponent(modelo)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': chave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sistema }] },
          contents: [{ role: 'user', parts: [{ text: texto }] }],
          // Os Gemini 4 ignoram temperature (ou recusam fora da faixa): fica o padrão do modelo.
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
    } catch {
      throw new ErroIa('Não deu para falar com o Gemini. Tente de novo.');
    }
    if (!r.ok) {
      const corpo = await r.text();
      console.error('Gemini', r.status, corpo.slice(0, 500));
      // A mensagem do Google ajuda a saber o que mudar (modelo descontinuado, campo recusado...).
      let motivo = '';
      try { motivo = String((JSON.parse(corpo) as { error?: { message?: unknown } }).error?.message ?? '').slice(0, 200); } catch { /* sem JSON */ }
      const doGoogle = motivo ? ` O Google disse: "${motivo}"` : '';
      if (r.status === 400 || r.status === 404) throw new ErroIa(`O Gemini recusou o pedido (${r.status}). Confira o modelo "${modelo}" em GEMINI_MODELO.${doGoogle}`);
      if (r.status === 401 || r.status === 403) throw new ErroIa(`O Gemini recusou a chave GEMINI_API_KEY.${doGoogle}`, 503);
      if (r.status === 429) throw new ErroIa('O Gemini está sem cota agora. Tente daqui a pouco.');
      throw new ErroIa(`O Gemini respondeu com erro (${r.status}). Tente de novo.`);
    }
    const dados = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const textoResposta = dados.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!textoResposta) throw new ErroIa('O Gemini não respondeu nada. Tente de novo.');
    return textoResposta;
  };
}

/** Modelos que a chave enxerga e que geram texto (para escolher GEMINI_MODELO). */
export async function listarModelos(env: Ambiente): Promise<string[]> {
  const chave = env.GEMINI_API_KEY?.trim();
  if (!chave) throw new ErroIa('Falta o secret GEMINI_API_KEY (veja o README).', 503);
  const r = await fetch(`${URL_API}/models?pageSize=200`, { headers: { 'x-goog-api-key': chave } });
  if (!r.ok) throw new ErroIa(`O Gemini respondeu com erro (${r.status}).`);
  const dados = (await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  return (dados.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, '')).sort();
}

/* ---------- o que vai para o Gemini ---------- */

const REGRAS = `Você monta o cardápio de segunda a sexta de Rodnei e Erika, um casal que cozinha tudo no domingo e congela.
Regras (todas obrigatórias):
- Cada dia tem almoço e janta. Cada refeição é para "ambos", ou uma para "rodnei" e outra para "erika" na mesma célula.
- Almoço é "comida": arroz (base de papel carboidrato) + feijão ou lentilha (base de papel leguminosa) + UMA proteína + legume + salada.
  Com prato pronto (tipo "prato") em receitaId, os acompanhamentos são carboidrato + leguminosa + salada (o prato já traz proteína e legume).
  Sem prato (receitaId null), os acompanhamentos são carboidrato + leguminosa + uma base proteina + uma base legume + salada.
- Janta é lanche (tipo "lanche") em receitaId, sem acompanhamentos (no máximo uma salada).
- Nunca use receita com ingrediente bloqueado (fígado, beterraba). Use só ids da lista de receitas.
- Lactose: cada receita é "sem", "troca" ou "contem". Respeite o limite de refeições "contem" por semana de cada pessoa (Erika sem limite).
- Até 1 doce por semana, em doceReceitaId (tipo "doce"), ou null.
- A mesma proteína (ingrediente do açougue) em no máximo 3 refeições da semana.
- O mesmo prato ou lanche não se repete da semana passada, a não ser que esteja fixado.
- Prefira ingredientes simples e as favoritas; varie; aproveite o que já está no congelador.
- Refeições fixadas não mudam.
Responda só com JSON.`;

const FORMATO_SEMANA = `Formato da resposta:
{"explicacao": "uma ou duas frases em português para o casal",
 "refeicoes": [{"dia": 1, "momento": "almoco", "pessoa": "ambos", "receitaId": 12, "acompanhamentos": [1, 2, 31]}, ...],
 "doceReceitaId": 29,
 "receitasNovas": [ /* opcional, no máximo 2, só se o pedido pedir algo que não existe no banco */
   {"nome": "...", "tipo": "prato|lanche|doce|base|salada", "refeicao": "almoco|janta|ambos|sobremesa", "lactose": "sem|troca|contem",
    "congela": "sim|nao|parcial", "finalizacao": "Micro-ondas", "motivo": "por que sugerir",
    "itens": [{"ingrediente": "nome exato da lista de ingredientes", "quantidade": 120, "unidade": "g|ml|un|dente|fatia"}],
    "passos": [{"texto": "...", "equipamento": "pressao|airfryer|fogao|forno|nenhum", "minutos": 10, "podeParalelo": false}]}]}
Receitas novas não entram no cardápio: elas vão para aprovação. Quantidades são por porção (uma pessoa, uma refeição).
Responda as 10 células (dias 1 a 5, almoço e janta), menos as fixadas.`;

const resumoReceita = (r: Receita) => ({
  id: r.id, nome: r.nome, tipo: r.tipo, refeicao: r.refeicao, lactose: r.lactose, papel: r.papel ?? undefined,
  favorita: r.favorita || undefined, congela: r.congela,
  proteinas: [...proteinasDaRefeicao([r]).values()],
});

const nomeDaRefeicao = (r: RefeicaoDaRegra, porId: Map<number, Receita>) =>
  [r.receitaId, ...r.acompanhamentos].filter((id): id is number => id !== null).map((id) => porId.get(id)?.nome ?? `#${id}`).join(' + ');

interface Contexto {
  semana: Semana & { id: number | null };
  ativas: Receita[];
  todas: Receita[];
  ingredientes: Ingrediente[];
  anterior: RefeicaoDaRegra[];
  textoBase: string;
}

async function contexto(db: Db, segunda: string): Promise<Contexto> {
  const [semana, ativas, ingredientes, passada, retrasada, estoque] = await Promise.all([
    lerSemana(db, segunda), listarReceitas(db).then((l) => l.filter((r) => !r.nova)), listarIngredientes(db),
    lerSemana(db, somaDias(segunda, -7)), lerSemana(db, somaDias(segunda, -14)),
    listarEstoque(db).then((l) => l.filter((x) => x.local === 'congelador')),
  ]);
  const noCongelador = estoque.map((l) => `${l.nome} (id ${l.receitaId}): ${l.quantidade} ${l.unidade}${l.venceEm ? `, vence ${l.venceEm}` : ''}`);
  const todas = [...new Map([...ativas, ...semana.receitas, ...passada.receitas, ...retrasada.receitas].map((r) => [r.id, r])).values()];
  const porId = new Map(todas.map((r) => [r.id, r]));
  const historico = (s: Semana) => s.refeicoes.map((r) => `${NOMES_DIA[r.dia]} ${r.momento} (${r.pessoa}): ${nomeDaRefeicao(r, porId)}`);
  const fixadas = semana.refeicoes.filter((r) => r.fixada)
    .map(({ dia, momento, pessoa, receitaId, acompanhamentos }) => ({ dia, momento, pessoa, receitaId, acompanhamentos }));
  const textoBase = [
    `Semana que começa na segunda ${segunda}.`,
    `Limite de refeições "contem" por semana: ${JSON.stringify(semana.limites)} (null = sem limite).`,
    `Receitas (use só estes ids): ${JSON.stringify(ativas.filter((r) => !r.itens.some((i) => i.bloqueado)).map(resumoReceita))}`,
    `Ingredientes que existem (para receitas novas): ${ingredientes.filter((i) => !i.bloqueado).map((i) => i.nome).join('; ')}`,
    `Bloqueados (nunca): ${ingredientes.filter((i) => i.bloqueado).map((i) => i.nome).join('; ') || 'nenhum'}`,
    `Congelador (use primeiro o que vence antes; o que já tem não precisa ser cozinhado de novo): ${noCongelador.join('; ') || 'vazio'}`,
    `Refeições fixadas (não mudam): ${fixadas.length ? JSON.stringify(fixadas) : 'nenhuma'}`,
    `Semana passada: ${historico(passada).join('; ') || 'sem registro'}`,
    `Semana retrasada: ${historico(retrasada).join('; ') || 'sem registro'}`,
  ].join('\n');
  return { semana, ativas, todas, ingredientes, anterior: passada.refeicoes, textoBase };
}

/* ---------- leitura e conferência da resposta ---------- */

function lerJson(texto: string): Record<string, unknown> {
  const limpo = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  try {
    const v: unknown = JSON.parse(limpo);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch { /* cai no erro abaixo */ }
  throw new Invalido('a resposta não é um objeto JSON válido');
}

function lerRefeicoes(v: unknown): { lidas: RefeicaoNova[]; problemas: string[] } {
  const problemas: string[] = [];
  const lidas: RefeicaoNova[] = [];
  if (!Array.isArray(v)) return { lidas, problemas: ['"refeicoes" precisa ser uma lista'] };
  for (const x of v as Record<string, unknown>[]) {
    const dia = Number(x?.dia) as Dia;
    const momento = x?.momento as Momento;
    const pessoa = (x?.pessoa ?? 'ambos') as Pessoa;
    const receitaId = x?.receitaId === null || x?.receitaId === undefined ? null : Number(x.receitaId);
    const acomp = Array.isArray(x?.acompanhamentos) ? (x.acompanhamentos as unknown[]).map(Number) : [];
    if (!DIAS.includes(dia) || !MOMENTOS.includes(momento) || !PESSOAS.includes(pessoa)
      || (receitaId !== null && !Number.isInteger(receitaId)) || !acomp.every(Number.isInteger)) {
      problemas.push(`refeição com formato inválido: ${JSON.stringify(x).slice(0, 120)}`);
      continue;
    }
    lidas.push({ dia, momento, pessoa, receitaId, acompanhamentos: [...new Set(acomp)] });
  }
  return { lidas, problemas };
}

/** Problemas de ids: receita que não existe, arquivada ou bloqueada. */
function idsInvalidos(refs: RefeicaoNova[], doce: number | null, ativas: Map<number, Receita>): string[] {
  const ids = [...refs.flatMap((r) => [r.receitaId, ...r.acompanhamentos]), doce].filter((x): x is number => x !== null);
  return [...new Set(ids)].filter((id) => !ativas.has(id) || ativas.get(id)!.itens.some((i) => i.bloqueado))
    .map((id) => `a receita ${id} não existe na lista ou está bloqueada`);
}

/** Uma receita nova proposta pela IA, já no formato do banco. Prazo de congelamento fica vazio: não se inventa prazo. */
function lerProposta(x: unknown, ingredientes: Ingrediente[]): { receita: ReceitaNova; motivo: string | null } | null {
  const c = (x ?? {}) as Record<string, unknown>;
  const porNome = new Map(ingredientes.map((i) => [normaliza(i.nome), i]));
  if (!Array.isArray(c.itens)) return null;
  const usados: Ingrediente[] = [];
  const itens = [];
  for (const it of c.itens as Record<string, unknown>[]) {
    const ing = typeof it?.ingrediente === 'string' ? porNome.get(normaliza(it.ingrediente)) : undefined;
    if (!ing || ing.bloqueado) return null;
    usados.push(ing);
    itens.push({ ingredienteId: ing.id, quantidade: typeof it.quantidade === 'number' ? it.quantidade : null, unidade: typeof it.unidade === 'string' ? it.unidade : null });
  }
  try {
    const receita = lerReceitaNova({ ...c, itens, prazoMeses: null, congelaNota: null, favorita: false, passos: c.passos ?? [] });
    // A etiqueta nunca mais leve que os ingredientes: sobe se precisar.
    if (!lactoseValida(receita.lactose, usados)) receita.lactose = lactoseMinima(usados);
    return { receita, motivo: typeof c.motivo === 'string' ? c.motivo.slice(0, 200) : null };
  } catch {
    return null;
  }
}

/** Pergunta, confere e, se violar as regras, pergunta de novo com os problemas. */
type Conferido<T> = { valor: T; problemas?: undefined } | { valor?: undefined; problemas: string[] };

async function perguntarAteValer<T>(
  gemini: ChamaGemini, pedido: PedidoIa, conferir: (resposta: Record<string, unknown>) => Conferido<T>,
): Promise<T> {
  let texto = pedido.texto;
  let ultimos: string[] = [];
  for (let tentativa = 0; tentativa <= NOVAS_TENTATIVAS; tentativa++) {
    const resposta = await gemini({ sistema: pedido.sistema, texto });
    let r: Conferido<T>;
    try { r = conferir(lerJson(resposta)); } catch (e) { r = { problemas: [(e as Error).message] }; }
    if (!r.problemas) return r.valor as T;
    ultimos = r.problemas;
    texto = `${pedido.texto}\n\nSua resposta anterior não serviu, porque:\n- ${r.problemas.slice(0, 12).join('\n- ')}\nCorrija e responda de novo, inteira.`;
  }
  console.error('IA sem resposta válida:', ultimos);
  throw new ErroIa(`A IA não conseguiu montar uma resposta dentro das regras (${ultimos[0] ?? 'resposta inválida'}). Tente de novo ou ajuste o pedido.`);
}

/* ---------- semana inteira e pedido livre ---------- */

export async function sugerirSemana(db: Db, gemini: ChamaGemini, segunda: string, pedidoLivre: string | null): Promise<Sugestao> {
  const ctx = await contexto(db, segunda);
  if (ctx.semana.status !== 'rascunho') throw new Invalido('O cardápio desta semana já foi aprovado. Reabra para mudar.');
  const ativas = new Map(ctx.ativas.map((r) => [r.id, r]));
  const fixadas = ctx.semana.refeicoes.filter((r) => r.fixada);
  const celulaFixa = (r: { dia: number; momento: string }) => fixadas.some((f) => f.dia === r.dia && f.momento === r.momento);

  const pedido: PedidoIa = {
    sistema: REGRAS,
    texto: `${ctx.textoBase}\n\n${pedidoLivre ? `Pedido do casal para esta semana: "${pedidoLivre}"\n\n` : ''}${FORMATO_SEMANA}`,
  };
  const resultado = await perguntarAteValer(gemini, pedido, (j) => {
    const { lidas, problemas } = lerRefeicoes(j.refeicoes);
    const doce = j.doceReceitaId === null || j.doceReceitaId === undefined ? null : Number(j.doceReceitaId);
    if (doce !== null && !Number.isInteger(doce)) problemas.push('doceReceitaId inválido');
    const novas = lidas.filter((r) => !celulaFixa(r));
    problemas.push(...idsInvalidos(novas, doce, ativas));
    const refs: (RefeicaoDaRegra & { fixada?: boolean })[] = [...fixadas, ...novas];
    if (!problemas.length) {
      const entrada = { refeicoes: refs, doceReceitaId: doce, receitas: ctx.todas, limites: ctx.semana.limites };
      for (const c of celulasFaltando(refs)) problemas.push(`faltou ${NOMES_DIA[c.dia]} ${c.momento} para os dois`);
      problemas.push(...validarSemana(entrada).filter((p) => p.gravidade === 'erro').map((p) => p.mensagem));
      problemas.push(...repetidosDaSemanaAnterior(refs, ctx.anterior, ctx.todas).map((p) => p.mensagem));
    }
    if (problemas.length) return { problemas };
    const explicacao = typeof j.explicacao === 'string' ? j.explicacao.slice(0, 400) : '';
    const props = (Array.isArray(j.receitasNovas) ? j.receitasNovas : []).slice(0, 2)
      .map((x) => lerProposta(x, ctx.ingredientes)).filter((x): x is NonNullable<typeof x> => !!x);
    return { valor: { novas, doce, explicacao, props } };
  });

  const semanaId = ctx.semana.id ?? (await db.insert(semanas).values({ segunda }).returning({ id: semanas.id }))[0]!.id;
  const linhas = resultado.novas.map((r) => ({
    semanaId, dia: r.dia, momento: r.momento, pessoa: r.pessoa, receitaId: r.receitaId, acompanhamentos: JSON.stringify(r.acompanhamentos),
  }));
  await db.batch([
    db.delete(refeicoes).where(eq(refeicoes.semanaId, semanaId)),
    ...emPedacos([...fixadas.map((f) => ({
      semanaId, dia: f.dia, momento: f.momento, pessoa: f.pessoa, receitaId: f.receitaId,
      acompanhamentos: JSON.stringify(f.acompanhamentos), fixada: true, comidaEm: f.comidaEm,
    })), ...linhas.map((l) => ({ ...l, fixada: false, comidaEm: null }))], refeicoes).map((p) => db.insert(refeicoes).values(p)),
    db.update(semanas).set({ doceReceitaId: resultado.doce }).where(eq(semanas.id, semanaId)),
    ...resultado.props.map((p) => db.insert(propostas).values({ dados: JSON.stringify(p.receita), motivo: p.motivo })),
  ]);
  return { semana: publica(await lerSemana(db, segunda)), explicacao: resultado.explicacao, propostas: resultado.props.length };
}

/* ---------- trocar uma refeição ---------- */

export async function sugerirAlternativas(
  db: Db, gemini: ChamaGemini, segunda: string, celula: { dia: Dia; momento: Momento; pessoa: Pessoa },
): Promise<Alternativa[]> {
  const ctx = await contexto(db, segunda);
  const ativas = new Map(ctx.ativas.map((r) => [r.id, r]));
  const porId = new Map(ctx.todas.map((r) => [r.id, r]));
  const daCelula = ctx.semana.refeicoes.filter((r) => r.dia === celula.dia && r.momento === celula.momento);
  const atual = daCelula.find((r) => r.pessoa === celula.pessoa) ?? daCelula.find((r) => r.pessoa === 'ambos');
  const resto = ctx.semana.refeicoes.filter((r) => !(r.dia === celula.dia && r.momento === celula.momento));
  // Como em salvarRefeicao: para uma pessoa só, a outra fica com o que tinha.
  const outrasDaCelula: RefeicaoDaRegra[] = [];
  if (celula.pessoa !== 'ambos') {
    const outra = celula.pessoa === 'rodnei' ? 'erika' : 'rodnei';
    const fica = daCelula.find((r) => r.pessoa === outra) ?? daCelula.find((r) => r.pessoa === 'ambos');
    if (fica) outrasDaCelula.push({ ...fica, pessoa: outra });
  }
  const base = { doceReceitaId: ctx.semana.doceReceitaId, receitas: ctx.todas, limites: ctx.semana.limites };
  const antes = validarSemana({ ...base, refeicoes: ctx.semana.refeicoes });

  const pedido: PedidoIa = {
    sistema: REGRAS,
    texto: `${ctx.textoBase}\n\nResto da semana: ${resto.map((r) => `${NOMES_DIA[r.dia]} ${r.momento} (${r.pessoa}): ${nomeDaRefeicao(r, porId)}`).join('; ') || 'vazio'}\n`
      + `Sugira 3 opções diferentes para ${NOMES_DIA[celula.dia]}, ${celula.momento}, pessoa "${celula.pessoa}"`
      + `${atual ? `, no lugar de ${nomeDaRefeicao(atual, porId)}` : ''}. Cada opção tem que caber nas regras junto com o resto da semana.\n`
      + `Formato: {"opcoes": [{"receitaId": 12, "acompanhamentos": [1, 2, 31], "motivo": "frase curta"}]}`,
  };
  return perguntarAteValer(gemini, pedido, (j) => {
    if (!Array.isArray(j.opcoes)) return { problemas: ['"opcoes" precisa ser uma lista'] };
    const problemas: string[] = [];
    const boas: Alternativa[] = [];
    for (const o of j.opcoes as Record<string, unknown>[]) {
      const { lidas, problemas: p } = lerRefeicoes([{ ...o, dia: celula.dia, momento: celula.momento, pessoa: celula.pessoa }]);
      const r = lidas[0];
      if (!r) { problemas.push(...p); continue; }
      const ids = idsInvalidos([r], null, ativas);
      if (ids.length) { problemas.push(...ids); continue; }
      const depois = [...resto, ...outrasDaCelula, r];
      const novos = errosNovos(antes, validarSemana({ ...base, refeicoes: depois }));
      const repetido = repetidosDaSemanaAnterior([r], ctx.anterior, ctx.todas);
      if (novos.length || repetido.length) { problemas.push(...[...novos, ...repetido].map((x) => x.mensagem)); continue; }
      if (boas.some((b) => b.refeicao.receitaId === r.receitaId && b.refeicao.acompanhamentos.join() === r.acompanhamentos.join())) continue;
      if (atual && atual.receitaId === r.receitaId && atual.acompanhamentos.join() === r.acompanhamentos.join()) continue;
      boas.push({ refeicao: r, motivo: typeof o.motivo === 'string' ? o.motivo.slice(0, 160) : '' });
    }
    return boas.length ? { valor: boas.slice(0, 3) } : { problemas: problemas.length ? problemas : ['nenhuma opção nova'] };
  });
}

/* ---------- receitas propostas ---------- */

export async function listarPropostas(db: Db): Promise<Proposta[]> {
  const linhas = await db.select().from(propostas).orderBy(propostas.id);
  return linhas.map((l) => ({ id: l.id, receita: JSON.parse(l.dados) as ReceitaNova, motivo: l.motivo }));
}

/** Aprovar cria a receita (com as validações de sempre) e tira da fila. */
export async function aprovarProposta(db: Db, id: number): Promise<Receita | null> {
  const [p] = await db.select().from(propostas).where(eq(propostas.id, id));
  if (!p) return null;
  const receita = await criarReceita(db, lerReceitaNova(JSON.parse(p.dados)));
  await db.delete(propostas).where(eq(propostas.id, id));
  return receita;
}

export async function recusarProposta(db: Db, id: number): Promise<boolean> {
  return (await db.delete(propostas).where(eq(propostas.id, id)).returning({ id: propostas.id })).length > 0;
}

