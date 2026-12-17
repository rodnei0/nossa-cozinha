/**
 * Gera drizzle/0001_semente.sql a partir de src/dados/: os 55 ingredientes e as 32 receitas iniciais.
 * Roda com `pnpm --filter worker semente`. O D1 aplica o arquivo uma vez, como migração.
 * Tudo com INSERT OR IGNORE pela `chave`: nunca sobrescreve o que foi mudado pela tela.
 * Antes de escrever, confere as mesmas regras da API (bloqueados e lactose).
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lactoseValida, normaliza } from '../../comum/regras.js';
import { INGREDIENTES, type IngredienteDaSemente } from '../src/dados/ingredientes.js';
import { RECEITAS, type ReceitaDaSemente } from '../src/dados/receitas.js';

const q = (v: string | number | boolean | null | undefined): string => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(v);
  return `'${v.replace(/'/g, "''")}'`;
};

/**
 * SQL dos ingredientes e receitas indicados. `todosOsIngredientes` resolve as chaves dos itens
 * (uma receita nova pode usar um ingrediente antigo).
 */
export function sqlDaSemente(
  ingredientes: IngredienteDaSemente[] = INGREDIENTES,
  receitas: ReceitaDaSemente[] = RECEITAS,
  todosOsIngredientes: IngredienteDaSemente[] = ingredientes,
  cabecalho = '-- Gerado por worker/scripts/semente-sql.ts. Não editar à mão.',
): string {
  const porChave = new Map(todosOsIngredientes.map((i) => [i.chave, i]));
  const linhas: string[] = [cabecalho];

  for (const i of ingredientes) {
    linhas.push(`INSERT OR IGNORE INTO ingredientes (chave, nome, nome_busca, secao, loja, lactose, bloqueado) VALUES (${
      [i.chave, i.nome, normaliza(i.nome), i.secao, i.loja, i.lactose, i.bloqueado ?? false].map(q).join(', ')});`);
  }

  for (const r of receitas) {
    const itens = r.itens.map((c) => {
      const i = porChave.get(c);
      if (!i) throw new Error(`Receita "${r.chave}": ingrediente "${c}" não existe.`);
      if (i.bloqueado) throw new Error(`Receita "${r.chave}": "${i.nome}" está bloqueado.`);
      return i;
    });
    if (new Set(r.itens).size !== r.itens.length) throw new Error(`Receita "${r.chave}": ingrediente repetido.`);
    if (!lactoseValida(r.lactose, itens)) throw new Error(`Receita "${r.chave}": etiqueta de lactose mais leve que os ingredientes.`);
    const prazo = r.congela === 'nao' ? null : (r.prazoMeses ?? null);
    linhas.push(`INSERT OR IGNORE INTO receitas (chave, nome, tipo, refeicao, lactose, congela, congela_nota, prazo_meses, finalizacao) VALUES (${
      [r.chave, r.nome, r.tipo, r.refeicao, r.lactose, r.congela, r.congelaNota ?? null, prazo, r.finalizacao].map(q).join(', ')});`);
    r.itens.forEach((c, ordem) => {
      linhas.push(`INSERT OR IGNORE INTO receita_itens (receita_id, ordem, ingrediente_id) SELECT r.id, ${ordem}, i.id FROM receitas r, ingredientes i WHERE r.chave = ${q(r.chave)} AND i.chave = ${q(c)};`);
    });
  }
  return linhas.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destino = fileURLToPath(new URL('../drizzle/0001_semente.sql', import.meta.url).href);
  writeFileSync(destino, sqlDaSemente());
  console.log(`Semente escrita em ${destino}`);
}
