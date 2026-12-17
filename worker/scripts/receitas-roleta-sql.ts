/**
 * Gera drizzle/0006_receitas_roleta.sql a partir de src/dados/receitas-roleta.ts. Roda com
 * `pnpm --filter worker receitas-roleta`. Como as migrações de semente e preparo: INSERT OR IGNORE
 * pela chave, só preenche o que está vazio e só põe passos em receita sem nenhum. Nada do que foi
 * mudado pela tela é sobrescrito.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INGREDIENTES } from '../src/dados/ingredientes.js';
import { ARQUIVAR, INGREDIENTES_NOVOS, PREPARO_NOVO, RECEITAS_NOVAS } from '../src/dados/receitas-roleta.js';
import { RECEITAS } from '../src/dados/receitas.js';
import { sqlDoPreparo } from './preparo-sql.js';
import { sqlDaSemente } from './semente-sql.js';

export function sqlDasReceitasDaRoleta(): string {
  const ingredientesAntigos = new Set(INGREDIENTES.map((x) => x.chave));
  const receitasAntigas = new Set(RECEITAS.map((x) => x.chave));
  for (const x of INGREDIENTES_NOVOS) if (ingredientesAntigos.has(x.chave)) throw new Error(`Ingrediente "${x.chave}" já existe.`);
  for (const x of RECEITAS_NOVAS) if (receitasAntigas.has(x.chave)) throw new Error(`Receita "${x.chave}" já existe.`);
  for (const c of ARQUIVAR) if (!RECEITAS.some((r) => r.chave === c)) throw new Error(`Arquivar "${c}": receita não existe.`);
  const cab = '-- Gerado por worker/scripts/receitas-roleta-sql.ts. Não editar à mão.';
  return [
    sqlDaSemente(INGREDIENTES_NOVOS, RECEITAS_NOVAS, [...INGREDIENTES, ...INGREDIENTES_NOVOS], cab).trimEnd(),
    sqlDoPreparo(RECEITAS_NOVAS, PREPARO_NOVO, '-- Quantidades, papel e passos das receitas novas.').trimEnd(),
    '-- Saem do cardápio (arquivadas, não apagadas).',
    ...ARQUIVAR.map((c) => `UPDATE receitas SET arquivada = 1 WHERE chave = '${c}';`),
  ].join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destino = fileURLToPath(new URL('../drizzle/0006_receitas_roleta.sql', import.meta.url).href);
  writeFileSync(destino, sqlDasReceitasDaRoleta());
  console.log(`Receitas da roleta escritas em ${destino}`);
}
