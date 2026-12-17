/**
 * Gera drizzle/0008_receitas_para_experimentar.sql a partir de src/dados/receitas-pesquisa.ts.
 * Roda com `pnpm --filter worker receitas-pesquisa`. Como as outras sementes: INSERT OR IGNORE pela chave,
 * quantidades só onde estão vazias e passos só em receita sem nenhum. As receitas entram como `nova`
 * (aba "Para experimentar") com o link da fonte.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INGREDIENTES } from '../src/dados/ingredientes.js';
import { INGREDIENTES_DA_PESQUISA, PREPARO_DA_PESQUISA, RECEITAS_DA_PESQUISA } from '../src/dados/receitas-pesquisa.js';
import { INGREDIENTES_NOVOS, RECEITAS_NOVAS } from '../src/dados/receitas-roleta.js';
import { RECEITAS } from '../src/dados/receitas.js';
import { sqlDoPreparo } from './preparo-sql.js';
import { sqlDaSemente } from './semente-sql.js';

const q = (v: string) => `'${v.replace(/'/g, "''")}'`;

export function sqlDasReceitasDaPesquisa(): string {
  const ingredientesAntes = [...INGREDIENTES, ...INGREDIENTES_NOVOS];
  const chavesDeIngrediente = new Set(ingredientesAntes.map((x) => x.chave));
  for (const x of INGREDIENTES_DA_PESQUISA) if (chavesDeIngrediente.has(x.chave)) throw new Error(`Ingrediente "${x.chave}" já existe.`);
  const chavesDeReceita = new Set([...RECEITAS, ...RECEITAS_NOVAS].map((x) => x.chave));
  for (const r of RECEITAS_DA_PESQUISA) {
    if (chavesDeReceita.has(r.chave)) throw new Error(`Receita "${r.chave}" já existe.`);
    if (!/^https:\/\//.test(r.fonte)) throw new Error(`Receita "${r.chave}": fonte precisa ser https.`);
  }
  return [
    sqlDaSemente(INGREDIENTES_DA_PESQUISA, RECEITAS_DA_PESQUISA, [...ingredientesAntes, ...INGREDIENTES_DA_PESQUISA],
      '-- Gerado por worker/scripts/receitas-pesquisa-sql.ts. Não editar à mão.').trimEnd(),
    sqlDoPreparo(RECEITAS_DA_PESQUISA, PREPARO_DA_PESQUISA, '-- Quantidades por porção, papel e passos.').trimEnd(),
    '-- Para experimentar: fora das sugestões até serem marcadas como feitas.',
    ...RECEITAS_DA_PESQUISA.map((r) => `UPDATE receitas SET nova = 1, fonte = ${q(r.fonte)} WHERE chave = ${q(r.chave)} AND fonte IS NULL;`),
  ].join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destino = fileURLToPath(new URL('../drizzle/0008_receitas_para_experimentar.sql', import.meta.url).href);
  writeFileSync(destino, sqlDasReceitasDaPesquisa());
  console.log(`Receitas da pesquisa escritas em ${destino}`);
}
