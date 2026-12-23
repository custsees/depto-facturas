CREATE TABLE `negocio` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`idioma` text DEFAULT 'es' NOT NULL,
	`zona` text NOT NULL,
	`dias_pago` integer NOT NULL,
	`formas_pago` text NOT NULL,
	`impuesto_pb` integer DEFAULT 0 NOT NULL,
	`primer_numero` integer DEFAULT 1 NOT NULL,
	`saldo_centavos` integer DEFAULT 0 NOT NULL,
	`saldo_fecha` text NOT NULL,
	`saldo_en` text NOT NULL,
	`permiso` text DEFAULT 'lectura' NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "negocio_idioma_valido" CHECK("negocio"."idioma" in ('es', 'en')),
	CONSTRAINT "negocio_permiso_valido" CHECK("negocio"."permiso" in ('lectura', 'borradores', 'aprobacion'))
);
--> statement-breakpoint
CREATE TABLE `clientes` (
	`owner_id` text NOT NULL,
	`cliente_id` integer NOT NULL,
	`clave` text NOT NULL,
	`nombre` text NOT NULL,
	`idioma` text DEFAULT 'es' NOT NULL,
	`telefono` text DEFAULT '' NOT NULL,
	`correo` text DEFAULT '' NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `cliente_id`),
	CONSTRAINT "cliente_idioma_valido" CHECK("clientes"."idioma" in ('es', 'en'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `clientes_clave` ON `clientes` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `facturas` (
	`owner_id` text NOT NULL,
	`factura_id` integer NOT NULL,
	`numero` integer,
	`cliente_id` integer NOT NULL,
	`emision` text NOT NULL,
	`vence` text NOT NULL,
	`impuesto_pb` integer DEFAULT 0 NOT NULL,
	`subtotal_centavos` integer NOT NULL,
	`impuesto_centavos` integer NOT NULL,
	`total_centavos` integer NOT NULL,
	`nota` text DEFAULT '' NOT NULL,
	`estado` text DEFAULT 'borrador' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`creado_por` text NOT NULL,
	`creado` text NOT NULL,
	`clave` text,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `factura_id`),
	FOREIGN KEY (`owner_id`,`cliente_id`) REFERENCES `clientes`(`owner_id`,`cliente_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "factura_total_valido" CHECK("facturas"."total_centavos" > 0 and "facturas"."total_centavos" = "facturas"."subtotal_centavos" + "facturas"."impuesto_centavos"),
	CONSTRAINT "factura_estado_valido" CHECK("facturas"."estado" in ('borrador', 'aprobada', 'anulada', 'descartada')),
	CONSTRAINT "factura_numero_valido" CHECK(("facturas"."estado" in ('aprobada', 'anulada')) = ("facturas"."numero" is not null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `facturas_numero` ON `facturas` (`owner_id`, `es_ejemplo`, `numero`);
--> statement-breakpoint
CREATE UNIQUE INDEX `facturas_clave` ON `facturas` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `partidas` (
	`owner_id` text NOT NULL,
	`factura_id` integer NOT NULL,
	`linea` integer NOT NULL,
	`descripcion` text NOT NULL,
	`cantidad_centesimas` integer NOT NULL,
	`precio_centavos` integer NOT NULL,
	`importe_centavos` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `factura_id`, `linea`),
	FOREIGN KEY (`owner_id`,`factura_id`) REFERENCES `facturas`(`owner_id`,`factura_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `pagos` (
	`owner_id` text NOT NULL,
	`pago_id` integer NOT NULL,
	`factura_id` integer NOT NULL,
	`fecha` text NOT NULL,
	`importe_centavos` integer NOT NULL,
	`metodo` text DEFAULT '' NOT NULL,
	`estado` text NOT NULL,
	`creado_por` text NOT NULL,
	`creado` text NOT NULL,
	`clave` text,
	PRIMARY KEY(`owner_id`, `pago_id`),
	FOREIGN KEY (`owner_id`,`factura_id`) REFERENCES `facturas`(`owner_id`,`factura_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "pago_importe_valido" CHECK("pagos"."importe_centavos" > 0),
	CONSTRAINT "pago_estado_valido" CHECK("pagos"."estado" in ('propuesto', 'confirmado', 'rechazado', 'anulado'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pagos_clave` ON `pagos` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE INDEX `pagos_factura` ON `pagos` (`owner_id`, `factura_id`);
--> statement-breakpoint
CREATE TABLE `recordatorios` (
	`owner_id` text NOT NULL,
	`recordatorio_id` integer NOT NULL,
	`factura_id` integer NOT NULL,
	`texto` text NOT NULL,
	`estado` text DEFAULT 'pendiente' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`creado_por` text NOT NULL,
	`creado` text NOT NULL,
	PRIMARY KEY(`owner_id`, `recordatorio_id`),
	FOREIGN KEY (`owner_id`,`factura_id`) REFERENCES `facturas`(`owner_id`,`factura_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "recordatorio_estado_valido" CHECK("recordatorios"."estado" in ('pendiente', 'aprobado', 'enviado', 'rechazado', 'cancelado'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `recordatorios_pendiente` ON `recordatorios` (`owner_id`, `factura_id`) WHERE "recordatorios"."estado" = 'pendiente';
--> statement-breakpoint
CREATE TABLE `cuentas` (
	`owner_id` text NOT NULL,
	`cuenta_id` integer NOT NULL,
	`nombre` text NOT NULL,
	`vence` text NOT NULL,
	`dia` integer NOT NULL,
	`importe_centavos` integer NOT NULL,
	`repite` text DEFAULT 'no' NOT NULL,
	`estado` text DEFAULT 'pendiente' NOT NULL,
	`clave` text,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `cuenta_id`),
	CONSTRAINT "cuenta_importe_valido" CHECK("cuentas"."importe_centavos" > 0),
	CONSTRAINT "cuenta_repite_valido" CHECK("cuentas"."repite" in ('no', 'semana', 'quincena', 'mes')),
	CONSTRAINT "cuenta_estado_valido" CHECK("cuentas"."estado" in ('pendiente', 'pagada', 'quitada'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cuentas_clave` ON `cuentas` (`owner_id`, `clave`);
--> statement-breakpoint
CREATE TABLE `cuentas_pagadas` (
	`owner_id` text NOT NULL,
	`cuenta_id` integer NOT NULL,
	`vence` text NOT NULL,
	`fecha` text NOT NULL,
	`importe_centavos` integer NOT NULL,
	`creado` text NOT NULL,
	PRIMARY KEY(`owner_id`, `cuenta_id`, `vence`),
	FOREIGN KEY (`owner_id`,`cuenta_id`) REFERENCES `cuentas`(`owner_id`,`cuenta_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `actividad` (
	`owner_id` text NOT NULL,
	`actividad_id` integer NOT NULL,
	`cuando` text NOT NULL,
	`quien` text NOT NULL,
	`accion` text NOT NULL,
	`factura_id` integer,
	`antes` text DEFAULT '' NOT NULL,
	`despues` text DEFAULT '' NOT NULL,
	`es_ejemplo` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `actividad_id`),
	CONSTRAINT "actividad_quien_valido" CHECK("actividad"."quien" in ('persona', 'asistente'))
);
