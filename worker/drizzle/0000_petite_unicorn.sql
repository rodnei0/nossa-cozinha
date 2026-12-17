CREATE TABLE `ingredientes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chave` text,
	`nome` text NOT NULL,
	`nome_busca` text NOT NULL,
	`secao` text NOT NULL,
	`loja` text NOT NULL,
	`lactose` text NOT NULL,
	`bloqueado` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ingredientes_chave_unique` ON `ingredientes` (`chave`);--> statement-breakpoint
CREATE UNIQUE INDEX `ingredientes_nome_busca_unique` ON `ingredientes` (`nome_busca`);--> statement-breakpoint
CREATE TABLE `moradores` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`limite_lactose` integer
);
--> statement-breakpoint
CREATE TABLE `receita_itens` (
	`receita_id` integer NOT NULL,
	`ordem` integer NOT NULL,
	`ingrediente_id` integer NOT NULL,
	`quantidade` real,
	`unidade` text,
	PRIMARY KEY(`receita_id`, `ordem`),
	FOREIGN KEY (`receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingrediente_id`) REFERENCES `ingredientes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `receita_itens_unico` ON `receita_itens` (`receita_id`,`ingrediente_id`);--> statement-breakpoint
CREATE TABLE `receitas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chave` text,
	`nome` text NOT NULL,
	`tipo` text NOT NULL,
	`refeicao` text NOT NULL,
	`lactose` text NOT NULL,
	`congela` text NOT NULL,
	`congela_nota` text,
	`prazo_meses` integer,
	`finalizacao` text NOT NULL,
	`favorita` integer DEFAULT false NOT NULL,
	`arquivada` integer DEFAULT false NOT NULL,
	`criada_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `receitas_chave_unique` ON `receitas` (`chave`);