/**
 * Regras do cardápio que valem no servidor e na tela.
 * Funções puras: testes em worker/test/regras.test.ts, worker/test/roleta-regras.test.ts e worker/test/domingo-regras.test.ts.
 */
import { somaDias } from './datas.js';
import {
  CATEGORIAS, LACTOSES, MORADORES, NOMES_CATEGORIA,
  type Categoria, type Equipamento, type Lactose, type Loja, type Momento, type Morador, type Papel, type Pessoa, type Receita,
  type Secao, type UnidadePorcao,
} from './tipos.js';

/** Quem come a refeição. */
export const quemCome = (p: Pessoa): Morador[] => (p === 'ambos' ? [...MORADORES] : [p]);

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

/* ---------- semana por blocos e roleta ---------- */

/** Porções individuais de um doce na semana (uma por dia útil, para os dois). */
export const PORCOES_DOCE = 10;
/** Almoços e jantas da semana: 5 dias úteis × 2 pessoas. */
export const REFEICOES_DA_SEMANA = 10;

/** Receita como as regras precisam: tipo, papel, lactose e ingredientes (com seção e bloqueio). */
export type ReceitaDaRegra = Pick<Receita, 'id' | 'nome' | 'tipo' | 'refeicao' | 'lactose' | 'papel' | 'arquivada' | 'favorita' | 'nova'> & {
  itens: Pick<Receita['itens'][number], 'ingredienteId' | 'nome' | 'secao' | 'bloqueado' | 'lactose' | 'quantidade' | 'unidade'>[];
};

export interface Problema {
  /** Identifica o problema (para a tela destacar o bloco). */
  chave: string;
  gravidade: 'erro' | 'aviso';
  mensagem: string;
  categoria?: Categoria;
  receitaId?: number;
}

/**
 * A categoria de uma receita na semana e na roleta. Prato pronto é proteína; base pelo papel;
 * base sem papel (molho de tomate) é ingrediente de outras receitas e fica fora.
 */
export function categoriaDaReceita(r: Pick<Receita, 'tipo' | 'papel'>): Categoria | null {
  if (r.tipo === 'prato') return 'proteina';
  if (r.tipo === 'salada') return 'salada';
  if (r.tipo === 'lanche') return 'lanche';
  if (r.tipo === 'doce') return 'doce';
  return r.papel;
}

/** Quantos blocos de cada categoria a semana pode ter, e quantos a roleta sorteia. */
export const BLOCOS_POR_CATEGORIA: Record<Categoria, { min: number; max: number; sorteia: number }> = {
  proteina: { min: 1, max: 2, sorteia: 2 },
  carboidrato: { min: 1, max: 2, sorteia: 1 },
  leguminosa: { min: 0, max: 1, sorteia: 1 },
  legume: { min: 0, max: 2, sorteia: 1 },
  salada: { min: 1, max: 2, sorteia: 1 },
  lanche: { min: 1, max: 2, sorteia: 2 },
  doce: { min: 0, max: 1, sorteia: 1 },
};

/** Porções sugeridas para um bloco: as refeições da semana divididas entre os blocos da categoria. */
export function porcoesSugeridas(categoria: Categoria, blocosNaCategoria: number): number {
  if (categoria === 'doce') return PORCOES_DOCE;
  return Math.ceil(REFEICOES_DA_SEMANA / Math.max(1, blocosNaCategoria));
}

/** Pode entrar na roleta: ativa, já feita (não "para experimentar"), com categoria e sem ingrediente bloqueado. */
export const sorteavel = (r: ReceitaDaRegra): boolean =>
  !r.arquivada && !r.nova && categoriaDaReceita(r) !== null && !r.itens.some((i) => i.bloqueado);

/** Um número em [0, 1). Nos testes, uma sequência fixa. */
export type Aleatorio = () => number;

/** Sorteia um item com peso. Sem candidatos, null. */
export function sortearCom<T>(lista: T[], peso: (x: T) => number, aleatorio: Aleatorio): T | null {
  const pesos = lista.map((x) => Math.max(0, peso(x)));
  const total = pesos.reduce((a, b) => a + b, 0);
  if (!lista.length || total <= 0) return null;
  let alvo = aleatorio() * total;
  for (let i = 0; i < lista.length; i++) {
    alvo -= pesos[i]!;
    if (alvo < 0) return lista[i]!;
  }
  return lista[lista.length - 1]!;
}

export interface BlocoDaRegra { receitaId: number; porcoes: number; fixado: boolean }

export interface EntradaDoSorteio {
  receitas: ReceitaDaRegra[];
  /** Blocos que já estão na semana; os fixados ficam. */
  atuais: BlocoDaRegra[];
  /** Receitas da semana passada: não se repetem se houver outra opção. */
  semanaPassada: number[];
  /** Porções no congelador por receita: o que já tem bastante não entra. */
  estoque: Map<number, number>;
}

/**
 * "Gerar semana": mantém os blocos fixados e sorteia o resto de cada categoria.
 * Evita (nesta ordem de preferência): o que estava na semana passada, o que já tem 4 porções ou mais no
 * congelador e o que contém lactose. Favoritas têm o dobro de chance. As porções são as sugeridas.
 */
export function sortearSemana(e: EntradaDoSorteio, aleatorio: Aleatorio): BlocoDaRegra[] {
  const fixados = e.atuais.filter((b) => b.fixado);
  const porId = new Map(e.receitas.map((r) => [r.id, r]));
  const usados = new Set(fixados.map((b) => b.receitaId));
  const antes = new Set(e.semanaPassada);
  const saida: BlocoDaRegra[] = [];
  for (const categoria of CATEGORIAS) {
    const meus = fixados.filter((b) => { const r = porId.get(b.receitaId); return r && categoriaDaReceita(r) === categoria; });
    const escolhidos = meus.map((b) => b.receitaId);
    const candidatos = e.receitas.filter((r) => sorteavel(r) && categoriaDaReceita(r) === categoria && !usados.has(r.id));
    while (escolhidos.length < BLOCOS_POR_CATEGORIA[categoria].sorteia) {
      const livres = candidatos.filter((r) => !escolhidos.includes(r.id));
      // Do mais rígido ao mais solto: só cai para o próximo filtro se o anterior não deixar ninguém.
      const filtros = [
        (r: ReceitaDaRegra) => !antes.has(r.id) && (e.estoque.get(r.id) ?? 0) < 4 && r.lactose !== 'contem',
        (r: ReceitaDaRegra) => !antes.has(r.id) && r.lactose !== 'contem',
        (r: ReceitaDaRegra) => r.lactose !== 'contem',
        () => true,
      ];
      const opcoes = filtros.map((f) => livres.filter(f)).find((l) => l.length) ?? [];
      const r = sortearCom(opcoes, (x) => (x.favorita ? 2 : 1), aleatorio);
      if (!r) break;
      escolhidos.push(r.id);
    }
    for (const id of escolhidos) {
      const fixo = meus.find((b) => b.receitaId === id);
      saida.push(fixo ?? { receitaId: id, porcoes: porcoesSugeridas(categoria, escolhidos.length), fixado: false });
    }
  }
  return saida;
}

/**
 * Troca um bloco por outra receita da mesma categoria (a roleta de um bloco só). Evita as que já estão na
 * semana e, se der, as da semana passada e as que contêm lactose. Sem opção, null.
 */
export function sortearTroca(
  receitaId: number, e: Pick<EntradaDoSorteio, 'receitas' | 'atuais' | 'semanaPassada'>, aleatorio: Aleatorio,
): number | null {
  const atual = e.receitas.find((r) => r.id === receitaId);
  const categoria = atual ? categoriaDaReceita(atual) : null;
  if (!categoria) return null;
  const naSemana = new Set(e.atuais.map((b) => b.receitaId));
  const antes = new Set(e.semanaPassada);
  const livres = e.receitas.filter((r) => sorteavel(r) && categoriaDaReceita(r) === categoria && !naSemana.has(r.id));
  const opcoes = [livres.filter((r) => !antes.has(r.id) && r.lactose !== 'contem'), livres.filter((r) => r.lactose !== 'contem'), livres]
    .find((l) => l.length) ?? [];
  return sortearCom(opcoes, (x) => (x.favorita ? 2 : 1), aleatorio)?.id ?? null;
}

/**
 * Regras da semana por blocos. Erros impedem aprovar; avisos só aparecem.
 * - Até 2 proteínas e 2 lanches; pelo menos 1 proteína, 1 carboidrato, 1 salada e 1 lanche.
 * - Nada arquivado nem com ingrediente bloqueado.
 * - Avisos: repetiu bloco da semana passada (sem fixar), receita para experimentar, contém lactose
 *   (o Rodnei tem limite por semana) e porções a menos que as refeições da semana.
 */
export function validarBlocos(
  blocos: BlocoDaRegra[], receitas: ReceitaDaRegra[], semanaPassada: number[], limites: Record<Morador, number | null>,
): Problema[] {
  const porId = new Map(receitas.map((r) => [r.id, r]));
  const problemas: Problema[] = [];
  const antes = new Set(semanaPassada);
  const porCategoria = new Map<Categoria, BlocoDaRegra[]>();
  for (const b of blocos) {
    const r = porId.get(b.receitaId);
    if (!r) { problemas.push({ chave: `sumiu:${b.receitaId}`, gravidade: 'erro', mensagem: 'Uma receita da semana não existe mais.', receitaId: b.receitaId }); continue; }
    const categoria = categoriaDaReceita(r);
    if (!categoria) {
      problemas.push({ chave: `categoria:${r.id}`, gravidade: 'erro', receitaId: r.id, mensagem: `"${r.nome}" é ingrediente de outras receitas, não um bloco da semana.` });
      continue;
    }
    porCategoria.set(categoria, [...(porCategoria.get(categoria) ?? []), b]);
    if (r.arquivada) problemas.push({ chave: `arquivada:${r.id}`, gravidade: 'erro', categoria, receitaId: r.id, mensagem: `"${r.nome}" foi arquivada. Troque.` });
    const bloqueado = r.itens.find((i) => i.bloqueado);
    if (bloqueado) problemas.push({ chave: `bloqueado:${r.id}`, gravidade: 'erro', categoria, receitaId: r.id, mensagem: `"${r.nome}" leva ${bloqueado.nome.toLowerCase()}, que está bloqueado.` });
    if (r.nova) problemas.push({ chave: `nova:${r.id}`, gravidade: 'aviso', categoria, receitaId: r.id, mensagem: `"${r.nome}" é para experimentar. Depois de fazer, marque "Já fiz" na receita.` });
    if (antes.has(r.id) && !b.fixado) problemas.push({ chave: `repetido:${r.id}`, gravidade: 'aviso', categoria, receitaId: r.id, mensagem: `"${r.nome}" já estava na semana passada. Troque ou fixe.` });
    if (r.lactose === 'contem' && limites.rodnei !== null) {
      problemas.push({ chave: `lactose:${r.id}`, gravidade: 'aviso', categoria, receitaId: r.id,
        mensagem: `"${r.nome}" contém lactose: o Rodnei pode ${limites.rodnei} ${limites.rodnei === 1 ? 'refeição' : 'refeições'} assim por semana. Lembre da lactase.` });
    }
  }
  for (const categoria of CATEGORIAS) {
    const n = porCategoria.get(categoria)?.length ?? 0;
    const { min, max } = BLOCOS_POR_CATEGORIA[categoria];
    const nome = NOMES_CATEGORIA[categoria].toLowerCase();
    if (n > max) problemas.push({ chave: `max:${categoria}`, gravidade: 'erro', categoria, mensagem: `No máximo ${max} em ${nome}.` });
    if (n < min) problemas.push({ chave: `min:${categoria}`, gravidade: 'erro', categoria, mensagem: `Falta escolher: ${nome}.` });
    const porcoes = (porCategoria.get(categoria) ?? []).reduce((s, b) => s + b.porcoes, 0);
    if (n && (categoria === 'proteina' || categoria === 'lanche') && porcoes < REFEICOES_DA_SEMANA) {
      problemas.push({ chave: `porcoes:${categoria}`, gravidade: 'aviso', categoria,
        mensagem: `${NOMES_CATEGORIA[categoria]}: ${porcoes} porções para ${REFEICOES_DA_SEMANA} ${categoria === 'lanche' ? 'jantas' : 'almoços'} (contando os dois).` });
    }
  }
  return problemas;
}

/** O que impede aprovar a semana: os erros, e semana vazia. */
export function impedimentosDeAprovar(blocos: BlocoDaRegra[], problemas: Problema[]): string[] {
  if (!blocos.length) return ['Gere ou monte a semana antes de aprovar.'];
  return problemas.filter((p) => p.gravidade === 'erro').map((p) => p.mensagem);
}

/** Porções de cada receita que a semana pede (para a lista de compras e o domingo). */
export const porcoesDosBlocos = (blocos: BlocoDaRegra[]): Map<number, number> =>
  new Map(blocos.filter((b) => b.porcoes > 0).map((b) => [b.receitaId, b.porcoes]));

/* ---------- roleta do dia a dia ---------- */

/** O que vai no prato do almoço, na ordem; a janta é um lanche. Só a proteína é obrigatória no almoço. */
export const PRATO_DO_ALMOCO: Categoria[] = ['carboidrato', 'leguminosa', 'proteina', 'legume', 'salada'];

export interface NoEstoque {
  receitaId: number;
  tipo: Receita['tipo'];
  papel: Papel | null;
  quantidade: number;
  venceEm: string | null;
  local: 'congelador' | 'geladeira';
}

export interface Sorteio {
  itens: { categoria: Categoria; receitaId: number }[];
  /** Categorias do prato sem porção para todos. */
  falta: Categoria[];
}

/** Soma os lotes por receita: quantidade total e o vencimento mais próximo. */
function somaDoEstoque(estoque: NoEstoque[]): Map<number, NoEstoque> {
  const soma = new Map<number, NoEstoque>();
  for (const l of estoque) {
    if (l.quantidade <= 0) continue;
    const atual = soma.get(l.receitaId);
    const vence = atual?.venceEm && (!l.venceEm || atual.venceEm < l.venceEm) ? atual.venceEm : (l.venceEm ?? atual?.venceEm ?? null);
    soma.set(l.receitaId, { ...l, quantidade: (atual?.quantidade ?? 0) + l.quantidade, venceEm: vence,
      local: atual?.local === 'geladeira' || l.local === 'geladeira' ? 'geladeira' : 'congelador' });
  }
  return soma;
}

/**
 * Roleta: sorteia o que comer com o que está pronto (congelador e geladeira), com porção para `pessoas`.
 * Almoço: um de cada categoria do prato que tiver; janta: um lanche. O que vence em até 7 dias tem o triplo
 * de chance; o que foi comido nas últimas refeições (`evitar`) só sai se não houver outra opção.
 * `fixos` mantém o que já foi escolhido (para trocar um item só).
 */
export function sortearRefeicao(
  estoque: NoEstoque[], momento: Momento, pessoas: number, hoje: string, aleatorio: Aleatorio,
  opcoes: { evitar?: number[]; fixos?: { categoria: Categoria; receitaId: number }[]; soCongelador?: boolean } = {},
): Sorteio {
  const soma = [...somaDoEstoque(estoque).values()].filter((l) => l.quantidade >= pessoas && (!opcoes.soCongelador || l.local === 'congelador'));
  const evitar = new Set(opcoes.evitar ?? []);
  const limite = somaDias(hoje, 7);
  const categorias: Categoria[] = momento === 'almoco' ? PRATO_DO_ALMOCO : ['lanche'];
  const sorteio: Sorteio = { itens: [], falta: [] };
  for (const categoria of categorias) {
    const fixo = opcoes.fixos?.find((f) => f.categoria === categoria);
    if (fixo) { sorteio.itens.push(fixo); continue; }
    const daCategoria = soma.filter((l) => categoriaDaReceita(l) === categoria);
    const preferidas = daCategoria.filter((l) => !evitar.has(l.receitaId));
    const lista = preferidas.length ? preferidas : daCategoria;
    const escolhido = sortearCom(lista, (l) => (l.venceEm && l.venceEm <= limite ? 3 : 1), aleatorio);
    if (escolhido) sorteio.itens.push({ categoria, receitaId: escolhido.receitaId });
    else if (categoria === 'proteina' || categoria === 'lanche' || categoria === 'carboidrato') sorteio.falta.push(categoria);
  }
  return sorteio;
}

/** Troca um item do sorteio: a mesma roleta, só naquela categoria e sem repetir o atual. */
export function trocarItem(
  estoque: NoEstoque[], sorteio: Sorteio, categoria: Categoria, momento: Momento, pessoas: number, hoje: string, aleatorio: Aleatorio,
): Sorteio {
  const atual = sorteio.itens.find((i) => i.categoria === categoria)?.receitaId;
  const outros = estoque.filter((l) => l.receitaId !== atual);
  const novo = sortearRefeicao(outros, momento, pessoas, hoje, aleatorio, { fixos: sorteio.itens.filter((i) => i.categoria !== categoria) });
  // Sem outra opção, fica o que estava.
  if (!novo.itens.some((i) => i.categoria === categoria) && atual !== undefined) return sorteio;
  return { itens: novo.itens, falta: sorteio.falta };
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
 * `porcoes` diz quantas porções de cada receita a semana faz (os blocos).
 */
export function somarCompras(
  porcoes: Map<number, number>,
  receitas: ReceitaDaRegra[],
  ingredientes: IngredienteDaCompra[],
): LinhaDeCompra[] {
  const porId = new Map(receitas.map((r) => [r.id, r]));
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
  for (const [id, n] of porcoes) {
    const rec = porId.get(id);
    if (rec) soma(rec, n);
  }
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

/* ---------- domingo e estoque (entrega 4) ---------- */

/** Como a porção é guardada: arroz e feijão em cubos, lanches e doces por unidade, o resto em potes. */
export function unidadeDaPorcao(r: Pick<Receita, 'tipo' | 'papel'>): UnidadePorcao {
  if (r.papel === 'carboidrato' || r.papel === 'leguminosa') return 'cubo';
  if (r.tipo === 'lanche' || r.tipo === 'doce') return 'unidade';
  return 'pote';
}

export interface PassoParaRoteiro { receitaId: number; ordem: number; equipamento: Equipamento; minutos: number; podeParalelo: boolean }

/** Quantos ao mesmo tempo: o fogão tem duas bocas em uso; os outros, um de cada. */
const CAPACIDADE: Record<Equipamento, number> = { pressao: 1, airfryer: 1, forno: 1, fogao: 2, nenhum: Infinity };
const PRIORIDADE: Record<Equipamento, number> = { pressao: 0, forno: 1, airfryer: 2, fogao: 3, nenhum: 4 };

/**
 * A ordem do domingo. Simula uma pessoa cozinhando: passo "roda sozinho" (pode_paralelo) ocupa o
 * equipamento, mas libera a pessoa; os outros ocupam os dois. A cada vez, o passo que pode começar
 * mais cedo; no empate, o que roda sozinho e o de equipamento mais demorado (pressão primeiro).
 * Os passos de uma receita ficam na ordem dela.
 */
export function montarRoteiro(passos: PassoParaRoteiro[]): { passo: PassoParaRoteiro; inicio: number }[] {
  const porReceita = new Map<number, PassoParaRoteiro[]>();
  for (const p of [...passos].sort((a, b) => a.ordem - b.ordem)) {
    porReceita.set(p.receitaId, [...(porReceita.get(p.receitaId) ?? []), p]);
  }
  const total = (id: number) => porReceita.get(id)!.reduce((s, p) => s + p.minutos, 0);
  const prontaEm = new Map<number, number>([...porReceita.keys()].map((id) => [id, 0]));
  const livre: Record<Equipamento, number[]> = { pressao: [0], airfryer: [0], forno: [0], fogao: [0, 0], nenhum: [] };
  let pessoa = 0;
  const saida: { passo: PassoParaRoteiro; inicio: number }[] = [];
  const equipLivreEm = (e: Equipamento) => (CAPACIDADE[e] === Infinity ? 0 : Math.min(...livre[e]));
  while ([...porReceita.values()].some((l) => l.length)) {
    let melhor: { id: number; p: PassoParaRoteiro; inicio: number } | null = null;
    for (const [id, lista] of porReceita) {
      const p = lista[0];
      if (!p) continue;
      const inicio = Math.max(prontaEm.get(id)!, pessoa, equipLivreEm(p.equipamento));
      const melhorQue = !melhor || inicio < melhor.inicio || (inicio === melhor.inicio && (
        Number(p.podeParalelo) - Number(melhor.p.podeParalelo)
        || PRIORIDADE[melhor.p.equipamento] - PRIORIDADE[p.equipamento]
        || total(id) - total(melhor.id)) > 0);
      if (melhorQue) melhor = { id, p, inicio };
    }
    const { id, p, inicio } = melhor!;
    porReceita.get(id)!.shift();
    const fim = inicio + p.minutos;
    if (CAPACIDADE[p.equipamento] !== Infinity) {
      const i = livre[p.equipamento].indexOf(Math.min(...livre[p.equipamento]));
      livre[p.equipamento][i] = fim;
    }
    pessoa = p.podeParalelo ? inicio + Math.min(2, p.minutos) : fim;
    prontaEm.set(id, fim);
    saida.push({ passo: p, inicio });
  }
  return saida;
}

/** Duração prevista do roteiro, em minutos. */
export const duracaoDoRoteiro = (r: { passo: PassoParaRoteiro; inicio: number }[]) =>
  r.reduce((m, x) => Math.max(m, x.inicio + x.passo.minutos), 0);

export interface EstadoDoPasso {
  id: number; posicao: number; receitaId: number; equipamento: Equipamento; minutos: number; podeParalelo: boolean;
  inicioEm: string | null; feitoEm: string | null;
}

/**
 * O passo da vez: o primeiro (na ordem do roteiro) que não foi feito nem está rodando, cujos passos
 * anteriores da mesma receita já foram feitos e cujo equipamento não está ocupado por outro timer.
 */
export function passoDaVez<T extends EstadoDoPasso>(passos: T[]): T | null {
  const rodando = passos.filter((p) => p.inicioEm && !p.feitoEm);
  const ocupado = (e: Equipamento) => CAPACIDADE[e] !== Infinity && rodando.filter((p) => p.equipamento === e).length >= CAPACIDADE[e];
  const ordenados = [...passos].sort((a, b) => a.posicao - b.posicao);
  for (const p of ordenados) {
    if (p.feitoEm || p.inicioEm) continue;
    const antes = ordenados.filter((x) => x.receitaId === p.receitaId && x.posicao < p.posicao);
    if (antes.some((x) => !x.feitoEm)) continue;
    if (ocupado(p.equipamento)) continue;
    return p;
  }
  return null;
}

/**
 * De que lotes sai a baixa: os que vencem antes (sem prazo por último), depois os mais antigos.
 * Se não houver o bastante, tira o que tem.
 */
export function lotesDaBaixa<T extends { id: number; quantidade: number; venceEm: string | null; feitaEm: string }>(
  lotes: T[], quantidade: number,
): { id: number; quantidade: number }[] {
  const ordem = lotes.filter((l) => l.quantidade > 0).sort((a, b) =>
    (a.venceEm ?? '9999').localeCompare(b.venceEm ?? '9999') || a.feitaEm.localeCompare(b.feitaEm) || a.id - b.id);
  const saida: { id: number; quantidade: number }[] = [];
  let falta = quantidade;
  for (const l of ordem) {
    if (falta <= 0) break;
    const n = Math.min(falta, l.quantidade);
    saida.push({ id: l.id, quantidade: n });
    falta -= n;
  }
  return saida;
}

/** Lotes com porções que vencem até `limite` (inclusive, ou já venceram), o que vence antes primeiro. */
export function vencendo<T extends { venceEm: string | null; quantidade: number }>(lotes: T[], limite: string): T[] {
  return lotes.filter((l) => l.quantidade > 0 && l.venceEm !== null && l.venceEm <= limite)
    .sort((a, b) => a.venceEm!.localeCompare(b.venceEm!));
}
