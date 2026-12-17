CREATE TABLE `compras` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`semana_id` integer NOT NULL,
	`ingrediente_id` integer,
	`texto` text,
	`quantidade` real,
	`unidade` text,
	`secao` text NOT NULL,
	`loja` text NOT NULL,
	`zero_lactose` integer DEFAULT false NOT NULL,
	`comprado` integer DEFAULT false NOT NULL,
	`receitas` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`semana_id`) REFERENCES `semanas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingrediente_id`) REFERENCES `ingredientes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `passos` (
	`receita_id` integer NOT NULL,
	`ordem` integer NOT NULL,
	`texto` text NOT NULL,
	`equipamento` text NOT NULL,
	`minutos` integer NOT NULL,
	`pode_paralelo` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`receita_id`, `ordem`),
	FOREIGN KEY (`receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `refeicoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`semana_id` integer NOT NULL,
	`dia` integer NOT NULL,
	`momento` text NOT NULL,
	`pessoa` text NOT NULL,
	`receita_id` integer,
	`acompanhamentos` text DEFAULT '[]' NOT NULL,
	`fixada` integer DEFAULT false NOT NULL,
	`comida_em` text,
	FOREIGN KEY (`semana_id`) REFERENCES `semanas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `refeicoes_unica` ON `refeicoes` (`semana_id`,`dia`,`momento`,`pessoa`);--> statement-breakpoint
CREATE TABLE `semanas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`segunda` text NOT NULL,
	`status` text DEFAULT 'rascunho' NOT NULL,
	`doce_receita_id` integer,
	`aprovada_em` text,
	`domingo_feito_em` text,
	FOREIGN KEY (`doce_receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `semanas_segunda_unique` ON `semanas` (`segunda`);--> statement-breakpoint
ALTER TABLE `receitas` ADD `papel` text;