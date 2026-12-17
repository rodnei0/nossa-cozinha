/**
 * Regras do cardápio que valem no servidor e na tela.
 * Funções puras: testes em worker/test/regras.test.ts e worker/test/semana-regras.test.ts.
 */
import {
  DIAS, LACTOSES, MOMENTOS, MORADORES, NOMES_DIA, NOMES_MOMENTO, NOMES_PESSOA,
  type Dia, type Lactose, type Loja, type Momento, type Morador, type Pessoa, type Receita, type RefeicaoNova, type Secao,
} from './tipos.js';

const peso = (l: Lactose) => LACTOSES.indexOf(l);

/**
 * A etiqueta mínima de uma receita é a do ingrediente mais pesado.
 * Ex.: strogonoff leva creme de leite ("troca"), então é pelo menos "troca".
 */
export function lactoseMinima(itens: { lactose: Lactose }[]): Lactose {
  return itens.reduce<Lactose>((max, i) => (peso(i.lactose) > peso(max) ? i.lactose : max), 'sem');
}

/**
 * A etiqueta escolhida pode ser mais pesada que a mínima (a pizza da semana usa queijo comum,
 * embora exista muçarela zero lactose), nunca mais leve.
 */
export function lactoseValida(escolhida: Lactose, itens: { lactose: Lactose }[]): boolean {
  return peso(escolhida) >= peso(lactoseMinima(itens));
}

/**
 * Quantas refeições "contém lactose" a pessoa ainda pode ter na semana.
 * null = sem limite (Erika). Nunca negativo.
 */
export function lactoseRestante(limite: number | null, contemNaSemana: number): number | null {
  if (limite === null) return null;
  return Math.max(0, limite - contemNaSemana);
}

/** Tira acentos e caixa, para comparar e buscar nomes ("Abóbora" = "abobora"). */
export function normaliza(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/* ---------- semana ---------- */

/** No máximo quantas refeições da semana podem ter a mesma proteína. */
export const MAX_MESMA_PROTEINA = 3;
/** Doces por semana. */
export const MAX_DOCES = 1;
/** Porções individuais de um doce na semana (uma por dia útil, para os dois). */
export const PORCOES_DOCE = 10;

/** Receita como as regras precisam: tipo, refeição, lactose, papel e ingredientes (com seção e bloqueio). */
export type ReceitaDaRegra = Pick<Receita, 'id' | 'nome' | 'tipo' | 'refeicao' | 'lactose' | 'papel' | 'arquivada'> & {
  itens: Pick<Receita['itens'][number], 'ingredienteId' | 'nome' | 'secao' | 'bloqueado' | 'lactose' | 'quantidade' | 'unidade'>[];
};

export type RefeicaoDaRegra = Pick<RefeicaoNova, 'dia' | 'momento' | 'pessoa' | 'receitaId' | 'acompanhamentos'>;

export interface EntradaDaSemana {
  refeicoes: RefeicaoDaRegra[];
  doceReceitaId: number | null;
  receitas: ReceitaDaRegra[];
  limites: Record<Morador, number | null>;
}

export interface Problema {
  /** Identifica o problema para comparar antes e depois de uma mudança. */
  chave: string;
  gravidade: 'erro' | 'aviso';
  mensagem: string;
  dia?: Dia;
  momento?: Momento;
}

const nomeDaCelula = (r: { dia: Dia; momento: Momento; pessoa?: Pessoa }) =>
  `${NOMES_DIA[r.dia]}, ${NOMES_MOMENTO[r.momento].toLowerCase()}${r.pessoa && r.pessoa !== 'ambos' ? ` (${NOMES_PESSOA[r.pessoa]})` : ''}`;

/** As receitas de uma refeição: o prato ou lanche e os acompanhamentos. */
export function receitasDaRefeicao(r: RefeicaoDaRegra, porId: Map<number, ReceitaDaRegra>): ReceitaDaRegra[] {
  return [r.receitaId, ...r.acompanhamentos].filter((id): id is number => id !== null)
    .map((id) => porId.get(id)).filter((x): x is ReceitaDaRegra => !!x);
}

/** A etiqueta da refeição é a da receita mais pesada dela. */
export function lactoseDaRefeicao(receitas: { lactose: Lactose }[]): Lactose {
  return lactoseMinima(receitas);
}

/** Quem come a refeição. */
export const quemCome = (p: Pessoa): Morador[] => (p === 'ambos' ? [...MORADORES] : [p]);

/** Proteínas de uma refeição: os ingredientes do açougue das receitas dela, sem repetir. */
export function proteinasDaRefeicao(receitas: ReceitaDaRegra[]): Map<number, string> {
  const m = new Map<number, string>();
  for (const r of receitas) for (const i of r.itens) if (i.secao === 'acougue') m.set(i.ingredienteId, i.nome);
  return m;
}

/** Refeições "contém lactose" de cada morador na semana. */
export function lactoseNaSemana(e: Pick<EntradaDaSemana, 'refeicoes' | 'receitas'>): Record<Morador, number> {
  const porId = new Map(e.receitas.map((r) => [r.id, r]));
  const conta: Record<Morador, number> = { rodnei: 0, erika: 0 };
  for (const r of e.refeicoes) {
    if (lactoseDaRefeicao(receitasDaRefeicao(r, porId)) !== 'contem') continue;
    for (const m of quemCome(r.pessoa)) conta[m]++;
  }
  return conta;
}

/** O prato pode ser o principal do almoço (ou o lanche da janta)? */
export function servePara(momento: Momento, r: Pick<ReceitaDaRegra, 'tipo' | 'refeicao'>): boolean {
  if (momento === 'janta') return r.tipo === 'lanche';
  return r.tipo === 'prato' && (r.refeicao === 'almoco' || r.refeicao === 'ambos');
}

/** Pode ir como acompanhamento do almoço: bases e saladas. */
export const acompanha = (r: Pick<ReceitaDaRegra, 'tipo'>): boolean => r.tipo === 'base' || r.tipo === 'salada';

/** Confere a composição de uma refeição. Devolve as mensagens do que falta ou sobra. */
function problemasDaComposicao(r: RefeicaoDaRegra, porId: Map<number, ReceitaDaRegra>): string[] {
  const principal = r.receitaId !== null ? porId.get(r.receitaId) : undefined;
  const acomp = r.acompanhamentos.map((id) => porId.get(id)).filter((x): x is ReceitaDaRegra => !!x);
  const msgs: string[] = [];
  if (r.momento === 'janta') {
    if (!principal) msgs.push('a janta precisa de um lanche');
    else if (!servePara('janta', principal)) msgs.push(`a janta é lanche, e "${principal.nome}" não é`);
    if (acomp.some((a) => a.tipo !== 'salada')) msgs.push('na janta, só salada como acompanhamento');
    return msgs;
  }
  if (principal && !servePara('almoco', principal)) msgs.push(`"${principal.nome}" não é prato de almoço`);
  const fora = acomp.find((a) => !acompanha(a));
  if (fora) msgs.push(`"${fora.nome}" não é acompanhamento`);
  const papel = (p: string) => acomp.filter((a) => a.tipo === 'base' && a.papel === p).length;
  if (papel('carboidrato') === 0) msgs.push('falta o arroz (carboidrato)');
  if (papel('leguminosa') === 0) msgs.push('falta o feijão (leguminosa)');
  if (!acomp.some((a) => a.tipo === 'salada')) msgs.push('falta a salada');
  const proteinas = (principal ? 1 : 0) + papel('proteina');
  if (proteinas === 0) msgs.push('falta a proteína');
  if (proteinas > 1) msgs.push('é uma proteína só por almoço');
  // Prato pronto já traz proteína e legume; montado com bases, precisa do legume.
  if (!principal && papel('legume') === 0) msgs.push('falta o legume');
  return msgs;
}

/**
 * Todas as regras da semana (docs/especificacao.md): almoço "comida", janta lanche, bloqueados nunca,
 * limite de lactose por morador, até 1 doce e a mesma proteína no máximo 3 vezes.
 * "erro" impede salvar a mudança que o causou e aprovar; "aviso" só informa.
 */
export function validarSemana(e: EntradaDaSemana): Problema[] {
  const porId = new Map(e.receitas.map((r) => [r.id, r]));
  const problemas: Problema[] = [];
  const erro = (chave: string, mensagem: string, onde?: { dia: Dia; momento: Momento }) =>
    problemas.push({ chave, gravidade: 'erro', mensagem, ...(onde ? { dia: onde.dia, momento: onde.momento } : {}) });

  // Células: uma "ambos" ou uma de cada pessoa.
  for (const d of DIAS) for (const m of MOMENTOS) {
    const aqui = e.refeicoes.filter((r) => r.dia === d && r.momento === m);
    if (aqui.some((r) => r.pessoa === 'ambos') && aqui.length > 1) {
      erro(`celula:${d}:${m}`, `${nomeDaCelula({ dia: d, momento: m })}: está para os dois e para uma pessoa ao mesmo tempo.`, { dia: d, momento: m });
    }
  }

  for (const r of e.refeicoes) {
    const onde = { dia: r.dia, momento: r.momento };
    const celula = nomeDaCelula(r);
    for (const id of [r.receitaId, ...r.acompanhamentos]) {
      if (id === null) continue;
      const rec = porId.get(id);
      if (!rec || rec.arquivada) { erro(`sumiu:${r.dia}:${r.momento}:${r.pessoa}:${id}`, `${celula}: uma receita foi arquivada; escolha outra.`, onde); continue; }
      const bloq = rec.itens.find((i) => i.bloqueado);
      if (bloq) erro(`bloqueado:${r.dia}:${r.momento}:${r.pessoa}:${id}`, `${celula}: "${rec.nome}" leva ${bloq.nome}, que está bloqueado.`, onde);
    }
    for (const msg of problemasDaComposicao(r, porId)) {
      erro(`composicao:${r.dia}:${r.momento}:${r.pessoa}:${msg}`, `${celula}: ${msg}.`, onde);
    }
  }

  // Lactose: passar do limite é erro; chegar nele, aviso.
  const lactose = lactoseNaSemana(e);
  for (const m of MORADORES) {
    const limite = e.limites[m];
    if (limite === null) continue;
    const nome = NOMES_PESSOA[m];
    if (lactose[m] > limite) {
      erro(`lactose:${m}`, `${nome} passou do limite de lactose: ${lactose[m]} refeições "contém lactose" (limite ${limite} por semana).`);
    } else if (lactose[m] === limite && limite > 0) {
      problemas.push({ chave: `lactose-limite:${m}`, gravidade: 'aviso', mensagem: `${nome} está no limite de lactose da semana (${limite} de ${limite}). No dia, lembrar da lactase.` });
    }
  }

  // Doce: no campo próprio, e nenhum doce na grade.
  const doce = e.doceReceitaId !== null ? porId.get(e.doceReceitaId) : undefined;
  if (e.doceReceitaId !== null && (!doce || doce.arquivada)) erro('doce:sumiu', 'O doce da semana foi arquivado; escolha outro.');
  else if (doce && doce.tipo !== 'doce') erro('doce:tipo', `"${doce.nome}" não é doce.`);
  else if (doce?.itens.some((i) => i.bloqueado)) erro('doce:bloqueado', `"${doce.nome}" leva um ingrediente bloqueado.`);
  const docesNaGrade = e.refeicoes.flatMap((r) => receitasDaRefeicao(r, porId)).filter((r) => r.tipo === 'doce').length;
  if ((doce ? 1 : 0) + docesNaGrade > MAX_DOCES) erro('doce:muitos', `No máximo ${MAX_DOCES} doce por semana.`);

  // Variedade: cada proteína em até 3 refeições.
  const usos = new Map<number, { nome: string; vezes: number }>();
  for (const r of e.refeicoes) {
    for (const [id, nome] of proteinasDaRefeicao(receitasDaRefeicao(r, porId))) {
      const u = usos.get(id) ?? { nome, vezes: 0 };
      u.vezes++;
      usos.set(id, u);
    }
  }
  for (const [id, u] of usos) {
    if (u.vezes > MAX_MESMA_PROTEINA) erro(`proteina:${id}`, `${u.nome} aparece em ${u.vezes} refeições; o máximo é ${MAX_MESMA_PROTEINA} por semana.`);
  }
  return problemas;
}

/** Células da grade que ainda não têm refeição para os dois moradores. */
export function celulasFaltando(refeicoes: Pick<RefeicaoDaRegra, 'dia' | 'momento' | 'pessoa'>[]): { dia: Dia; momento: Momento }[] {
  const faltam: { dia: Dia; momento: Momento }[] = [];
  for (const d of DIAS) for (const m of MOMENTOS) {
    const quem = new Set(refeicoes.filter((r) => r.dia === d && r.momento === m).flatMap((r) => quemCome(r.pessoa)));
    if (MORADORES.some((x) => !quem.has(x))) faltam.push({ dia: d, momento: m });
  }
  return faltam;
}

/** Erros que a mudança criou (os que já existiam antes não impedem mexer em outra coisa). */
export function errosNovos(antes: Problema[], depois: Problema[]): Problema[] {
  const ja = new Set(antes.filter((p) => p.gravidade === 'erro').map((p) => p.chave));
  return depois.filter((p) => p.gravidade === 'erro' && !ja.has(p.chave));
}

/** Por que a semana ainda não pode ser aprovada; vazio = pode. */
export function impedimentosDeAprovar(e: EntradaDaSemana): string[] {
  const faltam = celulasFaltando(e.refeicoes);
  const msgs = faltam.length
    ? [`Falta escolher ${faltam.length === 1 ? '1 refeição' : `${faltam.length} refeições`}: ${faltam.slice(0, 3).map((c) => nomeDaCelula(c)).join('; ')}${faltam.length > 3 ? '…' : '.'}`]
    : [];
  return [...msgs, ...validarSemana(e).filter((p) => p.gravidade === 'erro').map((p) => p.mensagem)];
}

/* ---------- lista de compras ---------- */

export interface LinhaDeCompra {
  ingredienteId: number;
  nome: string;
  /** null quando alguma receita não diz a quantidade. */
  quantidade: number | null;
  unidade: string | null;
  secao: Secao;
  loja: Loja;
  /** Ingrediente "troca" numa receita que não é "contém": compra-se a versão zero lactose. */
  zeroLactose: boolean;
  receitas: string[];
}

export interface IngredienteDaCompra { id: number; nome: string; secao: Secao; loja: Loja; lactose: Lactose }

/**
 * Soma as quantidades da semana por ingrediente, unidade e versão (comum ou zero lactose).
 * Cada refeição conta 1 porção por pessoa que come; o doce conta `PORCOES_DOCE` porções.
 */
export function somarCompras(
  e: Pick<EntradaDaSemana, 'refeicoes' | 'doceReceitaId' | 'receitas'>,
  ingredientes: IngredienteDaCompra[],
): LinhaDeCompra[] {
  const porId = new Map(e.receitas.map((r) => [r.id, r]));
  const ingPorId = new Map(ingredientes.map((i) => [i.id, i]));
  const linhas = new Map<string, LinhaDeCompra>();
  const soma = (rec: ReceitaDaRegra, porcoes: number) => {
    for (const item of rec.itens) {
      const ing = ingPorId.get(item.ingredienteId);
      if (!ing) continue;
      const zero = ing.lactose === 'troca' && rec.lactose !== 'contem';
      const chave = `${ing.id}|${item.unidade ?? ''}|${zero}`;
      const l = linhas.get(chave) ?? {
        ingredienteId: ing.id, nome: ing.nome, quantidade: 0, unidade: item.unidade, secao: ing.secao, loja: ing.loja,
        zeroLactose: zero, receitas: [],
      };
      l.quantidade = l.quantidade === null || item.quantidade === null ? null : l.quantidade + item.quantidade * porcoes;
      if (!l.receitas.includes(rec.nome)) l.receitas.push(rec.nome);
      linhas.set(chave, l);
    }
  };
  for (const r of e.refeicoes) {
    const porcoes = quemCome(r.pessoa).length;
    for (const rec of receitasDaRefeicao(r, porId)) soma(rec, porcoes);
  }
  const doce = e.doceReceitaId !== null ? porId.get(e.doceReceitaId) : undefined;
  if (doce) soma(doce, PORCOES_DOCE);
  return [...linhas.values()]
    .map((l) => ({ ...l, quantidade: l.quantidade === null ? null : Math.round(l.quantidade * 100) / 100 }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Nome do item na lista: a versão zero lactose leva o aviso no nome. */
export const nomeNaLista = (nome: string, zeroLactose: boolean): string => (zeroLactose ? `${nome} zero lactose` : nome);

const numero = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });

/**
 * Quantidade para ler no mercado: 1500 g → "1,5 kg"; 2,3 un → "3 un." (unidade inteira arredonda para cima).
 * Na receita (`compra` = false), mostra o valor como está.
 */
export function formataQuantidade(q: number | null, unidade: string | null, compra = false): string {
  if (q === null) return unidade ?? '';
  const u = unidade ?? '';
  if (u === 'g' && q >= 1000) return `${numero(q / 1000, 2)} kg`;
  if (u === 'ml' && q >= 1000) return `${numero(q / 1000, 2)} L`;
  if (u === 'g' || u === 'ml') return `${numero(compra ? Math.ceil(q / 10) * 10 : q, 1)} ${u}`;
  const valor = compra ? Math.ceil(q - 1e-9) : q;
  if (u === 'un') return `${numero(valor, 2)} un.`;
  if (u === 'dente') return `${numero(valor, 2)} ${valor > 1 ? 'dentes' : 'dente'}`;
  if (u === 'fatia') return `${numero(valor, 2)} ${valor > 1 ? 'fatias' : 'fatia'}`;
  return `${numero(valor, 2)} ${u}`.trim();
}

/**
 * "O mesmo prato pronto não se repete em 2 semanas seguidas, salvo se fixado": pratos e lanches
 * da semana que também estavam na anterior. Bases e saladas podem repetir.
 */
export function repetidosDaSemanaAnterior(
  refeicoes: (RefeicaoDaRegra & { fixada?: boolean })[],
  anterior: Pick<RefeicaoDaRegra, 'receitaId'>[],
  receitas: ReceitaDaRegra[],
): Problema[] {
  const porId = new Map(receitas.map((r) => [r.id, r]));
  const antes = new Set(anterior.map((r) => r.receitaId).filter((id): id is number => id !== null));
  const vistos = new Set<number>();
  const problemas: Problema[] = [];
  for (const r of refeicoes) {
    if (r.fixada || r.receitaId === null || !antes.has(r.receitaId) || vistos.has(r.receitaId)) continue;
    const rec = porId.get(r.receitaId);
    if (!rec || (rec.tipo !== 'prato' && rec.tipo !== 'lanche')) continue;
    vistos.add(r.receitaId);
    problemas.push({
      chave: `repetido:${r.receitaId}`, gravidade: 'aviso', dia: r.dia, momento: r.momento,
      mensagem: `"${rec.nome}" já estava na semana passada. Troque ou fixe o prato.`,
    });
  }
  return problemas;
}
