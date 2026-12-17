CREATE TABLE `blocos` (
	`semana_id` integer NOT NULL,
	`receita_id` integer NOT NULL,
	`porcoes` integer NOT NULL,
	`fixado` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`semana_id`, `receita_id`),
	FOREIGN KEY (`semana_id`) REFERENCES `semanas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`receita_id`) REFERENCES `receitas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `comidas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`data` text NOT NULL,
	`momento` text NOT NULL,
	`pessoa` text NOT NULL,
	`receitas` text DEFAULT '[]' NOT NULL,
	`em` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `baixas` ADD `comida_id` integer REFERENCES comidas(id);