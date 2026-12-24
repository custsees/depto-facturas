CREATE TABLE `reglas_apartado` (
	`owner_id` text NOT NULL,
	`desde` text NOT NULL,
	`porcentaje_pb` integer NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `desde`),
	CONSTRAINT "regla_porcentaje_valido" CHECK("reglas_apartado"."porcentaje_pb" between 0 and 6000)
);
--> statement-breakpoint
CREATE TABLE `apartados` (
	`owner_id` text NOT NULL,
	`apartado_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`fecha` text NOT NULL,
	`importe_centavos` integer NOT NULL,
	`nota` text DEFAULT '' NOT NULL,
	`estado` text DEFAULT 'bien' NOT NULL,
	`creado` text NOT NULL,
	`clave` text,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `apartado_id`),
	CONSTRAINT "apartado_tipo_valido" CHECK("apartados"."tipo" in ('apartado', 'pagado')),
	CONSTRAINT "apartado_estado_valido" CHECK("apartados"."estado" in ('bien', 'anulado')),
	CONSTRAINT "apartado_importe_valido" CHECK("apartados"."importe_centavos" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `apartados_clave` ON `apartados` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `ayudantes` (
	`owner_id` text NOT NULL,
	`ayudante_id` integer NOT NULL,
	`clave` text NOT NULL,
	`nombre` text NOT NULL,
	`w9` integer DEFAULT 0 NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `ayudante_id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ayudantes_clave` ON `ayudantes` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `servicios` (
	`owner_id` text NOT NULL,
	`servicio_id` integer NOT NULL,
	`clave` text NOT NULL,
	`es` text NOT NULL,
	`en` text NOT NULL,
	`precio_centavos` integer NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `servicio_id`),
	CONSTRAINT "servicio_precio_valido" CHECK("servicios"."precio_centavos" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `servicios_clave` ON `servicios` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `mensajes` (
	`owner_id` text NOT NULL,
	`mensaje_id` integer NOT NULL,
	`clave` text NOT NULL,
	`titulo_es` text NOT NULL,
	`titulo_en` text NOT NULL,
	`es` text NOT NULL,
	`en` text NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `mensaje_id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mensajes_clave` ON `mensajes` (`owner_id`, `clave`);
--> statement-breakpoint
ALTER TABLE `cuentas` ADD `ayudante_id` integer;
--> statement-breakpoint
ALTER TABLE `cuentas_pagadas` ADD `metodo` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `cuentas_propuestas` ADD `ayudante` text DEFAULT '' NOT NULL;
