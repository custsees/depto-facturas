// A photo or a voice note becomes a question, and a bill the team proposes counts only when the person adds it.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { hoyEn, sumarDias } from "../src/dinero.js";
import { NEGOCIO, crearSitio, factura } from "./apoyo.mjs";

const JPEG = new Uint8Array(200).fill(7);
JPEG.set([0xff, 0xd8, 0xff]);
const WEBM = new Uint8Array(200).fill(7);
WEBM.set([0x1a, 0x45, 0xdf, 0xa3]);
const HOY = hoyEn(NEGOCIO.zona);
const { fetch: real } = globalThis;
let s;
beforeEach(async () => {
  s = crearSitio();
  await s.enviar("/negocio/guardar", { ...NEGOCIO, permiso: "borradores" });
  globalThis.fetch = () => assert.fail("nothing should leave the site");
});
afterEach(() => {
  globalThis.fetch = real;
});

const usar = (name, args) => ({ type: "function_call", call_id: `c-${name}`, name, arguments: JSON.stringify(args) });
const decir = (text) => ({ type: "message", content: [{ type: "output_text", text }] });
// Stands in for OpenAI. "oye" is what it hears, or [status, code].
function conOpenAI({ oye = "", responde = [] }) {
  const recibidas = [];
  s.env.OPENAI_API_KEY = "clave-de-prueba";
  globalThis.fetch = async (url, { headers, body }) => {
    const voz = url.endsWith("/audio/transcriptions");
    recibidas.push({ url, headers, cuerpo: voz ? body : JSON.parse(body) });
    if (!voz) return Response.json({ output: responde.shift() });
    return Array.isArray(oye) ? Response.json({ error: { code: oye[1] } }, { status: oye[0] }) : Response.json({ text: oye });
  };
  return recibidas;
}
const mandar = (campos, archivos = {}) => {
  const d = new FormData();
  for (const [n, v] of Object.entries(campos)) d.set(n, v);
  for (const [n, bytes] of Object.entries(archivos)) d.set(n, new File([bytes], n));
  return s.pedir(d);
};
const uno = (sql) => s.db.sqlite.prepare(sql).get();
const LUZ = { nombre: "Luz del taller", importe: "142.30", vence: sumarDias(HOY, 9) };

test("a photo of a bill becomes a proposal, and nothing keeps the photo", async () => {
  const recibidas = conOpenAI({ responde: [[usar("proponer_cuenta", LUZ)], [decir("Propuse la cuenta.")]] });
  const { destino, tarea } = await mandar({ texto: "", area: "nora" }, { foto: JPEG });
  assert.deepEqual([tarea.estado, tarea.medio, tarea.area, tarea.texto], ["lista", "foto", "cuentas", "Lee esta foto y prepara lo que haga falta."]);
  const [, imagen] = recibidas[0].cuerpo.input.at(-1).content;
  assert.deepEqual(imagen, { type: "input_image", image_url: `data:image/jpeg;base64,${Buffer.from(JPEG).toString("base64")}` });
  const { texto } = await s.ver(destino);
  assert.match(texto, /Con foto[\s\S]*href="\/\?area=cuentas"[^>]*>Cuenta: ver[\s\S]*Cuenta por agregar[\s\S]*Luz del taller[\s\S]*\$142\.30/);
  for (const { name } of s.db.sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) {
    assert.doesNotMatch(JSON.stringify(s.db.sqlite.prepare(`SELECT * FROM ${name}`).all()), /BwcHBwcH/, name);
  }
  // It counts for nothing yet.
  assert.equal(uno("SELECT COUNT(*) AS n FROM cuentas").n, 0);
  assert.match((await s.ver("/flujo")).texto, /1 cuenta espera tu decisión/);
  assert.equal((await s.herramienta("ver_oficina"))[0].esperan_decision[0], "Cuenta por agregar: Luz del taller, $142.30");
  await s.enviar("/cuenta/aceptar", { propuesta: 1, ...LUZ, importe: "142.50", repite: "mes", ruta: "/" });
  assert.deepEqual({ ...uno("SELECT nombre, importe_centavos, vence, repite, estado FROM cuentas") }, { nombre: "Luz del taller", importe_centavos: 14250, vence: LUZ.vence, repite: "mes", estado: "pendiente" });
  assert.equal((await s.enviar("/cuenta/aceptar", { propuesta: 1, ...LUZ, repite: "no" })).status, 409);
  assert.equal(uno("SELECT COUNT(*) AS n FROM cuentas").n, 1);
});

test("a receipt already paid is recorded on its day, and takes the money out once", async () => {
  await s.herramienta("proponer_cuenta", { nombre: "Ferretería", importe: "60", vence: HOY, ya_pagada: "si" });
  assert.equal((await s.herramienta("proponer_cuenta", { nombre: "Otra", importe: "60", vence: sumarDias(HOY, 1), ya_pagada: "si" }))[1], true);
  await s.enviar("/cuenta/aceptar", { propuesta: 1, nombre: "Ferretería", importe: "60", vence: HOY, repite: "no", pagada: "1" });
  assert.equal(uno("SELECT estado FROM cuentas").estado, "pagada");
  assert.equal((await s.herramienta("ver_mes"))[0].cuentas_pagadas, "$60.00");
  assert.equal((await s.herramienta("ver_proximos_30_dias"))[0].dinero_hoy, "$940.00");
});

test("the same bill is not proposed twice, and a rejected one leaves nothing", async () => {
  assert.equal((await s.herramienta("proponer_cuenta", LUZ))[1], false);
  assert.match((await s.herramienta("proponer_cuenta", { ...LUZ, nombre: "LUZ del taller" }))[0], /ya está anotada/);
  assert.equal((await s.enviar("/cuenta/rechazar", { propuesta: 1, ruta: "/" })).destino, "/?hecho=cuenta_rechazada");
  assert.equal((await s.enviar("/cuenta/rechazar", { propuesta: 1 })).status, 409);
  assert.deepEqual([uno("SELECT COUNT(*) AS n FROM cuentas").n, uno("SELECT estado FROM cuentas_propuestas").estado], [0, "rechazada"]);
  for (const mal of [{ importe: "x" }, { vence: "mañana" }, { se_repite: "siempre" }, { nombre: "" }]) assert.equal((await s.herramienta("proponer_cuenta", { ...LUZ, ...mal }))[1], true);
  await s.enviar("/permiso", { permiso: "lectura" });
  assert.match((await s.herramienta("proponer_cuenta", LUZ))[0], /necesita "Borradores"/);
});

test("a proposed bill travels in the copy", async () => {
  await s.herramienta("proponer_cuenta", LUZ);
  conOpenAI({ responde: [[usar("proponer_cuenta", { ...LUZ, nombre: "Agua" })], [decir("Listo.")]] });
  await mandar({}, { foto: JPEG });
  const d = new FormData();
  d.set("archivo", new File([(await s.ver("/copia")).texto], "c.json"));
  assert.equal((await s.enviar("/restaurar", d, { usuario: "beto" })).status, 303);
  assert.match((await s.ver("/", "beto")).texto, /Luz del taller[\s\S]*Agua/);
});

test("a voice note is heard and then treated like any question", async () => {
  const recibidas = conOpenAI({ oye: "Recuérdale a Carlos su factura", responde: [[decir("Listo.")]] });
  const { tarea } = await mandar({ area: "cobros" }, { voz: WEBM });
  assert.deepEqual([tarea.texto, tarea.medio, tarea.estado], ["Recuérdale a Carlos su factura", "voz", "lista"]);
  const { url, headers, cuerpo } = recibidas[0];
  assert.deepEqual([url, cuerpo.get("model"), cuerpo.getAll("languages[]"), cuerpo.get("file").name], ["https://api.openai.com/v1/audio/transcriptions", "gpt-transcribe", ["es", "en"], "voz.webm"]);
  assert.deepEqual(Object.keys(headers), ["authorization"]);
  assert.match((await s.ver("/tareas")).texto, /Dictado/);
  // A one-tap question said out loud costs only the listening.
  const otra = conOpenAI({ oye: "¿Quién me debe?" });
  assert.deepEqual([(await mandar({}, { voz: WEBM })).tarea.via, otra.length], ["sitio", 1]);
  // Two minutes of talking fit.
  conOpenAI({ oye: "hola ".repeat(500), responde: [[decir("Listo.")]] });
  assert.equal((await mandar({}, { voz: WEBM })).status, 303);
});

test("without a key, or with a file that isn't a photo or a voice note, it explains and asks nobody", async () => {
  assert.match((await s.ver("/")).texto, /data-decir[\s\S]*Abre ChatGPT en tu teléfono/);
  assert.match((await mandar({}, { foto: JPEG })).texto, /manda la foto o la nota en un chat de ChatGPT/);
  s.env.OPENAI_API_KEY = "clave-de-prueba";
  assert.match((await mandar({}, { foto: new Uint8Array(50) })).texto, /No pudimos leer esa foto/);
  assert.match((await mandar({}, { voz: JPEG })).texto, /No pudimos leer esa nota de voz/);
  const grande = new Uint8Array(4_000_001);
  grande.set(JPEG);
  assert.equal((await mandar({}, { foto: grande })).status, 400);
  assert.equal(uno("SELECT COUNT(*) AS n FROM tareas").n, 0);
  conOpenAI({ oye: "  " });
  assert.match((await mandar({}, { voz: WEBM })).texto, /No se escuchó nada/);
  conOpenAI({ oye: [401, "invalid_api_key"] });
  assert.match((await mandar({}, { voz: WEBM })).texto, /no aceptó la clave/);
});

test("the same note is paid once, and counts in the daily limit", async () => {
  const recibidas = conOpenAI({ oye: "Hola", responde: [[decir("Uno")]] });
  for (let i = 0; i < 2; i += 1) assert.match((await mandar({ clave: "k1" }, { voz: WEBM })).destino, /tarea=1$/);
  assert.equal(recibidas.length, 2);
  s.db.sqlite.exec(`WITH RECURSIVE n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < 60)
    INSERT INTO tareas (owner_id, tarea_id, area, texto, estado, via, creado) SELECT 'ana', i, 'nora', 'x', 'lista', 'openai', '${new Date().toISOString()}' FROM n`);
  assert.equal((await mandar({}, { voz: WEBM })).status, 429);
  assert.equal(recibidas.length, 2);
});

test("on read only the person can allow drafts with the photo, or afterwards", async () => {
  await s.enviar("/permiso", { permiso: "lectura" });
  s.env.OPENAI_API_KEY = "clave-de-prueba";
  assert.match((await s.ver("/")).texto, /name="permitir" value="borradores"/);
  conOpenAI({ responde: [[usar("proponer_cuenta", LUZ)], [decir("No pude guardarla.")]] });
  const { destino, tarea } = await mandar({}, { foto: JPEG });
  assert.equal(tarea.falta_permiso, "borradores");
  const { texto } = await s.ver(destino);
  assert.match(texto, /action="\/permiso"[\s\S]*Permitir &quot;Borradores&quot;<[\s\S]*Las fotos no se guardan/);
  assert.doesNotMatch(texto, /y repetir/);
  conOpenAI({ responde: [[usar("proponer_cuenta", LUZ)], [decir("Listo.")]] });
  assert.equal((await mandar({ permitir: "borradores" }, { foto: JPEG })).tarea.falta_permiso, "");
  assert.equal(uno("SELECT permiso FROM negocio").permiso, "borradores");
  await s.enviar("/facturas/nueva", factura());
  assert.doesNotMatch((await s.ver("/")).texto, /name="permitir"/);
});
