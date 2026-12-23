CREATE TABLE `actualizaciones` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`avisar` integer DEFAULT 1 NOT NULL,
	`revisado` text DEFAULT '' NOT NULL,
	`publicadas` text DEFAULT '[]' NOT NULL,
	`saltada` text DEFAULT '' NOT NULL,
	`despues` text DEFAULT '' NOT NULL
);
