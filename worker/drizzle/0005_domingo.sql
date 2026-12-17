CREATE TABLE `baixas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`refeicao_id` integer,
	`porcao_id` integer NOT NULL,
	`quantidade` integer NOT NULL,
	`em` text NOT NULL,
	FOREIGN KEY (`refeicao_id`) REFERENCES `refeicoes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`porcao_id`) REFERENCES `porcoes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `porcoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`receita_id` integer NOT NULL,
	`semana_id` integer,
	`quantidade` integer NOT NULL,
	`unidade` text NOT NULL,
	`feita_em` text NOT NULL,
	`vence_em` text,
	`local` text DEFAULT 'congelador' NOT NULL,
	`status` text DEFAULT 'ativa' NOT NULL,
	FOREIGN KEY (`receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`semana_id`) REFERENCES `semanas`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `roteiro` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`semana_id` integer NOT NULL,
	`posicao` integer NOT NULL,
	`receita_id` integer NOT NULL,
	`texto` text NOT NULL,
	`equipamento` text NOT NULL,
	`minutos` integer NOT NULL,
	`pode_paralelo` integer DEFAULT false NOT NULL,
	`inicio_em` text,
	`fim_em` text,
	`feito_em` text,
	FOREIGN KEY (`semana_id`) REFERENCES `semanas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `roteiro_semana_posicao` ON `roteiro` (`semana_id`,`posicao`);