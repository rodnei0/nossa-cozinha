import { defineConfig } from 'drizzle-kit';

// Só gera os arquivos .sql; quem aplica é o wrangler (d1 migrations apply).
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
