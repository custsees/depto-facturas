// What a ChatGPT chat says about new versions: when, how often, and with which card.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { runInNewContext } from "node:vm";

import { TEXTOS } from "../src/textos.js";
import { VERSION } from "../src/version.js";
import { NEGOCIO, SITIO, crearSitio } from "./apoyo.mjs";

const { fetch: real } = globalThis;
const WEBP = new Uint8Array([...Buffer.from("RIFF\0\0\0\0WEBPVP8 "), 1, 2, 3]);
const con = (version) => ({
  version, fecha: "2027-01-10", tipo: "novedad", datos: "igual",
  es: { titulo: `Trae ${version}`, cambios: ["Algo nuevo."], antes: "Sin eso.", despues: "Con eso." },
  en: { titulo: `Brings ${version}`, cambios: ["Something new."], antes: "Without it.", despues: "With it." },
});
let s;
let pedidos;
let fotos;
let publicadas;
beforeEach(async () => {
  [s, pedidos, fotos, publicadas] = [crearSitio(), [], () => new Response(WEBP), [con("9.1.0"), con("9.0.0"), con(VERSION)]];
  globalThis.fetch = async (url) => {
    pedidos.push(String(url));
    return String(url).endsWith(".json") ? Response.json(publicadas) : fotos();
  };
  await s.enviar("/negocio/guardar", NEGOCIO);
});
afterEach(() => {
  globalThis.fetch = real;
});

const llamar = async (name, args = {}) => (await s.mcp("tools/call", { name, arguments: args })).cuerpo.result;
// The new version the answer mentions, or null.
const menciona = async (name = "ver_resumen", args) => {
  const { content } = await llamar(name, args);
  return content.length > 1 ? JSON.parse(content[1].text).version_nueva : null;
};
const pasan = (dias) => s.db.sqlite.prepare("UPDATE actualizaciones SET contado = ?").run(new Date(Date.now() - dias * 86_400_000).toISOString());

test("a chat answers first and mentions the new version once a week", async () => {
  assert.equal(await menciona(), null);
  await s.enviar("/actualizar/buscar");
  const { content } = await llamar("ver_resumen");
  assert.equal(JSON.parse(content[0].text).negocio, NEGOCIO.nombre);
  assert.deepEqual(JSON.parse(content[1].text).version_nueva, { version: "9.1.0", titulo: { es: "Trae 9.1.0", en: "Brings 9.1.0" } });
  assert.equal(await menciona(), null);
  pasan(6);
  assert.equal(await menciona(), null);
  pasan(8);
  const juntas = await Promise.all([menciona(), menciona("ver_oficina"), menciona("ver_facturas")]);
  assert.equal(juntas.filter(Boolean).length, 1);
  // A refused request is not the moment.
  pasan(8);
  assert.equal(await menciona("ver_factura", { factura: "F-999" }), null);
  assert.ok(await menciona());
});

test("a chat stays quiet when the owner has the newest one, skipped it, left it for later or turned notices off", async () => {
  await s.enviar("/actualizar/buscar");
  for (const [que, args] of [["saltar", { version: "9.1.0" }], ["despues", {}], ["callar", {}]]) {
    await s.enviar("/actualizar/decidir", { que, ...args });
    assert.equal(await menciona(), null, que);
    await s.enviar("/actualizar/decidir", { que: "avisar" });
  }
  publicadas = [con(VERSION)];
  await s.enviar("/actualizar/buscar");
  assert.equal(await menciona(), null);
  s.db.sqlite.exec("DROP TABLE actualizaciones");
  assert.equal((await llamar("ver_resumen")).isError, false);
});

test("asking for the news brings the words, the pictures and how to update", async () => {
  // It checks by itself, even if the person never opened the page again.
  const r = await llamar("ver_novedades");
  assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
  const n = r.structuredContent;
  assert.deepEqual([n.version, n.titulo, n.al_dia, n.version_instalada, n.tambien_trae], ["9.1.0", "Trae 9.1.0", false, VERSION, ["Trae 9.0.0"]]);
  assert.match(n.si_dice_que_si, /mismo chat[\s\S]*ACTUALIZAR\.md[\s\S]*otra vez antes de publicar[\s\S]*@Sites[\s\S]*9\.1\.0/);
  assert.equal(r._meta.fotos.despues, `data:image/webp;base64,${Buffer.from(WEBP).toString("base64")}`);
  assert.ok(pedidos.some((x) => x.endsWith("/fotos/9.1.0/antes-es.webp")));
  assert.ok(pedidos.every((x) => x.startsWith("https://raw.githubusercontent.com/custsees/depto-facturas/") && !/Ana|ana@/.test(x)));
  // Already told, so the next answer doesn't mention it again.
  assert.equal(await menciona(), null);
  assert.equal((await llamar("ver_novedades", { idioma: "en" })).structuredContent.titulo, "Brings 9.1.0");
  assert.equal((await llamar("ver_novedades", { idioma: "fr" })).isError, true);

  publicadas = [con(VERSION)];
  await s.enviar("/actualizar/buscar");
  const { structuredContent: igual } = await llamar("ver_novedades");
  assert.deepEqual([igual.version, igual.al_dia, "si_dice_que_si" in igual], [VERSION, true, false]);
});

test("a missing, huge or false picture leaves the words", async () => {
  for (const falla of [() => new Response("", { status: 404 }), () => new Response("<html>"), () => new Response(new Uint8Array(200_000)), () => { throw new Error("sin red"); }]) {
    fotos = falla;
    const r = await llamar("ver_novedades");
    assert.deepEqual([r.isError, r._meta.fotos, r.structuredContent.version], [false, {}, "9.1.0"]);
    assert.equal((await s.ver("/actualizar/foto?version=9.1.0&cual=antes")).status, 404);
  }
  fotos = () => new Response(WEBP);
  assert.equal((await s.ver("/actualizar/foto?version=9.1.0&cual=antes")).status, 200);
  pedidos.length = 0;
  for (const mala of ["version=../x&cual=antes", "version=9.1.0&cual=otra", ""]) assert.equal((await s.ver(`/actualizar/foto?${mala}`)).status, 404);
  assert.equal(pedidos.length, 0);
  assert.match((await s.ver("/actualizar")).texto, /foto\?version=9\.1\.0&amp;cual=antes|foto\?version=9\.1\.0&cual=antes/);
});

test("the person can leave it for later or skip it from the chat, and nothing else", async () => {
  await s.enviar("/actualizar/buscar");
  assert.equal((await llamar("decidir_version", { que: "saltar", version: "99.0.0" })).isError, true);
  assert.equal((await llamar("decidir_version", { que: "callar", version: "9.1.0" })).isError, true);
  assert.equal((await llamar("decidir_version", { que: "saltar", version: "9.1.0" })).isError, false);
  assert.match((await s.ver("/actualizar")).texto, /Saltaste esta versión/);
  publicadas = [con("9.2.0"), ...publicadas];
  await s.enviar("/actualizar/buscar");
  assert.equal((await menciona()).version, "9.2.0");
});

test("the news links to the address where the person opens the office", async () => {
  assert.equal((await llamar("ver_novedades")).structuredContent.pagina, `${SITIO}/actualizar`);
  await s.enviar("/tema", { tema: "oscuro" }, { origen: { "sec-fetch-site": "same-origin", origin: "https://mi-oficina.example" } });
  await s.enviar("/tema", { tema: "oscuro" }, { origen: { "sec-fetch-site": "cross-site", origin: "https://otro.example" } });
  await s.enviar("/tema", { tema: "oscuro" }, { origen: { "sec-fetch-site": "same-origin", origin: "null" } });
  assert.equal((await llamar("ver_novedades")).structuredContent.pagina, "https://mi-oficina.example/actualizar");
});

test("the card is announced, can be read, and asks the internet for nothing", async () => {
  const { capabilities } = (await s.mcp("initialize", { protocolVersion: "2025-11-25" })).cuerpo.result;
  assert.ok(capabilities.resources);
  const { tools } = (await s.mcp("tools/list")).cuerpo.result;
  const [conTarjeta, ...mas] = tools.filter((x) => x._meta?.ui?.resourceUri);
  assert.deepEqual([conTarjeta.name, mas.length], ["ver_novedades", 0]);
  const { uri } = (await s.mcp("resources/list")).cuerpo.result.resources[0];
  assert.deepEqual([conTarjeta._meta.ui.resourceUri, conTarjeta._meta["openai/outputTemplate"]], [uri, uri]);
  assert.ok(uri.startsWith("ui://") && uri.includes(VERSION));
  const [tarjeta] = (await s.mcp("resources/read", { uri })).cuerpo.result.contents;
  assert.deepEqual([tarjeta.uri, tarjeta.mimeType], [uri, "text/html;profile=mcp-app"]);
  assert.doesNotMatch(tarjeta.text, /https?:\/\/|\bsrc="|undefined|\$\{/);
  assert.equal((await s.mcp("resources/read", { uri: "ui://otra" })).cuerpo.error.code, -32002);
  for (const idioma of ["es", "en"]) assert.ok(tarjeta.text.includes(TEXTOS[idioma].version.quiero));
  // The program inside is valid on its own.
  const programa = /<script>([\s\S]*)<\/script>/.exec(tarjeta.text)[1];
  assert.throws(() => runInNewContext(programa, {}), /document is not defined/);

  const meta = { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } };
  const leer = (nombre) => s.mcp("resources/read", { uri, ...meta }, { cabeceras: { "mcp-protocol-version": "2026-07-28", "mcp-method": "resources/read", "mcp-name": nombre } });
  assert.deepEqual([(await leer(uri)).cuerpo.result.cacheScope, (await leer("ui://otra")).status], ["private", 400]);
});
