/**
 * Gera drizzle/0003_preparo.sql a partir de src/dados/preparo.ts: quantidades por porção, papel das bases
 * e modo de preparo das 32 receitas iniciais. Roda com `pnpm --filter worker preparo`.
 * Nunca sobrescreve o que foi mudado pela tela: só preenche quantidade e unidade ainda vazias,
 * papel ainda vazio, e os passos de receitas que ainda não têm nenhum.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EQUIPAMENTOS, PAPEIS } from '../../comum/tipos.js';
import { PREPARO, type PreparoDaSemente } from '../src/dados/preparo.js';
import { RECEITAS, type ReceitaDaSemente } from '../src/dados/receitas.js';

const q = (v: string | number | boolean | null | undefined): string => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(v);
  return `'${v.replace(/'/g, "''")}'`;
};

export function sqlDoPreparo(
  receitas: ReceitaDaSemente[] = RECEITAS,
  preparo: Record<string, PreparoDaSemente> = PREPARO,
  cabecalho = '-- Gerado por worker/scripts/preparo-sql.ts. Não editar à mão.',
): string {
  const linhas: string[] = [cabecalho];
  const chaves = new Set(receitas.map((r) => r.chave));
  for (const c of Object.keys(preparo)) if (!chaves.has(c)) throw new Error(`Preparo de "${c}": receita não existe.`);

  for (const r of receitas) {
    const p = preparo[r.chave];
    if (!p) throw new Error(`Receita "${r.chave}" sem preparo.`);
    const doPreparo = Object.keys(p.itens).sort().join(',');
    if (doPreparo !== [...r.itens].sort().join(',')) throw new Error(`Receita "${r.chave}": ingredientes do preparo não batem com os da receita.`);
    if (p.papel && (r.tipo !== 'base' || !PAPEIS.includes(p.papel))) throw new Error(`Receita "${r.chave}": papel só em base.`);
    if (p.passos.length === 0) throw new Error(`Receita "${r.chave}" sem passos.`);

    if (p.papel) linhas.push(`UPDATE receitas SET papel = ${q(p.papel)} WHERE chave = ${q(r.chave)} AND papel IS NULL;`);
    for (const c of r.itens) {
      const [quantidade, unidade] = p.itens[c]!;
      if (!(quantidade > 0)) throw new Error(`Receita "${r.chave}": quantidade de "${c}" inválida.`);
      linhas.push(`UPDATE receita_itens SET quantidade = ${q(quantidade)}, unidade = ${q(unidade)} WHERE quantidade IS NULL AND unidade IS NULL AND receita_id = (SELECT id FROM receitas WHERE chave = ${q(r.chave)}) AND ingrediente_id = (SELECT id FROM ingredientes WHERE chave = ${q(c)});`);
    }
    // Os passos de uma receita entram juntos, e só se ela ainda não tem nenhum.
    const valores = p.passos.map(([texto, equipamento, minutos, paralelo], ordem) => {
      if (!EQUIPAMENTOS.includes(equipamento) || !(minutos > 0)) throw new Error(`Receita "${r.chave}": passo ${ordem + 1} inválido.`);
      return `(${[ordem, texto, equipamento, minutos, paralelo ?? false].map(q).join(', ')})`;
    });
    linhas.push(`INSERT INTO passos (receita_id, ordem, texto, equipamento, minutos, pode_paralelo) SELECT r.id, v.column1, v.column2, v.column3, v.column4, v.column5 FROM receitas r, (VALUES ${valores.join(', ')}) v WHERE r.chave = ${q(r.chave)} AND NOT EXISTS (SELECT 1 FROM passos p WHERE p.receita_id = r.id);`);
  }
  return linhas.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destino = fileURLToPath(new URL('../drizzle/0003_preparo.sql', import.meta.url).href);
  writeFileSync(destino, sqlDoPreparo());
  console.log(`Preparo escrito em ${destino}`);
}
