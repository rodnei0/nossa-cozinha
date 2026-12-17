# Nossa Cozinha: notas para agentes

- Português em tudo: código novo, commits, branches e PRs. O Rodnei revisa os diffs e aceita via PR.
- Mesma estrutura do Nossa Rotina (rodnei0/nossa-rotina): pnpm workspace com `web` (Vite + TS, sem framework) e `server` (Express 5 + Drizzle + PostgreSQL). Tipos da API em `comum/tipos.ts`.
- Regras do cardápio em `comum/regras.ts` (funções puras, valem no servidor e na tela). Etiqueta de lactose: `sem` < `troca` < `contem`; a da receita nunca é mais leve que a do ingrediente mais pesado (`lactoseValida`).
- Ingrediente `bloqueado` (fígado, beterraba) nunca entra em receita nem em sugestão. A validação fica em `server/src/cardapio.ts`.
- Receitas não se apagam: `arquivada`. As semanas (entrega 2) vão apontar para elas.
- Semente em `server/src/dados/`: só acrescenta o que falta pela `chave`; nunca sobrescreve o que os dois mudaram pela tela.
- Guia de congelamento é dado estático em `comum/guia.ts` (prazos de fontes de extensão baseadas no USDA). Não inventar prazos.
- Tela: `web/src/main.ts` faz as rotas por hash; cada tela em `web/src/telas/` desenha num `alvo` novo. HTML só pelo template `html` de `web/src/html.ts`, que escapa tudo.
- Visual: o das telas aprovadas (fundo #F6F5F0, laranja #C2410C, Plus Jakarta Sans). Cores em `web/src/estilo.css`.
- Ids de morador fixos: `rodnei` e `erika`, iguais aos do Nossa Rotina. Limite de lactose por semana em `moradores.limite_lactose` (Rodnei 1, Erika sem limite).
- Rode `pnpm check` e `pnpm test` antes de abrir PR. Os testes do servidor precisam de PostgreSQL: `TEST_DATABASE_URL` ou `postgres://cozinha:cozinha@localhost:5432/cozinha_teste`. Migrações: `pnpm --filter server db:gerar`.
- Portas: servidor 3001 e Vite 5174, para rodar ao lado do Nossa Rotina (3000 e 5173).
