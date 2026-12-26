// A fictional business, so the department never opens empty. Dates move with today's date.
import { hoyEn, sumarDias } from "../dinero.js";
import { marcarW9, pagarAyudante } from "./ayudantes.js";
import { Aviso } from "./comun.js";
import { aprobarEstimado, crearEstimado, moverEstimado } from "./estimados.js";
import { aprobarFactura, crearBorrador, leerFactura } from "./facturas.js";
import { agregarCuenta } from "./flujo.js";
import { anotarApartado, guardarRegla } from "./impuestos.js";
import { leerNegocio } from "./negocio.js";
import { registrarPago } from "./pagos.js";
import { guardarRecordatorio } from "./recordatorios.js";
import { TEXTOS as PALABRAS, recordatorio } from "../textos.js";

// [customer, language, issued, due, lines, payments]. Days count from today.
const FACTURAS = {
  es: [
    ["Panadería Ejemplo", "es", -45, -30, [["Letrero para la entrada", "1", "850"]], [[-28, "850", "Zelle"]]],
    ["Taller Ficticio", "es", -32, -17, [["Limpieza profunda", "1", "600"], ["Materiales", "3", "60"]], [[-15, "300", "Efectivo"]]],
    ["Sample Realty", "en", -20, -5, [["House preparation for sale", "1", "1250"]], []],
    ["Jardines de Prueba", "es", -8, 7, [["Mantenimiento mensual", "1", "480"]], []],
    ["Cafetería Inventada", "es", -4, 18, [["Instalación de estantes", "6.5", "80"], ["Madera y herrajes", "1", "210"]], [[-4, "200", "Zelle"]]],
    ["Florería de Muestra", "es", -82, -67, [["Repisas para plantas", "1", "360"]], [[-70, "360", "Zelle"]]],
  ],
  en: [
    ["Panadería Ejemplo", "es", -45, -30, [["Front entrance sign", "1", "850"]], [[-28, "850", "Zelle"]]],
    ["Taller Ficticio", "es", -32, -17, [["Deep cleaning", "1", "600"], ["Materials", "3", "60"]], [[-15, "300", "Cash"]]],
    ["Sample Realty", "en", -20, -5, [["House preparation for sale", "1", "1250"]], []],
    ["Jardines de Prueba", "es", -8, 7, [["Monthly maintenance", "1", "480"]], []],
    ["Cafetería Inventada", "es", -4, 18, [["Shelf installation", "6.5", "80"], ["Wood and hardware", "1", "210"]], [[-4, "200", "Zelle"]]],
    ["Florería de Muestra", "es", -82, -67, [["Plant shelves", "1", "360"]], [[-70, "360", "Zelle"]]],
  ],
};
// Estimates: [customer, language, issued, good until, lines, deposit, whether the customer accepted].
const ESTIMADOS = {
  es: [
    ["Salón Imaginario", "es", -6, 24, [["Remodelación del baño", "1", "1200"], ["Azulejos y materiales", "1", "350"]], "50%", false],
    ["Escuela de Ejemplo", "en", -3, 27, [["Pintura de dos salones", "2", "480"]], "50%", true],
  ],
  en: [
    ["Salón Imaginario", "es", -6, 24, [["Bathroom remodel", "1", "1200"], ["Tile and materials", "1", "350"]], "50%", false],
    ["Escuela de Ejemplo", "en", -3, 27, [["Painting of two classrooms", "2", "480"]], "50%", true],
  ],
};
const TEXTOS = {
  es: { negocio: "Servicios Ejemplo", formas: "Zelle, efectivo o cheque", borrador: ["Pintura de recepción", "1", "740"], cuentas: ["Renta del local", "Seguro del vehículo", "Ayudante"] },
  en: { negocio: "Example Services", formas: "Zelle, cash or check", borrador: ["Reception area painting", "1", "740"], cuentas: ["Shop rent", "Vehicle insurance", "Helper"] },
};

// Questions already answered, so each agent's chart has something to show: [days ago, question, desk].
const PREGUNTAS = [
  [6, "quien_debe", "cobros"], [6, "alcanza", "flujo"], [5, "por_pagar", "cuentas"], [5, "hoy", "nora"], [4, "quien_debe", "cobros"], [4, "entro", "pagos"],
  [4, "mes", "facturas"], [3, "mas_bajo", "flujo"], [3, "alcanza", "flujo"], [2, "borradores", "facturas"], [2, "quien_debe", "cobros"], [2, "hoy", "nora"],
  [1, "por_pagar", "cuentas"], [1, "entro", "pagos"], [1, "alcanza", "flujo"],
];

// The record says each example happened on its own date, not all in the minute they were loaded.
async function repartirEnDias(db, ownerId, hoy, lengua) {
  const { rapidas, trabajo } = PALABRAS[lengua];
  const filas = PREGUNTAS.map(([dias, cual, area]) => ({ area, texto: rapidas[cual].pide, cuando: `${sumarDias(hoy, -dias)}T16:00:00.000Z` }));
  await db.batch([
    db
      .prepare(
        `UPDATE actividad SET cuando = CASE accion
           WHEN 'apartado_regla' THEN (SELECT desde FROM reglas_apartado WHERE owner_id = ?1 AND es_ejemplo = 1) || 'T15:00:00.000Z'
           WHEN 'apartado_anotado' THEN (SELECT MAX(fecha) FROM apartados WHERE owner_id = ?1 AND importe_centavos = CAST(actividad.despues AS INTEGER)) || 'T18:30:00.000Z'
           WHEN 'ayudante_pagado' THEN (SELECT MAX(p.fecha) FROM cuentas_pagadas p JOIN cuentas c ON c.owner_id = p.owner_id AND c.cuenta_id = p.cuenta_id
             WHERE p.owner_id = ?1 AND c.nombre || ' · ' || p.importe_centavos = actividad.despues) || 'T22:00:00.000Z'
           WHEN 'pago_registrado' THEN (SELECT MAX(fecha) FROM pagos p WHERE p.owner_id = ?1 AND p.factura_id = actividad.factura_id) || 'T18:00:00.000Z'
           ELSE (SELECT emision FROM facturas f WHERE f.owner_id = ?1 AND f.factura_id = actividad.factura_id) || 'T16:00:00.000Z' END
         WHERE owner_id = ?1 AND es_ejemplo = 1 AND quien = 'persona' AND accion IN ('factura_creada', 'factura_aprobada', 'pago_registrado', 'apartado_regla', 'apartado_anotado', 'ayudante_pagado')`,
      )
      .bind(ownerId),
    db
      .prepare(
        `UPDATE actividad SET cuando = (SELECT e.emision FROM estimados e JOIN clientes c ON c.owner_id = e.owner_id AND c.cliente_id = e.cliente_id
           WHERE e.owner_id = ?1 AND c.nombre || ' · ' || e.total_centavos = actividad.despues) || CASE accion WHEN 'estimado_aceptado' THEN 'T21:00:00.000Z' ELSE 'T16:00:00.000Z' END
         WHERE owner_id = ?1 AND es_ejemplo = 1 AND accion IN ('estimado_creado', 'estimado_aprobado', 'estimado_aceptado')`,
      )
      .bind(ownerId),
    db
      .prepare(
        `INSERT INTO tareas (owner_id, tarea_id, area, texto, estado, via, respuesta, creado, terminado, es_ejemplo)
         SELECT ?1, (SELECT COALESCE(MAX(tarea_id), 0) FROM tareas WHERE owner_id = ?1) + key + 1, value ->> 'area', value ->> 'texto', 'lista', 'sitio', ?2,
           value ->> 'cuando', value ->> 'cuando', 1 FROM json_each(?3)`,
      )
      .bind(ownerId, trabajo.ejemplo, JSON.stringify(filas)),
  ]);
}

export async function cargarEjemplos(db, ownerId, { idioma, zona }) {
  const lengua = idioma === "en" ? "en" : "es";
  const t = TEXTOS[lengua];
  const ahora = new Date();
  // Creating the profile also works as a lock: a second click finds it there and stops.
  const { meta } = await db
    .prepare(
      `INSERT OR IGNORE INTO negocio (owner_id, nombre, idioma, zona, dias_pago, formas_pago, saldo_centavos, saldo_fecha, saldo_en, permiso, es_ejemplo, oficio)
       VALUES (?, ?, ?, ?, 15, ?, 90000, ?, ?, 'lectura', 1, 'construccion')`,
    )
    .bind(ownerId, t.negocio, lengua, zona, t.formas, hoyEn(zona, ahora), ahora.toISOString())
    .run();
  if (meta.changes === 0) throw new Aviso("ejemplos_ya", 409);
  const negocio = await leerNegocio(db, ownerId);
  const hoy = hoyEn(zona, ahora);
  // An earlier version of the office removes the examples without knowing about the tables that came later.
  await db.batch([...quitarEstimados(db, ownerId), ...NUEVAS.map((tabla) => quitarDe(db, ownerId, tabla))]);
  const datos = (cliente, idiomaCliente, emision, vence, partidas) => ({
    cliente, idioma: idiomaCliente, emision: sumarDias(hoy, emision), vence: sumarDias(hoy, vence), impuesto: "0",
    partidas: partidas.map(([descripcion, cantidad, precio]) => ({ descripcion, cantidad, precio })),
  });
  const ids = [];
  for (const [cliente, idiomaCliente, emision, vence, partidas, pagos] of FACTURAS[lengua]) {
    const id = await crearBorrador(db, ownerId, datos(cliente, idiomaCliente, emision, vence, partidas), "persona", { ejemplo: 1 });
    await aprobarFactura(db, ownerId, id, 1);
    for (const [dia, importe, metodo] of pagos) await registrarPago(db, ownerId, id, { fecha: sumarDias(hoy, dia), importe, metodo }, hoy, null);
    ids.push(id);
  }
  for (const [cliente, idiomaCliente, emision, vence, partidas, deposito, acepto] of ESTIMADOS[lengua]) {
    const id = await crearEstimado(db, ownerId, { ...datos(cliente, idiomaCliente, emision, vence, partidas), deposito }, "persona", { ejemplo: 1 });
    await aprobarEstimado(db, ownerId, id, 1, hoy);
    if (acepto) await moverEstimado(db, ownerId, id, 2, "aceptado", hoy);
  }
  await crearBorrador(db, ownerId, datos("Consultorio de Muestra", "es", 0, 15, [t.borrador]), "asistente", { ejemplo: 1 });
  const pendiente = await leerFactura(db, ownerId, ids[1], hoy);
  await guardarRecordatorio(db, ownerId, ids[1], recordatorio(pendiente, negocio, hoy), "asistente");
  const cuentas = [[9, "1100", "mes"], [14, "185", "mes"], [3, "320", "semana"]];
  for (const [i, [dia, importe, repite]] of cuentas.entries()) {
    await agregarCuenta(db, ownerId, { nombre: t.cuentas[i], importe, vence: sumarDias(hoy, dia), repite, ayudante: i === 2 ? "Marta Ejemplo" : "" }, { ejemplo: 1 });
  }
  for (const [nombre, dia, importe, metodo] of [["Marta Ejemplo", -11, "320", "zelle"], ["Marta Ejemplo", -4, "280", "zelle"], ["Luis de Prueba", -9, "180", "efectivo"]]) {
    await pagarAyudante(db, ownerId, { nombre, fecha: sumarDias(hoy, dia), importe, metodo }, hoy, { ejemplo: 1 });
  }
  await marcarW9(db, ownerId, 1, true);
  // One part of every payment since a month ago. The last one is still waiting to be set aside.
  await guardarRegla(db, ownerId, { porcentaje: "20", desde: "hoy" }, sumarDias(hoy, -30), 1);
  for (const [dia, importe] of [[-27, "170"], [-14, "60"]]) await anotarApartado(db, ownerId, { importe }, sumarDias(hoy, dia), { ejemplo: 1 });
  await repartirEnDias(db, ownerId, hoy, lengua);
  // One idea already under way, so its page shows what changed since it started.
  await db
    .prepare("INSERT INTO ideas (owner_id, idea_id, tipo, de, antes, fecha, cuando, es_ejemplo) VALUES (?, 1, 'cobrar', ?, ?, ?, ?, 1)")
    .bind(ownerId, JSON.stringify([ids[1]]), pendiente.total_centavos, sumarDias(hoy, -16), `${sumarDias(hoy, -16)}T15:00:00.000Z`)
    .run();
}

const NUEVAS = ["reglas_apartado", "apartados", "ayudantes", "servicios", "mensajes", "ideas"];
const quitarDe = (db, ownerId, tabla) => db.prepare(`DELETE FROM ${tabla} WHERE owner_id = ? AND es_ejemplo = 1`).bind(ownerId);
const quitarEstimados = (db, ownerId) => [
  db
    .prepare("DELETE FROM partidas_estimado WHERE owner_id = ?1 AND estimado_id IN (SELECT estimado_id FROM estimados WHERE owner_id = ?1 AND es_ejemplo = 1)")
    .bind(ownerId),
  quitarDe(db, ownerId, "estimados"),
];

// Removes every fictional record and nothing else.
export async function quitarEjemplos(db, ownerId) {
  const deFactura = (tabla) =>
    db
      .prepare(`DELETE FROM ${tabla} WHERE owner_id = ?1 AND factura_id IN (SELECT factura_id FROM facturas WHERE owner_id = ?1 AND es_ejemplo = 1)`)
      .bind(ownerId);
  await db.batch([
    ...quitarEstimados(db, ownerId),
    // What was tried on the example business goes with it: the logo, and what its record says without a mark.
    ...["logos", "actividad"].map((tabla) =>
      db.prepare(`DELETE FROM ${tabla} WHERE owner_id = ?1 AND EXISTS (SELECT 1 FROM negocio WHERE owner_id = ?1 AND es_ejemplo = 1)`).bind(ownerId)),
    deFactura("recordatorios"),
    deFactura("pagos"),
    deFactura("partidas"),
    db
      .prepare("DELETE FROM cuentas_pagadas WHERE owner_id = ?1 AND cuenta_id IN (SELECT cuenta_id FROM cuentas WHERE owner_id = ?1 AND es_ejemplo = 1)")
      .bind(ownerId),
    ...["tareas", "actividad", "facturas", "clientes", "cuentas", "cuentas_propuestas", ...NUEVAS, "negocio"].map((tabla) => quitarDe(db, ownerId, tabla)),
  ]);
}
