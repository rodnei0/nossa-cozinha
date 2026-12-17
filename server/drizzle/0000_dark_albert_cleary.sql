CREATE TABLE "ingredientes" (
	"id" serial PRIMARY KEY NOT NULL,
	"chave" text,
	"nome" text NOT NULL,
	"nome_busca" text NOT NULL,
	"secao" text NOT NULL,
	"loja" text NOT NULL,
	"lactose" text NOT NULL,
	"bloqueado" boolean DEFAULT false NOT NULL,
	CONSTRAINT "ingredientes_chave_unique" UNIQUE("chave"),
	CONSTRAINT "ingredientes_nome_busca_unique" UNIQUE("nome_busca")
);
--> statement-breakpoint
CREATE TABLE "moradores" (
	"id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"limite_lactose" smallint,
	CONSTRAINT "moradores_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "receita_itens" (
	"receita_id" integer NOT NULL,
	"ordem" smallint NOT NULL,
	"ingrediente_id" integer NOT NULL,
	"quantidade" numeric,
	"unidade" text,
	CONSTRAINT "receita_itens_receita_id_ordem_pk" PRIMARY KEY("receita_id","ordem")
);
--> statement-breakpoint
CREATE TABLE "receitas" (
	"id" serial PRIMARY KEY NOT NULL,
	"chave" text,
	"nome" text NOT NULL,
	"tipo" text NOT NULL,
	"refeicao" text NOT NULL,
	"lactose" text NOT NULL,
	"congela" text NOT NULL,
	"congela_nota" text,
	"prazo_meses" smallint,
	"finalizacao" text NOT NULL,
	"favorita" boolean DEFAULT false NOT NULL,
	"arquivada" boolean DEFAULT false NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receitas_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"morador_id" text NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "receita_itens" ADD CONSTRAINT "receita_itens_receita_id_receitas_id_fk" FOREIGN KEY ("receita_id") REFERENCES "public"."receitas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receita_itens" ADD CONSTRAINT "receita_itens_ingrediente_id_ingredientes_id_fk" FOREIGN KEY ("ingrediente_id") REFERENCES "public"."ingredientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_morador_id_moradores_id_fk" FOREIGN KEY ("morador_id") REFERENCES "public"."moradores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "receita_itens_unico" ON "receita_itens" USING btree ("receita_id","ingrediente_id");