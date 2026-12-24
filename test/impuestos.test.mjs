import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { NEGOCIO, crearSitio, factura } from "./apoyo.mjs";
import { limite1099, proximasFechas, umbralDe } from "../src/datos/impuestos.js";
import { hoyEn, sumarDias } from "../src/dinero.js";
import { hacerExcel } from "../src/excel.js";

const hoy = hoyEn(NEGOCIO.zona);
const anio = hoy.slice(0, 4);
let s;
const fila = (sql) => s.db.sqlite.prepare(sql).get();
const cobrar = async (importe, mas = {}) => {
  const { destino } = await s.enviar("/facturas/nueva", factura({ emision: hoy, vence: sumarDias(hoy, 10), ...mas }));
  const id = /\d+/.exec(destino)[0];
  await s.enviar("/factura/aprobar", { factura: id, version: 1 });
  assert.match((await s.enviar("/pago/registrar", { factura: id, importe, fecha: hoy, metodo: "Zelle" })).destino, /hecho=pago/);
  return id;
};
const saldo = async () => /<dd>([^<]+)<\/dd>/.exec((await s.ver("/flujo")).texto)[1];

beforeEach(async () => {
  s = crearSitio();
  await s.enviar("/negocio/guardar", NEGOCIO);
});

test("the page asks for the part once, and then says how much to set aside", async () => {
  let { texto } = await s.ver("/impuestos");
  assert.match(texto, /<h1>Aparta para tus impuestos<\/h1>/);
  assert.match(texto, /Tu contador te dice cuánto te conviene/);
  assert.match((await s.enviar("/impuestos/regla", { porcentaje: "20%", desde: "hoy" })).destino, /hecho=apartado_regla/);
  assert.match((await s.ver("/impuestos")).texto, /<h1>Estás al día<\/h1>/);

  const id = await cobrar("100");
  ({ texto } = await s.ver("/impuestos"));
  assert.match(texto, /<h1>Aparta \$20\.00<\/h1>/);
  assert.match((await s.ver(`/factura/${id}`)).texto, /Para impuestos: \$20\.00/);
  assert.match((await s.ver("/")).texto, /Aparta \$20\.00 para tus impuestos/);
  assert.match((await s.pedir({ rapida: "apartar" })).tarea.respuesta, /Te falta apartar \$20\.00/);
});

test("the sales tax is set aside in full, and a partial payment carries its share", async () => {
  await s.enviar("/impuestos/regla", { porcentaje: "10", desde: "hoy" });
  // $100 of work and $10 of sales tax. Half is paid: $5 of sales tax, and 10% of the other $50.
  await cobrar("55", { impuesto: "10" });
  assert.match((await s.ver("/impuestos")).texto, /<h1>Aparta \$10\.00<\/h1>/);
});

test("money set aside leaves the money of today, and undoing it brings it back", async () => {
  await s.enviar("/impuestos/regla", { porcentaje: "20", desde: "hoy" });
  await cobrar("100");
  assert.equal(await saldo(), "$1,100.00");
  // Pressing twice notes it once.
  for (let i = 0; i < 2; i += 1) await s.enviar("/impuestos/apartar", { importe: "20", clave: "una" });
  assert.equal(await saldo(), "$1,080.00");
  assert.match((await s.ver("/impuestos")).texto, /<h1>Estás al día<\/h1><p>Tienes \$20\.00 apartados/);

  // Paying taxes uses that money, so the money of today stays the same.
  await s.enviar("/impuestos/pagar", { importe: "15", fecha: hoy, nota: "IRS", clave: "dos" });
  assert.equal(await saldo(), "$1,080.00");
  assert.match((await s.ver("/impuestos")).texto, /Tienes \$5\.00 apartados/);
  // What was already used can't be taken back.
  assert.equal((await s.enviar("/impuestos/quitar", { apartado: 1 })).status, 409);
  await s.enviar("/impuestos/quitar", { apartado: 2 });
  await s.enviar("/impuestos/quitar", { apartado: 1 });
  assert.equal(await saldo(), "$1,100.00");
});

test("paying more taxes than what was set aside takes the rest from the money of today", async () => {
  await s.enviar("/impuestos/apartar", { importe: "50" });
  for (let i = 0; i < 2; i += 1) await s.enviar("/impuestos/pagar", { importe: "80", fecha: hoy, clave: "una" });
  assert.equal(await saldo(), "$920.00");
  assert.equal(fila("SELECT COUNT(*) AS n FROM apartados").n, 3);
});

test("a new part counts from its day on, and it can be turned off", async () => {
  s.db.sqlite.exec(`INSERT INTO reglas_apartado (owner_id, desde, porcentaje_pb) VALUES ('ana', '${sumarDias(hoy, -5)}', 3000)`);
  await cobrar("100");
  assert.match((await s.ver("/impuestos")).texto, /<h1>Aparta \$30\.00/);
  await s.enviar("/impuestos/regla", { porcentaje: "10", desde: "hoy" });
  assert.match((await s.ver("/impuestos")).texto, /<h1>Aparta \$10\.00/);
  assert.match((await s.enviar("/impuestos/regla", { porcentaje: "0", desde: "hoy" })).destino, /hecho=apartado_fin/);
  assert.doesNotMatch((await s.ver("/impuestos")).texto, /<h1>Aparta \$/);
  await s.enviar("/impuestos/regla", { porcentaje: "25", desde: "anio" });
  assert.equal(fila("SELECT GROUP_CONCAT(desde || porcentaje_pb) AS x FROM reglas_apartado").x, `${anio}-01-012500`);
  for (const porcentaje of ["61", "-1", "mucho", ""]) assert.equal((await s.enviar("/impuestos/regla", { porcentaje, desde: "hoy" })).status, 400);
});

test("a payment to a helper counts as a paid bill, and can be undone", async () => {
  for (let i = 0; i < 2; i += 1) await s.enviar("/ayudantes/pagar", { nombre: "Marta Demo", importe: "150", fecha: hoy, metodo: "zelle", clave: "una" });
  await s.enviar("/ayudantes/pagar", { nombre: "  marta DEMO ", importe: "50", fecha: hoy, metodo: "tarjeta", clave: "dos" });
  let { texto } = await s.ver("/ayudantes");
  assert.match(texto, new RegExp(`En ${anio} pagaste \\$200\\.00 a 1 ayudante`));
  assert.match(texto, /Falta su W-9/);
  assert.equal(await saldo(), "$800.00");
  assert.equal((await s.ver("/ayudantes", "luis")).status, 200);
  assert.doesNotMatch((await s.ver("/ayudantes", "luis")).texto, /Marta/);

  await s.enviar("/ayudantes/w9", { ayudante: 1, tiene: "1", anio });
  await s.enviar("/ayudantes/quitar", { cuenta: 1, vence: hoy, anio });
  ({ texto } = await s.ver("/ayudantes"));
  assert.match(texto, /Tienes su W-9/);
  assert.match(texto, /pagaste \$50\.00/);
  assert.equal(await saldo(), "$950.00");
  assert.equal((await s.enviar("/ayudantes/quitar", { cuenta: 1, vence: hoy, anio })).status, 409);
  for (const mal of [{ nombre: "" }, { importe: "0" }, { fecha: sumarDias(hoy, 1) }, { metodo: "oro" }]) {
    assert.equal((await s.enviar("/ayudantes/pagar", { nombre: "Marta", importe: "10", fecha: hoy, metodo: "zelle", ...mal })).status, 400);
  }
});

test("the 1099 notice uses the limit of each year, without cards or payment apps", async () => {
  assert.deepEqual([2024, 2025, 2026, 2027, 2030].map(umbralDe), [60_000, 60_000, 200_000, 210_000, 210_000]);
  assert.deepEqual([limite1099(2025), limite1099(2026), limite1099(2027)], ["2026-02-02", "2027-02-01", "2028-01-31"]);
  assert.deepEqual(proximasFechas("2027-05-01"), ["2027-06-15", "2027-09-15"]);
  assert.deepEqual(proximasFechas("2028-01-01"), []);

  const limite = umbralDe(Number(anio)) / 100;
  await s.enviar("/ayudantes/pagar", { nombre: "Luis", importe: String(limite - 1), fecha: hoy, metodo: "cheque" });
  await s.enviar("/ayudantes/pagar", { nombre: "Luis", importe: "500", fecha: hoy, metodo: "app" });
  assert.doesNotMatch((await s.ver("/ayudantes")).texto, /1099-NEC/);
  await s.enviar("/ayudantes/pagar", { nombre: "Luis", importe: "1", fecha: hoy, metodo: "efectivo" });
  assert.match((await s.ver("/ayudantes")).texto, /1099-NEC/);
});

test("a bill can carry the helper's name, from the page or from a proposal", async () => {
  await s.enviar("/cuenta/agregar", { nombre: "Ayudante", importe: "200", vence: hoy, repite: "semana" });
  await s.enviar("/cuenta/pagada", { cuenta: 1, vence: hoy });
  await s.enviar("/ayudantes/enlazar", { cuenta: 1, nombre: "Rosa" });
  assert.match((await s.ver("/ayudantes")).texto, /pagaste \$200\.00/);

  const [propuesta, mal] = await s.herramienta("proponer_cuenta", { nombre: "Pintura de la casa", importe: "90", vence: hoy, ya_pagada: "si", ayudante: "Rosa" });
  assert.equal(mal, false);
  assert.equal(propuesta.ayudante, "Rosa");
  assert.doesNotMatch((await s.ver("/ayudantes")).texto, /\$290\.00/);
  await s.enviar("/cuenta/aceptar", { propuesta: 1, nombre: "Pintura de la casa", importe: "90", vence: hoy, repite: "no", pagada: "1", ayudante: "Rosa" });
  assert.match((await s.ver("/ayudantes")).texto, /pagaste \$290\.00 a 1 ayudante/);
});

// The files inside a ZIP without compression, read from its index.
function abrir(datos) {
  const vista = new DataView(datos.buffer);
  const letras = (desde, largo) => new TextDecoder().decode(datos.subarray(desde, desde + largo));
  const fin = datos.length - 22;
  const archivos = {};
  for (let i = 0, p = vista.getUint32(fin + 16, true); i < vista.getUint16(fin + 10, true); i += 1) {
    const [largo, nombre, lugar] = [vista.getUint32(p + 20, true), vista.getUint16(p + 28, true), vista.getUint32(p + 42, true)];
    archivos[letras(p + 46, nombre)] = letras(lugar + 30 + nombre, largo);
    p += 46 + nombre;
  }
  return archivos;
}

test("the file for the accountant has the year, in the language they need", async () => {
  await s.enviar("/impuestos/regla", { porcentaje: "20", desde: "hoy" });
  await cobrar("55", { impuesto: "10", cliente: "=1+1 & <Casa>" });
  await s.enviar("/ayudantes/pagar", { nombre: "Marta", importe: "30", fecha: hoy, metodo: "zelle" });
  const { default: worker } = await import("../src/index.js");
  const bajar = (ruta) => worker.fetch(new Request(`https://prueba.example${ruta}`, { headers: { "oai-authenticated-user-id": "ana" } }), s.env);
  const r = await bajar(`/impuestos/archivo?anio=${anio}&lang=en`);
  assert.match(r.headers.get("content-disposition"), new RegExp(`for-my-accountant-${anio}\\.xlsx`));
  const hojas = abrir(new Uint8Array(await r.arrayBuffer()));
  assert.match(hojas["xl/workbook.xml"], /name="Summary".*name="Received".*name="Invoices".*name="Paid".*name="Helpers".*name="Taxes"/);
  assert.match(hojas["xl/worksheets/sheet1.xml"], /Received from customers<\/t><\/is><\/c><c r="B4" s="4"><v>55<\/v>/);
  assert.match(hojas["xl/worksheets/sheet1.xml"], /sales tax collected<\/t><\/is><\/c><c r="B5" s="2"><v>5<\/v>/);
  // What a customer is called stays text, never a formula.
  assert.match(hojas["xl/worksheets/sheet2.xml"], /=1\+1 &amp; &lt;Casa&gt;/);
  assert.ok(Object.values(hojas).every((x) => !x.includes("<f>")));
  assert.match(hojas["xl/worksheets/sheet5.xml"], /Marta/);
  // A year without records, or a made-up one, is this year.
  assert.match((await bajar("/impuestos/archivo?anio=1999")).headers.get("content-disposition"), new RegExp(`para-mi-contador-${anio}`));
  assert.equal((await bajar("/impuestos/archivo?lang=__proto__")).status, 200);
});

test("an Excel file leaves out what XML can't hold", () => {
  const hojas = abrir(hacerExcel([{ nombre: "A&B", anchos: [10], filas: [["a\u0000\u000bb\ud800"], [{ fecha: "2026-01-01" }], [{ centavos: 105 }]] }]));
  assert.match(hojas["xl/worksheets/sheet1.xml"], /<t xml:space="preserve">ab<\/t>.*<v>46023<\/v>.*<v>1\.05<\/v>/);
  assert.match(hojas["xl/workbook.xml"], /A&amp;B/);
});

test("the assistants give the numbers of the folder, and can't write in it", async () => {
  await s.enviar("/impuestos/regla", { porcentaje: "20", desde: "hoy" });
  await cobrar("100");
  const [datos] = await s.herramienta("ver_impuestos");
  assert.equal(datos.parte_que_aparta, "20%");
  assert.equal(datos.falta_apartar, "$20.00");
  assert.match(datos.nota, /no lo que debe/);
});

test("a copy keeps the folder, and the examples go away with theirs", async () => {
  await s.enviar("/impuestos/regla", { porcentaje: "20", desde: "hoy" });
  await s.enviar("/impuestos/apartar", { importe: "20" });
  await s.enviar("/ayudantes/pagar", { nombre: "Marta", importe: "30", fecha: hoy, metodo: "zelle" });
  const { texto } = await s.ver("/copia");
  const otro = crearSitio();
  const d = new FormData();
  d.set("archivo", new File([texto], "copia.json"));
  assert.match((await otro.enviar("/restaurar", d)).destino, /restaurado/);
  assert.deepEqual(JSON.parse((await otro.ver("/copia")).texto).tablas, JSON.parse(texto).tablas);

  const ejemplo = crearSitio();
  await ejemplo.enviar("/ejemplos", { idioma: "en", zona: NEGOCIO.zona });
  assert.match((await ejemplo.ver("/impuestos")).texto, /<h1>Set aside \$40\.00<\/h1>/);
  await ejemplo.enviar("/impuestos/quitar", { apartado: 2 });
  await ejemplo.enviar("/ejemplos/quitar");
  for (const tabla of ["reglas_apartado", "apartados", "ayudantes", "cuentas_pagadas", "actividad"]) {
    assert.equal(ejemplo.db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get().n, 0, tabla);
  }
});
