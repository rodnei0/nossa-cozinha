# Nossa Cozinha: notas para agentes (Claude, Codex e outros)

- Português em tudo: código novo, commits, branches e PRs. O Rodnei revisa os diffs e aceita via PR.
- Cloudflare Worker + D1, publicado em `cozinha.rodnei.dev` pelo GitHub Actions a cada merge na `main` (`.github/workflows/deploy.yml`, script `pnpm run publicar`). Configuração em `wrangler.jsonc` (raiz).
- pnpm workspace: `web` (Vite + TS, sem framework; build em `web/dist`, servido como assets do Worker) e `worker` (Hono + Drizzle no D1, rotas em `/api/*`). Tipos da API em `comum/tipos.ts`.
- Login: Cloudflare Access (Google) na borda; `worker/src/acesso.ts` confere o token do Access (`TEAM_DOMAIN`, `POLICY_AUD`) e mapeia o e-mail pelo secret `MORADORES`. `LOGIN_DEV` só vale sem `POLICY_AUD` (desenvolvimento e testes). E-mails nunca no repositório (é público).
- D1 não tem transação interativa: escritas que precisam ser atômicas vão em `db.batch([...])` (ver `criarReceita`).
- Regras do cardápio em `comum/regras.ts` (funções puras, valem na API e na tela). Etiqueta de lactose: `sem` < `troca` < `contem`; a da receita nunca é mais leve que a do ingrediente mais pesado (`lactoseValida`).
- Ingrediente `bloqueado` (fígado, beterraba) nunca entra em receita nem em sugestão. Validação em `worker/src/cardapio.ts`.
- Receitas não se apagam: `arquivada`. As semanas (entrega 2) vão apontar para elas.
- Migrações em `worker/drizzle/` (`pnpm --filter worker db:gerar`). A semente inicial é a migração `0001_semente.sql`, gerada de `worker/src/dados/` por `pnpm --filter worker semente` (INSERT OR IGNORE pela `chave`). Depois de publicada, não se edita: dado novo de semente vai numa migração nova (`drizzle-kit generate --custom`).
- Guia de congelamento é dado estático em `comum/guia.ts` (prazos de fontes de extensão baseadas no USDA). Não inventar prazos.
- Tela: `web/src/main.ts` faz as rotas por hash; cada tela em `web/src/telas/` desenha num `alvo` novo. HTML só pelo template `html` de `web/src/html.ts`, que escapa tudo.
- Visual: o das telas aprovadas (fundo #F6F5F0, laranja #C2410C, Plus Jakarta Sans). Cores em `web/src/estilo.css`.
- Ids de morador fixos: `rodnei` e `erika`, iguais aos do Nossa Rotina. Limite de lactose por semana em `moradores.limite_lactose` (Rodnei 1, Erika sem limite), criado no primeiro acesso.
- Rode `pnpm check` e `pnpm test` antes de abrir PR. Os testes da API sobem um D1 local por teste (`worker/test/apoio.ts`, wrangler `getPlatformProxy`).
- Portas locais: Worker 8787 e Vite 5174 (o Nossa Rotina usa 5173).
- Especificação completa em `docs/especificacao.md`; telas aprovadas em `docs/telas/` (HTML estático). O visual do app segue essas telas.
- Mantenha `AGENTS.md` e `CLAUDE.md` com o mesmo conteúdo.
