CREATE TABLE `estimados` (
	`owner_id` text NOT NULL,
	`estimado_id` integer NOT NULL,
	`numero` integer,
	`cliente_id` integer NOT NULL,
	`emision` text NOT NULL,
	`vence` text NOT NULL,
	`impuesto_pb` integer DEFAULT 0 NOT NULL,
	`subtotal_centavos` integer NOT NULL,
	`impuesto_centavos` integer NOT NULL,
	`total_centavos` integer NOT NULL,
	`deposito_centavos` integer DEFAULT 0 NOT NULL,
	`nota` text DEFAULT '' NOT NULL,
	`estado` text DEFAULT 'borrador' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`factura_id` integer,
	`creado_por` text NOT NULL,
	`creado` text NOT NULL,
	`clave` text,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `estimado_id`),
	CONSTRAINT "estimado_total_valido" CHECK("estimados"."total_centavos" > 0 and "estimados"."total_centavos" = "estimados"."subtotal_centavos" + "estimados"."impuesto_centavos"),
	CONSTRAINT "estimado_deposito_valido" CHECK("estimados"."deposito_centavos" between 0 and "estimados"."total_centavos"),
	CONSTRAINT "estimado_estado_valido" CHECK("estimados"."estado" in ('borrador', 'aprobado', 'aceptado', 'rechazado', 'descartado', 'facturado')),
	CONSTRAINT "estimado_factura_valida" CHECK(("estimados"."estado" = 'facturado') = ("estimados"."factura_id" is not null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `estimados_numero` ON `estimados` (`owner_id`, `es_ejemplo`, `numero`);
--> statement-breakpoint
CREATE UNIQUE INDEX `estimados_clave` ON `estimados` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `partidas_estimado` (
	`owner_id` text NOT NULL,
	`estimado_id` integer NOT NULL,
	`linea` integer NOT NULL,
	`descripcion` text NOT NULL,
	`cantidad_centesimas` integer NOT NULL,
	`precio_centavos` integer NOT NULL,
	`importe_centavos` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `estimado_id`, `linea`),
	FOREIGN KEY (`owner_id`,`estimado_id`) REFERENCES `estimados`(`owner_id`,`estimado_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `logos` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`tipo` text NOT NULL,
	`datos` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `facturas` ADD `deposito_centavos` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `negocio` ADD `enlace_pago` text DEFAULT '' NOT NULL;
