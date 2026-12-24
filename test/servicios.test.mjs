import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { NEGOCIO, crearSitio, factura } from "./apoyo.mjs";
import { OFICIOS, PAQUETES } from "../src/paquetes.js";
import { TEXTOS } from "../src/textos.js";

let s;
const filas = (sql) => s.db.sqlite.prepare(sql).all().map((x) => ({ ...x }));
const usar = (oficio, precios = {}, mas = {}) => {
  const datos = [["oficio", oficio], ...Object.entries(mas)];
  PAQUETES[oficio].servicios.forEach(([, , precio], n) => {
    if (precios[n] !== null) datos.push(["lleva", String(n)]);
    datos.push([`precio${n}`, precios[n] ?? String(precio)]);
  });
  return s.enviar("/servicios/paquete", datos);
};

beforeEach(async () => {
  s = crearSitio();
  await s.enviar("/negocio/guardar", NEGOCIO);
});

test("every trade has services, prices and messages in both languages", () => {
  assert.deepEqual(OFICIOS, ["limpieza", "construccion", "comida", "guarderia", "jardineria", "belleza"]);
  for (const oficio of OFICIOS) {
    const { servicios, mensajes, icono } = PAQUETES[oficio];
    assert.ok(icono && TEXTOS.es.servicio.oficios[oficio] && TEXTOS.en.servicio.oficios[oficio]);
    assert.ok(servicios.length >= 6 && mensajes.length >= 3);
    for (const [es, en, precio] of servicios) assert.ok(es && en && Number(precio) > 0, es);
    for (const [titulo, title, es, en] of mensajes) {
      assert.ok(titulo && title);
      for (const texto of [es, en]) assert.ok(texto.includes("{cliente}") && texto.includes("{negocio}") && !/\{(?!cliente\}|negocio\})/.test(texto), titulo);
    }
  }
});

test("a new office picks its trade, and can say not now", async () => {
  const nuevo = crearSitio();
  assert.match((await nuevo.enviar("/negocio/guardar", NEGOCIO)).destino, /^\/servicios\?nuevo=1&hecho=negocio$/);
  const { texto } = await nuevo.ver("/servicios?nuevo=1");
  assert.equal(texto.match(/class="tarjeta" href="\/servicios\?oficio=/g).length, 6);
  assert.match(texto, /href="\/">Ahora no/);
  assert.match((await nuevo.enviar("/negocio/guardar", NEGOCIO)).destino, /^\/negocio/);
});

test("a pack fills the list with the owner's prices, and never replaces what is there", async () => {
  assert.match((await s.ver("/servicios?oficio=limpieza")).texto, /Son precios de ejemplo/);
  assert.match((await usar("limpieza", { 0: "210.50", 7: null })).destino, /^\/servicios\?hecho=paquete/);
  assert.equal(filas("SELECT * FROM servicios").length, 7);
  assert.equal(filas("SELECT precio_centavos AS p FROM servicios WHERE servicio_id = 1")[0].p, 21050);
  await usar("limpieza", { 0: "99" });
  assert.equal(filas("SELECT * FROM servicios").length, 8);
  assert.equal(filas("SELECT precio_centavos AS p FROM servicios WHERE servicio_id = 1")[0].p, 21050);
  assert.equal(filas("SELECT * FROM mensajes").length, 4);
  await usar("belleza");
  assert.equal(filas("SELECT * FROM mensajes").length, 8);
  assert.equal((await s.enviar("/servicios/paquete", { oficio: "constructor" })).status, 400);
  assert.equal((await s.enviar("/servicios/paquete", { oficio: "comida" })).status, 400);
  assert.equal((await usar("comida", { 0: "gratis" })).status, 400);
});

test("the owner changes, adds and removes services on one page", async () => {
  await s.enviar("/servicios/agregar", { es: "Corte", en: "Haircut", precio: "30" });
  await s.enviar("/servicios/agregar", { es: "Tinte", en: "", precio: "80" });
  assert.equal((await s.enviar("/servicios/agregar", { es: "corte", en: "", precio: "1" })).status, 409);
  // Two services trade names.
  const cambio = [["servicio", "1"], ["es", "Tinte"], ["precio", "85"], ["en", "Color"], ["servicio", "2"], ["es", "Corte"], ["precio", "35"], ["en", "Haircut"]];
  assert.match((await s.enviar("/servicios/guardar", cambio)).destino, /hecho=servicios/);
  assert.deepEqual(filas("SELECT es, en, precio_centavos AS p FROM servicios ORDER BY servicio_id"), [{ es: "Tinte", en: "Color", p: 8500 }, { es: "Corte", en: "Haircut", p: 3500 }]);
  await s.enviar("/servicios/quitar", [...cambio, ["quitar", "1"]]);
  assert.equal(filas("SELECT * FROM servicios").length, 1);
  assert.doesNotMatch((await s.ver("/servicios", "luis")).texto, /Corte/);
});

test("the services wait on the form of an invoice and an estimate, in both languages", async () => {
  assert.match((await s.ver("/facturas/nueva")).texto, /<a href="\/servicios">¿A qué te dedicas\?/);
  await s.enviar("/servicios/agregar", { es: 'Corte "rápido"', en: "Haircut", precio: "30.50" });
  await s.enviar("/facturas/nueva", factura({ cliente: "Sam", idioma: "en" }));
  for (const ruta of ["/facturas/nueva", "/estimados/nuevo", "/factura/1/editar"]) {
    const { texto } = await s.ver(ruta);
    assert.match(texto, /data-es="Corte &quot;rápido&quot;" data-en="Haircut" data-precio="30\.50"/, ruta);
    assert.match(texto, /<option value="Sam" data-idioma="en">/);
  }
});

test("a message carries the customer's name and language", async () => {
  await usar("limpieza");
  await s.enviar("/facturas/nueva", factura({ cliente: "Sam $& Co", idioma: "en", telefono: "7135550100" }));
  let { texto } = await s.ver("/mensajes?para=1");
  assert.match(texto, /lang="en">(Hi|Hello),? Sam \$&amp; Co/);
  assert.match(texto, /https:\/\/wa\.me\/17135550100\?text=(Hi|Hello)/);
  ({ texto } = await s.ver("/mensajes"));
  assert.doesNotMatch(texto.replace(/<textarea[\s\S]*?<\/textarea>|<p class="suave">Donde[^<]*<\/p>/g, ""), /\{cliente\}|\{negocio\}/);
  assert.match(texto, /https:\/\/wa\.me\/\?text=/);
  await s.enviar("/mensajes/guardar", { mensaje: 1, es: "Hola {cliente}, ya voy.", en: "Hi {cliente}, on my way.", para: 1 });
  assert.match((await s.ver("/mensajes?para=1")).texto, /Hi Sam \$&amp; Co, on my way\./);
  assert.equal((await s.enviar("/mensajes/guardar", { mensaje: 1, es: "", en: "x" })).status, 400);
});

test("the assistants see the services and are told to use those prices", async () => {
  await s.enviar("/servicios/agregar", { es: "Corte", en: "Haircut", precio: "30" });
  const [datos] = await s.herramienta("ver_servicios");
  assert.deepEqual(datos.servicios, [{ en_espanol: "Corte", en_ingles: "Haircut", precio: "$30.00" }]);
  const { instructions } = (await s.mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "x", version: "1" } })).cuerpo.result;
  assert.match(instructions, /ver_servicios/);
});
