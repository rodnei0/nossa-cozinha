CREATE TABLE `propostas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dados` text NOT NULL,
	`motivo` text,
	`criada_em` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
