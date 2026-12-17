# Especificação — Nossa Cozinha

App de alimentação de Rodnei e Erika, só para os dois. Planeja a semana de comida: cardápio, lista de compras, preparo no domingo e estoque do congelador. Meta mínima: 5 almoços e 5 jantas por pessoa (20 refeições) preparados num domingo.

As telas aprovadas estão em `docs/telas/` (HTML estático, 390×844, abra no navegador). O visual do app deve seguir essas telas.

## Decisões tomadas

| Tema | Decisão |
| --- | --- |
| Onde vive | App próprio (este repositório), integrado ao Nossa Rotina (rodnei0/nossa-rotina) |
| Infra | Cloudflare Worker + D1, em `cozinha.rodnei.dev`, login pelo Cloudflare Access |
| Formato do preparo | Misto: base de ingredientes congelados (matriz) + alguns pratos/lanches prontos |
| Quem decide o cardápio | A IA (Gemini) sugere, os dois ajustam e aprovam |
| Nutrição | Equilíbrio do prato, sem contar calorias |
| Gamificação | Básica: check do domingo e sequência de semanas. Conquistas depois |
| Cozinha | Geladeira com congelador (sem freezer separado), airfryer, panela de pressão elétrica |
| Compras | Supermercado e atacarejo |

## Regras do cardápio

- **Almoço é "comida":** arroz + feijão (ou outra leguminosa) + UMA proteína + legume + salada. Prato completo (strogonoff) substitui proteína e legume; arroz e salada continuam.
- **Janta é lanche equilibrado:** hambúrguer caseiro, torta de frango, sanduíche, wrap, panqueca, esfiha, pizza. Cada lanche tem proteína e algum vegetal.
- **Salada simples:** alface, tomate, pepino, repolho. Não congela: geladeira por 3 a 4 dias.
- **Ingredientes simples**, que se pedem no mercado sem complicação. Favoritos: strogonoff, carne moída, frango xadrez, frango frito, bife, abobrinha, abóbora cabotiá (combina com carne vermelha assada).
- **Nunca sugerir:** fígado e beterraba (ingredientes `bloqueado`).
- **Lactose (Rodnei):** etiqueta por receita `sem` < `troca` < `contem`. No máximo 1 refeição "contém lactose" por semana para o Rodnei (`moradores.limite_lactose`); a Erika não tem limite. A lista de compras pede a versão zero lactose dos itens "troca". No dia da refeição "contém", lembrar da lactase.
- **Doces:** até 1 receita doce por semana (bolo ou cookie), em porções individuais. Sem pegada fitness, só sem exagero.
- **Variedade:** a mesma proteína no máximo 3 vezes na semana; o mesmo prato pronto não se repete em 2 semanas seguidas, salvo se fixado.

## Ciclo da semana

1. Quinta ou sexta: a IA sugere o cardápio da semana seguinte, olhando o estoque do congelador.
2. Os dois trocam pratos e aprovam.
3. Ao aprovar: o app gera a lista de compras e o roteiro do domingo.
4. Sábado: compras no supermercado ou atacarejo, marcando no celular.
5. Domingo: preparo guiado pelo roteiro; ao terminar, as porções entram no estoque.
6. Segunda a sexta: cada refeição comida dá baixa no estoque; o app avisa na véspera o que descongelar.

## Telas

| Tela | Arquivo | O que mostra | Ações |
| --- | --- | --- | --- |
| Hoje | `docs/telas/hoje.html` | Almoço e janta do dia, como finalizar, sequência de domingos, lactose da semana, o que passar do congelador para a geladeira à noite | Marcar como comido, trocar por outra do estoque, ver receita |
| Semana | `docs/telas/semana.html` | Grade seg–sex × almoço/janta, etiqueta de lactose por refeição, contador de lactose, doce da semana | Sugerir de novo (IA), pedido livre, trocar/fixar prato, aprovar e gerar lista |
| Compras | `docs/telas/compras.html` | Lista por seção do mercado, abas Supermercado/Atacarejo, progresso | Marcar comprado, item avulso, ver de qual receita veio |
| Domingo | `docs/telas/domingo.html` | Roteiro em ordem, o que está em cada equipamento (pressão, airfryer, fogão) com timers, passo atual em destaque, próximos passos | Iniciar timer, concluir passo, finalizar o domingo |
| Congelador | `docs/telas/congelador.html` | Estoque: ingredientes-base (cubos, porções) e pratos prontos, com data e prazo; aviso do que vence | Dar baixa, ajustar, "Montar refeição com o que tem" |
| Receitas, Ingredientes, Guia | já existem (entrega 1) | Banco de receitas, ingredientes com bloqueio, guia de congelamento | Já implementadas |

Barra de navegação de baixo: Hoje, Semana, Compras, Domingo, Congelador (como nas telas). Receitas, Ingredientes e Guia ficam acessíveis a partir de Semana/Hoje (link ou menu).

**Montar refeição com o que tem (matriz):** combina porções do estoque seguindo a regra do almoço (carboidrato + leguminosa + proteína + legume) e dá baixa em cada porção usada.

## Modelo de dados (entregas 2 a 4)

Já existem: `moradores`, `ingredientes`, `receitas`, `receita_itens`. A acrescentar:

| Entidade | Campos principais | Observações |
| --- | --- | --- |
| `receita_itens` | quantidade, unidade (já existem, hoje nulos) | Preencher as 32 receitas com quantidades por porção |
| `passos` | receita_id, ordem, texto, equipamento (pressao, airfryer, fogao, forno, nenhum), minutos, pode_paralelo | Modo de preparo e base do roteiro do domingo |
| `semanas` | id, segunda (data), status (rascunho, aprovada, preparada, encerrada), aprovada_em, domingo_feito_em | Uma por semana |
| `refeicoes` | semana_id, dia (1–5), momento (almoco/janta), pessoa (ambos/rodnei/erika), receita_id ou montagem (lista de porções), fixada, comida_em | Prato pronto ou montagem da matriz |
| `porcoes` | id, receita_id, quantidade, unidade (cubo, pote, saco, fatia, unidade), feita_em, vence_em, local (congelador/geladeira), status | Estoque. `vence_em` = feita_em + prazo_meses da receita (geladeira: dias da nota) |
| `compras` | semana_id, ingrediente_id ou texto_livre, quantidade, unidade, secao, loja, comprado, receitas (de onde veio) | Gerada ao aprovar a semana |
| `roteiros` | semana_id, passos ordenados (receita, equipamento, horário previsto), iniciado_em, concluido_em | Montado a partir de `passos` |

Regras calculadas: lactose da semana = refeições do Rodnei com etiqueta "contem"; sequência = semanas consecutivas com `domingo_feito_em`.

## Integração com o Nossa Rotina (entrega 5)

O Nossa Rotina roda no homelab (Express + PostgreSQL, `casa.rodnei.dev` via Cloudflare Tunnel), com contas `rodnei` e `erika`, lista "do que acabou", rotina fixa "Cozinhar as marmitas da semana" no domingo e uma tela da casa (TV). Integração:

| Ponto | Como |
| --- | --- |
| API de integração | `/api/integracao/*` neste Worker, autenticada por token compartilhado (secret `TOKEN_INTEGRACAO`), fora do Access via Service Token do Access ou rota liberada só para esse token |
| Lista de compras | Os itens da semana aparecem na lista do Nossa Rotina (o Nossa Rotina busca daqui) |
| Domingo | O Nossa Rotina mostra o preparo de domingo e o cardápio do dia na TV |
| Casa 3D | Avatar cozinhando durante o preparo (lado do Nossa Rotina) |

As mudanças no Nossa Rotina vão num PR separado naquele repositório.

## Entregas

1. **Base** (feita): Worker + D1 + Access, receitas, ingredientes, lactose, guia.
2. **Semana e compras:** quantidades e passos das 32 receitas; montagem manual da semana com as regras; lista de compras por seção e loja; telas Semana, Compras e Hoje (sem estoque ainda); nova navegação.
3. **IA:** sugestão da semana pelo Gemini, troca de prato com um toque, pedido livre, criação de receitas novas (só entram depois de aprovadas).
4. **Domingo e congelador:** roteiro com timers, estoque de porções, aviso de descongelar, "montar refeição com o que tem", baixa ao comer; check do domingo e sequência.
5. **Integração:** API para o Nossa Rotina, cardápio do dia e domingo na TV, lista unificada.

## Fontes do guia de congelamento

- Kansas State University Extension — Freezing combination main dishes
- Mississippi State University Extension — Freezer tips fact sheet
