import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { agrupar, leerTrabajo, sumarEquipo } from "../src/datos/trabajo.js";
import { TEXTOS } from "../src/textos.js";
import { NEGOCIO, crearSitio, factura } from "./apoyo.mjs";

let s;
beforeEach(() => {
  s = crearSitio();
});
const sql = (texto, ...datos) => s.db.sqlite.prepare(texto).run(...datos);
const dueno = () => s.db.sqlite.prepare("SELECT owner_id FROM negocio").get().owner_id;
const leer = (dias = 7) => leerTrabajo(s.env.DB, dueno(), { zona: NEGOCIO.zona, dias });
const equipo = async (dias) => Object.fromEntries(sumarEquipo(await leer(dias)).map((x) => [x.area, x]));

test("each agent's work is counted once, and the person's apart", async () => {
  await s.enviar("/negocio/guardar", { ...NEGOCIO, permiso: "borradores" });
  await s.enviar("/facturas/nueva", factura({ emision: "2026-01-02", vence: "2026-01-10" }));
  await s.enviar("/factura/aprobar", { factura: 1, version: 1 });
  await s.pedir({ rapida: "recordar" });
  await s.pedir({ rapida: "quien_debe" });
  const { cobros, facturas } = await equipo();
  // The reminder and the answer that says it was prepared are one piece of work.
  assert.deepEqual([cobros.total, Object.fromEntries(cobros.tipos)], [2, { recordatorio_guardado: 1, respuesta: 1 }]);
  assert.deepEqual([cobros.porDia.length, cobros.porDia.at(-1)], [7, 2]);
  assert.equal(facturas.total, 0);
  const { texto } = await s.ver("/trabajo");
  assert.match(texto, /<strong>Mateo<\/strong> preparó un recordatorio/);
  assert.match(texto, /<strong>Tú<\/strong> aprobaste una factura/);
});

test("days follow the owner's time zone, and older work stays out", async () => {
  await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" });
  sql("DELETE FROM tareas");
  sql("DELETE FROM actividad");
  const { hoy, fechas } = await leer();
  assert.equal(fechas.at(-1), hoy);
  const poner = (id, cuando) => sql("INSERT INTO tareas (owner_id, tarea_id, area, texto, estado, via, creado, terminado) VALUES (?, ?, 'flujo', 'x', 'lista', 'sitio', ?, ?)", dueno(), id, cuando, cuando);
  // 3 in the morning in universal time is still the day before in Chicago.
  poner(1, `${hoy}T03:00:00.000Z`);
  poner(2, `${fechas[0]}T03:00:00.000Z`);
  poner(3, `${fechas[0]}T18:00:00.000Z`);
  assert.deepEqual((await equipo()).flujo.porDia, [1, 0, 0, 0, 0, 1, 0]);
  assert.equal((await equipo(30)).flujo.total, 3);
});

test("the same thing done several times in a day is one line, and each person can be seen alone", async () => {
  await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" });
  const [ultimo] = agrupar((await leer()).hechos);
  assert.deepEqual(ultimo.grupos.map((g) => [g.quien, g.accion, g.lista.length]), [["persona", "cuenta_agregada", 3], ["cobros", "recordatorio_guardado", 1], ["facturas", "factura_creada", 1]]);
  const registro = async (ruta) => (await s.ver(ruta)).texto.split('id="registro"')[1];
  assert.match(await registro("/trabajo"), /<strong>Tú<\/strong> agregaste 3 cuentas/);
  const solo = await registro("/trabajo?quien=cobros&dias=30");
  assert.match(solo, /<strong>Mateo<\/strong>/);
  assert.doesNotMatch(solo, /<strong>(Tú|Lucía|Valeria)<\/strong>/);
  assert.equal((await s.ver("/trabajo?quien=%3Cscript%3E&dias=9999")).status, 200);
  await s.enviar("/idioma", { idioma: "en", ruta: "/trabajo" });
  assert.match(await registro("/trabajo"), /<strong>You<\/strong> added 3 bills/);
});

test("the example answers go away with the examples, and never count as the owner's key working", async () => {
  await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" });
  assert.ok(sumarEquipo(await leer()).every((x) => x.total > 0));
  assert.match((await s.ver("/clave")).texto, /todavía no tiene clave/);
  await s.enviar("/ejemplos/quitar", {});
  assert.equal(s.db.sqlite.prepare("SELECT COUNT(*) AS n FROM tareas").get().n, 0);
});

test("every recorded action has its sentence in both languages", () => {
  for (const { actos, trabajo } of [TEXTOS.es, TEXTOS.en]) {
    for (const accion of [...Object.keys(actos), "respuesta", "otro"]) {
      assert.equal(trabajo.hizo[accion]?.length, 4, accion);
      assert.match(trabajo.hizo[accion][3], /#/, accion);
    }
  }
});
