# Nossa Cozinha

App da alimentação do Rodnei e da Erika: cardápio da semana, lista de compras, preparo no domingo e congelador. Roda num **Cloudflare Worker** com banco **D1**, em `https://cozinha.rodnei.dev`, atrás do login do **Cloudflare Access** (Google). Integra com o [Nossa Rotina](https://github.com/rodnei0/nossa-rotina) a partir da entrega 5, com os mesmos ids de morador.

O plano completo está em [`docs/especificacao.md`](docs/especificacao.md) e as telas aprovadas em [`docs/telas/`](docs/telas/). O prompt para um agente continuar as próximas entregas está em [`docs/prompt-codex.md`](docs/prompt-codex.md).

## Entrega 1: base

- **Receitas.** As 32 receitas iniciais, com busca (pelo nome ou por ingrediente) e filtros por tipo, lactose, favoritas e "congela". Cada receita mostra os ingredientes, se congela, o prazo e como finalizar. Dá para criar, editar, favoritar e arquivar.
- **Lactose.** Cada ingrediente é *sem lactose*, *troca zero lactose* (existe versão zero e a lista de compras vai pedir essa) ou *contém lactose*. A etiqueta da receita nunca fica mais leve que a do ingrediente mais pesado; pode ficar mais pesada (a pizza da semana, com queijo comum). O Rodnei tem limite de 1 refeição "contém lactose" por semana; a Erika, nenhum. O limite passa a contar na entrega 2, com o cardápio.
- **Ingredientes.** Agrupados por seção do mercado, com onde comprar (supermercado ou atacarejo). Fígado e beterraba já vêm **bloqueados**: não entram em receita. Bloquear e liberar é um toque.
- **Guia de congelamento.** Prazos, o que não congelar, como congelar, descongelar e finalizar, com busca.

## Entrega 2: semana e compras

- **Navegação nova.** Embaixo: Hoje, Semana, Compras, Domingo e Congelador (os dois últimos mostram "em breve" até a entrega 4). Receitas, Ingredientes e Guia ficam nos links do fim das telas Semana e Hoje.
- **Quantidades e modo de preparo.** As 32 receitas têm quantidade por porção (uma pessoa, uma refeição) e passos com equipamento (pressão, airfryer, fogão, forno ou bancada), minutos e se o passo "roda sozinho". Tudo editável na tela da receita. As bases têm um papel no almoço: carboidrato, leguminosa, proteína ou legume.
- **Semana.** Grade de segunda a sexta, almoço e janta, para a próxima semana (setas para outras). Cada célula pode ser dos dois ou de uma pessoa só (Rodnei come uma coisa, Erika outra). As regras valem na hora de escolher e no servidor:
  - almoço é prato + arroz + feijão + salada, ou montado só com bases (proteína e legume no lugar do prato);
  - janta é lanche;
  - receita com ingrediente bloqueado não entra;
  - Rodnei: no limite de lactose aparece o aviso; passar do limite é bloqueado (a Erika não tem limite);
  - até 1 doce por semana (cartão "Doce da semana", conta 10 porções individuais);
  - a mesma proteína (ingrediente do açougue) em no máximo 3 refeições.
- **Aprovar e gerar lista de compras.** Só com as 10 refeições escolhidas para os dois e sem erro. A lista soma as quantidades por ingrediente (uma porção por pessoa que come), separa Supermercado e Atacarejo, agrupa por seção do mercado e pede a versão **zero lactose** dos itens "troca" (menos em receita marcada "contém", como a pizza com queijo comum). Dá para marcar comprado, ver de que receita veio (toque na quantidade) e pôr item avulso. Reabrir o cardápio e aprovar de novo refaz a lista sem perder o que já foi marcado nem os avulsos.
- **Hoje.** Almoço e janta do dia, como finalizar, lembrete de lactase quando o Rodnei come algo "contém lactose", marcar como comido, trocar e ver receita. No sábado aponta para a lista; no domingo, para o cardápio da semana seguinte. A sequência de domingos começa a contar na entrega 4, com o check do domingo.

A migração `0002_semana.sql` cria as tabelas `passos`, `semanas`, `refeicoes` e `compras` e a coluna `receitas.papel`. A `0003_preparo.sql` traz quantidades, papéis e passos, gerada de `worker/src/dados/preparo.ts` por `pnpm --filter worker preparo`: só preenche o que ainda está vazio, então não desfaz o que vocês mudarem pela tela.

## Entrega 3: sugestões com IA

- **Sugerir de novo**: o Gemini monta a semana inteira seguindo as regras (almoço com arroz, feijão, proteína, legume e salada; janta lanche; limite de lactose do Rodnei; 1 doce; até 3 refeições com a mesma proteína; nada de fígado e beterraba; sem repetir prato da semana passada). Ele recebe o banco de receitas e as duas últimas semanas. As refeições marcadas como **fixo** não mudam.
- **Pedido livre**: um texto como "essa semana quero cabotiá" vai junto com o pedido.
- **Sugestões da IA** dentro de uma refeição: três trocas que cabem no resto da semana. **Fixar** protege a refeição da próxima sugestão.
- Toda resposta passa pelas regras de `comum/regras.ts` no Worker. Se violar, a IA recebe os problemas e tenta de novo (no máximo 2 vezes); se ainda assim não servir, nada muda e a tela avisa.
- **Receitas novas**: a IA pode propor até 2 receitas que não existem. Elas aparecem em "Receitas novas da IA" (na tela Semana) e só entram no banco depois de aprovadas. O prazo no congelador fica em branco para ser preenchido pelo guia.

### Configurar a chave do Gemini (uma vez)

1. Crie a chave em [Google AI Studio](https://aistudio.google.com/apikey) (botão *Create API key*).
2. No painel da Cloudflare: Workers & Pages → Worker `nossa-cozinha` → Settings → Variables and Secrets → Add → tipo **Secret**, nome `GEMINI_API_KEY`, valor a chave. Salve (o Worker reinicia sozinho).
3. O modelo fica em `GEMINI_MODELO` no `wrangler.jsonc` (hoje `gemini-4-argon`). Para ver os modelos que a sua chave enxerga, abra `https://cozinha.rodnei.dev/api/ia/modelos` logado. Para trocar, mude o `wrangler.jsonc` num PR.

No computador, ponha `GEMINI_API_KEY=...` no `.dev.vars` (que não vai para o Git).

## Entrega 4: domingo e congelador

- **Domingo**: o roteiro do preparo sai do cardápio aprovado. Junta os passos de todas as receitas da semana numa ordem que aproveita a pressão e a airfryer trabalhando sozinhas enquanto se cozinha no fogão. Mostra o passo da vez em destaque, os timers de cada equipamento (com contagem regressiva e vibração no fim) e os próximos passos. Os dois celulares veem o mesmo roteiro.
- **Finalizar o domingo**: as porções da semana entram no estoque (uma por pessoa por refeição; o doce rende 10), com vencimento pelo prazo da receita no guia. O que não congela (saladas) vai para "Na geladeira", sem prazo inventado. O domingo passa a contar na sequência.
- **Congelador**: ingredientes-base em quadradinhos (zerados aparecem como "acabou"), pratos e lanches prontos, o que está na geladeira, e aviso do que vence nos próximos 30 dias. Toque num item para dar baixa ou ajustar a contagem de cada lote. Dá para pôr no congelador o que foi feito fora do domingo.
- **Montar refeição com o que tem**: escolhe arroz, feijão ou lentilha, proteína e legume entre o que tem porção para os dois (ou para um) e dá baixa em tudo.
- **Hoje**: marcar como comido dá baixa no estoque (desfazer devolve). À noite, o cartão "passe para a geladeira" lista o que sai do congelador para as refeições de amanhã. No domingo, o cartão abre o roteiro.
- A IA agora recebe o estoque do congelador ao sugerir a semana.

## Entrega 5: integração com o Nossa Rotina

O Nossa Rotina (homelab) lê daqui o cardápio do dia, a lista de compras da semana e o estado do domingo:

| Rota | O que devolve |
| --- | --- |
| `GET /api/integracao/hoje` | Data, almoço e janta de hoje (título, acompanhamentos, lactose, finalização, se já foi comido), lembrete de lactase, o que descongelar à noite e a sequência de domingos |
| `GET /api/integracao/compras` | Lista de compras da próxima semana aprovada (senão, da atual): nome, quantidade formatada, seção, loja, comprado |
| `PATCH /api/integracao/compras/:id` | `{ "comprado": true }`: marca o item pelo Nossa Rotina (a lista é uma só) |
| `GET /api/integracao/domingo` | Semana, se o preparo está em andamento, passos feitos/total, o passo da vez, timers rodando (com a hora de fim) e porções |

A entrada é dupla: o **Access** deixa passar só quem tem o Service Token, e o **Worker** confere o token compartilhado no cabeçalho `Authorization: Bearer <TOKEN_INTEGRACAO>`. Com esse token não se abre nenhuma outra rota.

### Configurar (uma vez)

1. **Token do Worker.** Gere um valor aleatório (no PowerShell: `-join ((1..48) | % { '{0:x}' -f (Get-Random -Max 16) })`). No painel da Cloudflare: Workers & Pages → Worker `nossa-cozinha` → Settings → Variables and Secrets → Add → tipo **Secret**, nome `TOKEN_INTEGRACAO`, valor o token.
2. **Service Token do Access.** Zero Trust → Access → Service Auth → Service Tokens → *Create Service Token*, nome `nossa-rotina`. Copie o **Client ID** e o **Client Secret**, que aparecem só uma vez.
3. **Aplicação do Access só para a integração.** Zero Trust → Access → Applications → *Add an application* → Self-hosted. Nome `Nossa Cozinha integração`, domínio `cozinha.rodnei.dev`, caminho `api/integracao`. Política com ação **Service Auth**, regra *Include* → *Service Token* → `nossa-rotina`. Caminho mais específico vale antes da aplicação principal, então o resto do site continua com o login do Google.
4. **No Nossa Rotina**, ponha no `.env` do servidor: `COZINHA_URL=https://cozinha.rodnei.dev`, `COZINHA_TOKEN` (o do passo 1), `COZINHA_ACCESS_CLIENT_ID` e `COZINHA_ACCESS_CLIENT_SECRET` (os do passo 2).

Teste rápido (troque os valores):

```
curl -H "CF-Access-Client-Id: <id>" -H "CF-Access-Client-Secret: <secret>" -H "Authorization: Bearer <token>" https://cozinha.rodnei.dev/api/integracao/hoje
```

## Como funciona

- `web/`: a tela (Vite + TypeScript). O build vai para `web/dist`, que o Cloudflare serve direto.
- `worker/`: a API em `/api/*` (Hono + Drizzle no D1). As migrações ficam em `worker/drizzle/`; a `0001_semente.sql` traz os ingredientes e receitas iniciais e é gerada de `worker/src/dados/` com `pnpm --filter worker semente`.
- **Login:** o Access pede o Google antes de qualquer coisa chegar ao app. O Worker confere o token assinado do Access (`TEAM_DOMAIN` e `POLICY_AUD` no `wrangler.jsonc`) e troca o e-mail pelo morador do secret `MORADORES`. E-mail fora da lista recebe 403, mesmo que o Access deixe passar. Sem `POLICY_AUD` configurado, a API fica bloqueada.

## Rodar no computador

```sh
pnpm install
cp .dev.vars.example .dev.vars   # entra sem Access como DEV_EMAIL (POLICY_AUD vazio no computador)
pnpm dev                         # aplica as migrações no D1 local, Worker na 8787, tela em http://localhost:5174
```

Testes: `pnpm check` e `pnpm test`. Os testes da API sobem um D1 local zerado por teste (sem PostgreSQL nem internet).

## Publicar (uma vez)

O banco D1 `nossa-cozinha` já existe na conta. Falta:

1. **Access.** Em Zero Trust → Access → Applications → Add an application → Self-hosted: domínio `cozinha.rodnei.dev`, política *Allow* com os e-mails de vocês dois e login pelo Google (o mesmo do regua-financeira). Copie o **Application Audience (AUD) Tag** e cole em `POLICY_AUD` no `wrangler.jsonc` (não é segredo).
2. **GitHub.** Em Settings → Secrets and variables → Actions do repositório: `CLOUDFLARE_API_TOKEN` (modelo "Edit Cloudflare Workers", com a permissão **D1: Edit** acrescentada) e `CLOUDFLARE_ACCOUNT_ID`. Podem ser os mesmos do regua-financeira, se o token tiver D1.
3. **Merge na `main`.** O GitHub Actions roda os testes, aplica as migrações no D1 remoto e publica o Worker com o domínio `cozinha.rodnei.dev`.
4. **Moradores.** No painel da Cloudflare, Workers → nossa-cozinha → Settings → Variables and Secrets → Add → *Secret* `MORADORES` = `rodnei=seu@gmail.com,erika=dela@gmail.com` (ou `npx wrangler secret put MORADORES`). Fica fora do repositório, que é público.

Depois disso, cada merge na `main` publica sozinho.

## Fontes do guia de congelamento

- [Freezing combination main dishes — Kansas State University Extension](https://extension.k-state.edu/humannutrition/nutrition-topics/eatingwell-budget/makeaheadmeals-documents/freezingcombinationdishes.pdf)
- [Freezer tips fact sheet — Mississippi State University Extension](https://extension.msstate.edu/publications/happyhealthy-fact-sheet-freezer-tips)
