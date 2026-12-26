CREATE TABLE `ideas` (
	`owner_id` text NOT NULL,
	`idea_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`de` text DEFAULT '[]' NOT NULL,
	`antes` integer DEFAULT 0 NOT NULL,
	`fecha` text NOT NULL,
	`cuando` text NOT NULL,
	`estado` text DEFAULT 'haciendo' NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `idea_id`),
	CONSTRAINT "idea_estado_valido" CHECK("ideas"."estado" in ('haciendo', 'hecha', 'no'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ideas_haciendo` ON `ideas` (`owner_id`, `tipo`) WHERE "ideas"."estado" = 'haciendo';
--> statement-breakpoint
ALTER TABLE `negocio` ADD `oficio` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `tareas` ADD `fuentes` text DEFAULT '[]' NOT NULL;
