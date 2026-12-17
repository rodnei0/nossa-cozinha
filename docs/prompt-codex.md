Você vai continuar o desenvolvimento do **Nossa Cozinha** (repositório `rodnei0/nossa-cozinha`), o app de alimentação do Rodnei e da Erika, e entregar tudo o que falta: entregas 2, 3, 4 e 5 da especificação.

## Leia antes de começar

1. `AGENTS.md`: regras do projeto (stack, convenções, o que nunca fazer). Siga à risca.
2. `docs/especificacao.md`: o produto inteiro, regras do cardápio, modelo de dados e entregas.
3. `docs/telas/*.html`: as telas aprovadas (abra no navegador em 390×844). O app tem que ficar com essa cara: mesma estrutura, textos, cores, espaçamentos e barra de navegação.
4. O código atual (entrega 1, já em produção em `https://cozinha.rodnei.dev`): `worker/` (Hono + Drizzle no D1), `web/` (Vite + TS sem framework), `comum/` (tipos e regras compartilhadas), testes em `worker/test` e `web/src/*.test.ts`.

## Como trabalhar

- **Uma entrega por PR**, na ordem 2 → 3 → 4 → 5, cada uma num branch próprio a partir da `main` atualizada (`entrega-2-semana-compras`, `entrega-3-ia`, `entrega-4-domingo-congelador`, `entrega-5-integracao`). Se o PR anterior ainda não tiver sido aceito, crie o próximo a partir do branch anterior e diga isso na descrição.
- Tudo em **português**: código novo, nomes, commits, branches, PRs e textos da tela.
- Antes de abrir cada PR: `pnpm install`, `pnpm check`, `pnpm test` e `pnpm build` passando. Teste novo para cada regra nova (API no D1 local, como em `worker/test/apoio.ts`; funções puras em `comum/` ou `web/src`).
- Mudou o banco: `pnpm --filter worker db:gerar`. Nunca edite migração já publicada (`0000`, `0001`). Dados novos de semente (quantidades, passos) vão numa **migração nova** gerada por script, no mesmo padrão de `worker/scripts/semente-sql.ts`, sem sobrescrever o que os dois mudaram pela tela.
- D1 não tem transação interativa: escritas que precisam ser atômicas vão em `db.batch([...])`.
- HTML só pelo template `html` de `web/src/html.ts`. Nada de framework novo na tela.
- Não invente prazos de congelamento, números de saúde ou dados que não estejam na especificação. Quantidades das receitas: valores caseiros comuns por porção, para 2 pessoas, coerentes com a meta de 5 almoços e 5 jantas por pessoa.
- Segredos nunca no repositório (ele é público): e-mails, chaves de API e tokens são secrets do Worker. Se uma entrega precisar de um secret novo, documente no README e na descrição do PR como o Rodnei cria (painel da Cloudflare → Worker `nossa-cozinha` → Settings → Variables and Secrets → tipo **Secret**).
- Na descrição de cada PR: o que entrou, o que ele precisa fazer (secrets, configurações), o que ficou de fora e por quê, e como testar no celular.
- Atualize o README a cada entrega (seção "Entrega N", no estilo da entrega 1).

## Entrega 2 — Semana e compras

- Preencher `quantidade` e `unidade` dos itens das 32 receitas e criar a tabela `passos` (modo de preparo com equipamento, minutos e se pode rodar em paralelo), com as 32 receitas preenchidas. Mostrar quantidades e passos na tela da receita e permitir editar.
- Tabelas `semanas` e `refeicoes`. Montagem manual da semana (seg–sex × almoço/janta) escolhendo receitas, com as regras de `docs/especificacao.md` validadas em `comum/regras.ts`: almoço "comida", janta lanche, bloqueados nunca, limite de lactose do Rodnei (aviso e bloqueio ao passar), até 1 doce, proteína repetida no máximo 3 vezes.
- Aprovar a semana gera a lista de compras (`compras`): soma das quantidades por ingrediente, agrupada por seção e loja, versão zero lactose para itens "troca", item avulso, marcar comprado.
- Telas **Semana**, **Compras** e **Hoje** iguais a `docs/telas/`. Nova barra de navegação (Hoje, Semana, Compras, Domingo, Congelador), com Domingo e Congelador mostrando "em breve" até a entrega 4. Receitas, Ingredientes e Guia acessíveis a partir de Semana e Hoje.

## Entrega 3 — IA (Gemini)

- Chamada ao Gemini pela API do Google (secret `GEMINI_API_KEY`; o Rodnei usa o crédito do Google AI Pro). Use o modelo Gemini mais recente disponível para essa chave e deixe o nome do modelo numa variável do `wrangler.jsonc`.
- "Sugerir de novo" monta a semana inteira; "Pedido livre" aceita texto ("essa semana quero cabotiá"); trocar um prato sugere alternativas. Entrada: regras, banco de receitas, estoque do congelador (quando existir) e as 2 últimas semanas. Saída em JSON validado no Worker pelas mesmas regras de `comum/regras.ts`; se violar, pede de novo (no máximo 2 vezes) antes de mostrar.
- A IA pode propor receitas novas no formato do banco; só entram depois de aprovadas na tela.
- Testes com o Gemini falso (nunca chamar a API de verdade nos testes).

## Entrega 4 — Domingo e congelador

- Roteiro do domingo a partir dos `passos` das receitas da semana: ordem que aproveita pressão, airfryer e fogão em paralelo, timers, passo atual em destaque, concluir passo, finalizar o domingo (marca `domingo_feito_em`).
- Ao finalizar, as porções entram no estoque (`porcoes`) com `vence_em` pelo prazo da receita.
- Tela **Congelador** igual a `docs/telas/congelador.html`: ingredientes-base e pratos prontos, aviso do que vence, "Montar refeição com o que tem" (regra do almoço, dá baixa nas porções).
- Na **Hoje**: marcar como comido dá baixa; aviso à noite do que passar do congelador para a geladeira; lembrete de lactase no dia da refeição "contém lactose" do Rodnei; sequência de domingos.

## Entrega 5 — Integração com o Nossa Rotina

- Neste repositório: `/api/integracao/*` para o Nossa Rotina ler o cardápio do dia, a lista de compras da semana e o estado do domingo, autenticado por um token compartilhado (secret `TOKEN_INTEGRACAO`). O Access bloqueia tudo por padrão: documente a criação de um **Service Token** do Access para essa rota (ou a política que libera só esse caminho com o token) e confira o token também no Worker.
- No repositório `rodnei0/nossa-rotina` (outro PR, seguindo o `CLAUDE.md` de lá): buscar esses dados e mostrar o cardápio do dia e o preparo de domingo na TV, e os itens da semana na lista de compras. Se você não tiver acesso a esse repositório, entregue só o lado daqui e descreva no PR o que falta lá.

## Ao terminar cada entrega

Responda com: link do PR, o que mudou para quem usa, o que o Rodnei precisa fazer para publicar (merge, secrets) e o que ficou pendente.
