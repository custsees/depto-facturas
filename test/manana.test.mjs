// The morning message: what it says, when it is wanted, and whether it arrived.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { hoyEn } from "../src/dinero.js";
import { comoVa } from "../src/manana.js";
import { NEGOCIO, SITIO, crearSitio } from "./apoyo.mjs";

let s;
beforeEach(() => {
  s = crearSitio();
});

test("the message has the office's own numbers, in the owner's language", async () => {
  await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" });
  const [{ mensaje }, mal] = await s.herramienta("ver_mensaje_manana");
  assert.equal(mal, false);
  assert.match(mensaje, /^Buenos días, [\s\S]*datos inventados[\s\S]*Te deben \$2,740\.00\. \$[\d,.]+ ya venció, en 2 facturas\.[\s\S]*Para hoy:\n- [\s\S]*esperan tu decisión\.[\s\S]*Abre tu oficina: https:\/\/prueba\.example$/);
  assert.match((await s.ver("/manana")).texto, /Buenos días, [\s\S]*Te deben \$2,740\.00/);
  await s.enviar("/idioma", { idioma: "en", ruta: "/" });
  const [{ mensaje: ingles }] = await s.herramienta("ver_mensaje_manana");
  assert.match(ingles, /^Good morning, [\s\S]*You're owed \$2,740\.00\.[\s\S]*For today:/);
  for (const texto of [mensaje, ingles]) assert.doesNotMatch(texto, /undefined|NaN|null|\[object/);
});

test("a new office gets a short message, without empty lines at the end", async () => {
  await s.enviar("/negocio/guardar", NEGOCIO);
  const [{ mensaje }] = await s.herramienta("ver_mensaje_manana");
  assert.match(mensaje, /Nadie te debe hoy\.\nHoy tienes \$1,000\.00\.[\s\S]*Hoy no tienes nada urgente\./);
  assert.ok(mensaje.endsWith(SITIO));
});

test("the owner chooses when, and copies a line that says it", async () => {
  await s.enviar("/negocio/guardar", NEGOCIO);
  assert.match((await s.ver("/manana")).texto, /De lunes a viernes, a las 7:00[\s\S]*data-copiar="[^"]*de lunes a viernes a las 7:00 a\.\s?m\. \(hora de America\/Chicago\), usa ver_mensaje_manana[\s\S]*href="https:\/\/chatgpt\.com"/);
  assert.equal((await s.enviar("/manana/guardar", { hora: "06:30", dias: "diario" })).destino, "/manana?hecho=manana");
  assert.match((await s.ver("/manana")).texto, /todos los días a las 6:30 a\.\s?m\./);
  for (const mal of [{ hora: "25:00", dias: "diario" }, { hora: "07:00", dias: "nunca" }, {}]) assert.equal((await s.enviar("/manana/guardar", mal)).status, 400);
  await s.herramienta("ver_mensaje_manana");
  assert.match((await s.ver("/manana")).texto, /ChatGPT ya recogió el de hoy[\s\S]*<summary>Cambiar la hora o ponerlo otra vez/);
  assert.deepEqual({ ...s.db.sqlite.prepare("SELECT hora, dias FROM manana").get() }, { hora: "06:30", dias: "diario" });
});

test("the page notices a message that didn't come, only on its days and after its hour", () => {
  const en = (dia, hora) => new Date(`2026-12-${dia}T${hora}:00-06:00`);
  const m = { hora: "07:00", dias: "laborables", ultimo: en(23, "07:02").toISOString() };
  const zona = "America/Chicago";
  assert.equal(hoyEn(zona, en(23, "07:02")), "2026-12-23");
  assert.deepEqual(
    [[23, "20:00"], [24, "07:30"], [24, "08:05"], [26, "12:00"]].map(([dia, hora]) => comoVa(m, zona, en(dia, hora))),
    ["hoy", "antes", "falta", "antes"],
  );
  assert.equal(comoVa({ ...m, ultimo: "" }, zona), "nunca");
});

test("the message goes out alone, without news about versions", async () => {
  await s.enviar("/negocio/guardar", NEGOCIO);
  s.db.sqlite.exec(`INSERT INTO actualizaciones (owner_id, revisado, publicadas) VALUES ('ana', '${new Date().toISOString()}', '[{"version":"9.1.0","fecha":"2027-01-10","es":{"titulo":"x"},"en":{"titulo":"x"}}]')`);
  const contenido = async (name) => (await s.mcp("tools/call", { name, arguments: {} })).cuerpo.result.content.length;
  assert.deepEqual([await contenido("ver_mensaje_manana"), await contenido("ver_resumen")], [1, 2]);
});
