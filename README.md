# Nossa Cozinha

App da alimentação do Rodnei e da Erika: cardápio da semana, lista de compras, preparo no domingo e congelador. Fica ao lado do [Nossa Rotina](https://github.com/rodnei0/nossa-rotina), com o mesmo login Google e os mesmos ids de morador.

O plano está na especificação "App de alimentação — especificação" e as telas no canvas "App de alimentação — telas".

## Entrega 1: base

- **Receitas.** As 32 receitas iniciais, com busca (pelo nome ou por ingrediente) e filtros por tipo, lactose, favoritas e "congela". Cada receita mostra os ingredientes, se congela, o prazo e como finalizar. Dá para criar, editar, favoritar e arquivar.
- **Lactose.** Cada ingrediente é *sem lactose*, *troca zero lactose* (existe versão zero e a lista de compras vai pedir essa) ou *contém lactose*. A etiqueta da receita nunca fica mais leve que a do ingrediente mais pesado; pode ficar mais pesada (a pizza da semana, com queijo comum). O Rodnei tem limite de 1 refeição "contém lactose" por semana; a Erika, nenhum. O limite passa a contar na entrega 2, com o cardápio.
- **Ingredientes.** Agrupados por seção do mercado, com onde comprar (supermercado ou atacarejo). Fígado e beterraba já vêm **bloqueados**: não entram em receita. Bloquear e liberar é um toque.
- **Guia de congelamento.** Prazos, o que não congelar, como congelar, descongelar e finalizar, com busca.

Quantidades e modo de preparo chegam na entrega 2, junto com o cardápio da semana e a lista de compras.

## Rodar no computador

```sh
pnpm install
cp .env.example .env        # LOGIN_DEV=1 e DATABASE_URL de um PostgreSQL local
pnpm dev                    # servidor na 3001, tela em http://localhost:5174
```

Na tela de entrada, em desenvolvimento, aparecem os links de login sem Google (Rodnei e Erika).

Testes: `pnpm check` e `pnpm test`. Os testes do servidor usam o banco de `TEST_DATABASE_URL` (padrão `postgres://cozinha:cozinha@localhost:5432/cozinha_teste`) e o apagam a cada teste.

## Subir no homelab

1. **Google Cloud**, no mesmo projeto do Nossa Rotina: em *Credenciais*, no cliente OAuth, adicione a origem `https://cozinha.rodnei.dev` e o redirecionamento `https://cozinha.rodnei.dev/auth/google/volta`. O login da cozinha pede só o e-mail (sem agenda).
2. **Cloudflare Zero Trust**: crie um túnel novo, com o hostname público `cozinha.rodnei.dev` apontando para `http://app:3001`. Copie o token.
3. No homelab: `git clone`, `cp .env.example .env`, preencha (`URL_PUBLICA`, `MORADORES`, `GOOGLE_*`, `POSTGRES_PASSWORD`, `TUNNEL_TOKEN`) e `docker compose up -d --build`.

O banco é separado do Nossa Rotina. A integração (lista de compras única, evento de domingo na agenda, cardápio na TV) é a entrega 5.

## Fontes do guia de congelamento

- [Freezing combination main dishes — Kansas State University Extension](https://extension.k-state.edu/humannutrition/nutrition-topics/eatingwell-budget/makeaheadmeals-documents/freezingcombinationdishes.pdf)
- [Freezer tips fact sheet — Mississippi State University Extension](https://extension.msstate.edu/publications/happyhealthy-fact-sheet-freezer-tips)
