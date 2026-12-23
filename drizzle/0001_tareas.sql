CREATE TABLE `tareas` (
	`owner_id` text NOT NULL,
	`tarea_id` integer NOT NULL,
	`area` text NOT NULL,
	`texto` text NOT NULL,
	`estado` text NOT NULL,
	`via` text NOT NULL,
	`respuesta` text DEFAULT '' NOT NULL,
	`problema` text DEFAULT '' NOT NULL,
	`falta_permiso` text DEFAULT '' NOT NULL,
	`guardados` text DEFAULT '[]' NOT NULL,
	`creado` text NOT NULL,
	`terminado` text,
	`clave` text,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `tarea_id`),
	CONSTRAINT "tarea_estado_valido" CHECK("tareas"."estado" in ('trabajando', 'espera', 'lista', 'fallo')),
	CONSTRAINT "tarea_via_valida" CHECK("tareas"."via" in ('sitio', 'openai', 'chatgpt'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tareas_clave` ON `tareas` (`owner_id`, `clave`);
