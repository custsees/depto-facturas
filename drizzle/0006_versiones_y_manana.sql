CREATE TABLE `versiones` (
	`owner_id` text NOT NULL,
	`version` text NOT NULL,
	`instalada` text DEFAULT '' NOT NULL,
	`saltada` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`owner_id`, `version`)
);
--> statement-breakpoint
CREATE TABLE `manana` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`hora` text DEFAULT '07:00' NOT NULL,
	`dias` text DEFAULT 'laborables' NOT NULL,
	`ultimo` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cuentas_propuestas` (
	`owner_id` text NOT NULL,
	`propuesta_id` integer NOT NULL,
	`nombre` text NOT NULL,
	`importe_centavos` integer NOT NULL,
	`vence` text NOT NULL,
	`repite` text DEFAULT 'no' NOT NULL,
	`pagada` integer DEFAULT 0 NOT NULL,
	`estado` text DEFAULT 'propuesta' NOT NULL,
	`creado_por` text NOT NULL,
	`creado` text NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `propuesta_id`),
	CONSTRAINT "propuesta_importe_valido" CHECK("cuentas_propuestas"."importe_centavos" > 0),
	CONSTRAINT "propuesta_estado_valido" CHECK("cuentas_propuestas"."estado" in ('propuesta', 'agregada', 'rechazada'))
);
--> statement-breakpoint
ALTER TABLE `tareas` ADD `medio` text DEFAULT '' NOT NULL;
