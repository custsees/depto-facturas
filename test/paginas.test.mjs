import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { ESTILO } from "../src/paginas/estilo.js";
import { estiloPropio } from "../src/personalizar.js";
import { AVISOS, HECHO, TEXTOS } from "../src/textos.js";
import { NEGOCIO, SITIO, crearSitio, factura } from "./apoyo.mjs";

let s;
beforeEach(() => {
  s = crearSitio();
});
const uno = (sql, ...args) => s.db.sqlite.prepare(sql).get(...args);
const empezar = (mas = {}) => s.enviar("/negocio/guardar", { ...NEGOCIO, ...mas });
const crear = async (mas) => Number(/\/factura\/(\d+)/.exec((await s.enviar("/facturas/nueva", factura(mas))).destino)[1]);
const aprobar = (id, version = 1) => s.enviar("/factura/aprobar", { factura: id, version });
const aprobada = async (mas) => {
  const id = await crear(mas);
  assert.match((await aprobar(id)).destino, /hecho=aprobada/);
  return id;
};
const pagar = (id, importe, mas = {}) => s.enviar("/pago/registrar", { factura: id, importe, fecha: "2026-02-01", metodo: "Zelle", ...mas });
const saldo = (id) =>
  uno("SELECT total_centavos - COALESCE((SELECT SUM(importe_centavos) FROM pagos p WHERE p.factura_id = f.factura_id AND p.estado = 'confirmado'), 0) AS n FROM facturas f WHERE factura_id = ?", id).n;

test("signed-out visitors and other accounts see nothing", async () => {
  await empezar();
  const id = await aprobada();
  for (const ruta of ["/", "/facturas", `/factura/${id}`, "/copia"]) assert.equal((await s.ver(ruta, null)).status, 401);
  assert.equal((await s.mcp("tools/list", {}, { usuario: null })).status, 401);
  assert.doesNotMatch((await s.ver("/", "beto")).texto, /Carlos|Servicios Ana/);
  await s.enviar("/negocio/guardar", { ...NEGOCIO, nombre: "Beto" }, { usuario: "beto" });
  assert.equal((await s.ver(`/factura/${id}`, "beto")).status, 404);
  assert.equal((await s.enviar("/pago/registrar", { factura: id, importe: "10", fecha: "2026-02-01" }, { usuario: "beto" })).status, 409);
  assert.equal(saldo(id), 10000);
});

test("another website cannot send the forms", async () => {
  const desde = async (origen) => (await s.enviar("/ejemplos", {}, { origen })).status;
  assert.equal(await desde({ origin: "https://otro.example" }), 403);
  assert.equal(await desde({ origin: SITIO, "sec-fetch-site": "cross-site" }), 403);
  assert.equal(await desde({}), 403);
  assert.equal(await desde({ origin: "https://interno.example", "sec-fetch-site": "same-origin" }), 303);
});

test("examples load once, and starting for real removes all of them and only them", async () => {
  assert.equal((await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" })).status, 303);
  assert.equal((await s.enviar("/ejemplos", {})).status, 409);
  for (const ruta of ["/", "/facturas?ver=todas", "/facturas/nueva", "/flujo", "/negocio", "/empezar", "/factura/2", "/factura/2/imprimir", "/factura/7/editar"]) {
    assert.equal((await s.ver(ruta)).status, 200, ruta);
  }
  const real = await aprobada();
  assert.match((await s.ver(`/factura/${real}`)).texto, /F-001/);
  await empezar();
  assert.deepEqual({ ...uno("SELECT COUNT(*) AS facturas, SUM(es_ejemplo) AS ejemplos FROM facturas") }, { facturas: 1, ejemplos: 0 });
  assert.equal(uno("SELECT COUNT(*) AS n FROM clientes").n, 1);
  assert.equal(uno("SELECT (SELECT COUNT(*) FROM cuentas) + (SELECT COUNT(*) FROM recordatorios) + (SELECT COUNT(*) FROM pagos) AS n").n, 0);
});

test("a mistake in the questions keeps the answers and the examples", async () => {
  await s.enviar("/ejemplos", {});
  const r = await empezar({ nombre: "Mi taller", dias_pago: "mucho" });
  assert.equal(r.status, 400);
  assert.match(r.texto, /value="Mi taller"/);
  assert.equal(uno("SELECT COUNT(*) AS n FROM facturas").n, 7);
});

test("totals are exact, and a mistake keeps what was typed", async () => {
  await empezar();
  const id = await crear({ impuesto: "8.25", partidas: [["Pintura", "6.5", "80"], ["Material", "1", "210.10"], ["", "1", ""]] });
  assert.deepEqual({ ...uno("SELECT subtotal_centavos AS s, impuesto_centavos AS i, total_centavos AS t FROM facturas WHERE factura_id = ?", id) }, { s: 73010, i: 6023, t: 79033 });
  const malo = await s.enviar("/facturas/nueva", factura({ partidas: [["Pintura", "1", "1.250,50"]] }));
  assert.equal(malo.status, 400);
  assert.match(malo.texto, /value="1\.250,50"/);
  assert.equal((await s.enviar("/facturas/nueva", factura({ emision: "2026-02-01", vence: "2026-01-01" }))).status, 400);
});

test("invoices are numbered in order when approved, from the number the person chose", async () => {
  await empezar({ primer_numero: "148" });
  const [a, b, c] = [await crear(), await crear(), await crear()];
  await aprobar(c);
  await s.enviar("/factura/descartar", { factura: a, version: 1 });
  await aprobar(b);
  assert.deepEqual([uno("SELECT numero FROM facturas WHERE factura_id = ?", c).numero, uno("SELECT numero FROM facturas WHERE factura_id = ?", b).numero], [148, 149]);
  await s.enviar("/factura/anular", { factura: b });
  const d = await aprobada();
  assert.equal(uno("SELECT numero FROM facturas WHERE factura_id = ?", d).numero, 150);
});

test("an approved invoice can't change, and nobody approves a draft that changed meanwhile", async () => {
  await empezar();
  const id = await crear();
  assert.match((await s.enviar("/factura/editar", [...factura({ partidas: [["Otro", "1", "250"]] }), ["factura", id], ["version", 1]])).destino, /borrador/);
  assert.equal((await aprobar(id, 1)).status, 409);
  assert.equal((await aprobar(id, 2)).status, 303);
  assert.equal((await s.enviar("/factura/editar", [...factura(), ["factura", id], ["version", 3]])).status, 409);
  assert.equal((await s.herramienta("guardar_borrador_factura", { borrador: `B-${id}`, cliente: "Carlos Demo", partidas: [{ descripcion: "x", precio: "1" }] }))[1], true);
  assert.equal(saldo(id), 25000);
  assert.equal(uno("SELECT COUNT(*) AS n FROM partidas WHERE factura_id = ?", id).n, 1);
});

test("a stale edit changes neither the draft nor its lines", async () => {
  await empezar();
  const id = await crear({ partidas: [["Uno", "1", "10"], ["Dos", "1", "20"]] });
  assert.equal((await s.enviar("/factura/editar", [...factura(), ["factura", id], ["version", 9]])).status, 409);
  assert.equal(uno("SELECT COUNT(*) AS n FROM partidas WHERE factura_id = ?", id).n, 2);
  assert.equal(uno("SELECT COUNT(*) AS n FROM actividad WHERE accion = 'factura_editada'").n, 0);
});

// Fifteen ways to pay a $100 invoice: the payments, how many are accepted and what is still owed.
const PAGOS = [
  [["100"], 1, 0], [["40"], 1, 6000], [["40", "60"], 2, 0], [["33.33", "33.33", "33.34"], 3, 0], [["0.01"], 1, 9999],
  [["99.99", "0.01"], 2, 0], [["99.99", "0.02"], 1, 1], [["100.01"], 0, 10000], [["0"], 0, 10000], [["-5"], 0, 10000],
  [["abc"], 0, 10000], [["100", "1"], 1, 0], [["$50.00", "50"], 2, 0], [["1,000"], 0, 10000], [["12.345"], 0, 10000],
];
for (const [importes, aceptados, falta] of PAGOS) {
  test(`payments ${importes.join(" + ")} leave ${falta} cents`, async () => {
    await empezar();
    const id = await aprobada();
    let bien = 0;
    for (const importe of importes) bien += (await pagar(id, importe)).status === 303 ? 1 : 0;
    assert.deepEqual([bien, saldo(id)], [aceptados, falta]);
  });
}

test("the same form counts once, and a wrong payment can be voided without erasing it", async () => {
  await empezar();
  const id = await aprobada();
  for (let i = 0; i < 2; i += 1) assert.equal((await pagar(id, "40", { clave: "k1" })).status, 303);
  assert.equal((await pagar(id, "50", { clave: "k1" })).status, 409);
  assert.equal(saldo(id), 6000);
  assert.equal((await s.enviar("/factura/anular", { factura: id })).status, 409);
  await s.enviar("/pago/quitar", { pago: 1 });
  assert.equal(saldo(id), 10000);
  assert.equal(uno("SELECT estado FROM pagos").estado, "anulado");
  assert.equal((await pagar(id, "10", { fecha: "2999-01-01" })).status, 400);
});

test("a paid invoice never gets a reminder, and a payment withdraws the ones not sent", async () => {
  await empezar();
  const id = await aprobada({ idioma: "en" });
  await s.enviar("/recordatorio/preparar", { factura: id });
  assert.match(uno("SELECT texto FROM recordatorios").texto, /^Hello, Carlos Demo:[\s\S]*F-001 was due on January 20, 2026[\s\S]*\$100\.00/);
  await s.enviar("/recordatorio/aprobar", { recordatorio: 1, version: 1, texto: "Hello! It's $100." });
  assert.deepEqual({ ...uno("SELECT estado, texto FROM recordatorios") }, { estado: "aprobado", texto: "Hello! It's $100." });
  await pagar(id, "30");
  assert.equal(uno("SELECT estado FROM recordatorios").estado, "cancelado");
  await pagar(id, "70");
  assert.equal((await s.enviar("/recordatorio/preparar", { factura: id })).status, 409);
  assert.equal((await s.herramienta("guardar_recordatorio", { factura: "F-001", texto: "Pague" }))[1], true);
  assert.doesNotMatch((await s.ver(`/factura/${id}`)).texto, /recordatorio\/preparar/);
});

test("the person sends the reminder: WhatsApp and email open with the approved text", async () => {
  await empezar();
  const id = await aprobada({ telefono: "(555) 010-0000", correo: "carlos@example.com" });
  await s.enviar("/recordatorio/preparar", { factura: id });
  await s.enviar("/recordatorio/aprobar", { recordatorio: 1, version: 1, texto: "Hola & gracias" });
  const { texto } = await s.ver(`/factura/${id}`);
  assert.match(texto, /https:\/\/wa\.me\/15550100000\?text=Hola%20%26%20gracias/);
  assert.match(texto, /mailto:carlos@example\.com\?subject=/);
});

test("today's money follows what is recorded, and a bill is paid once per date", async () => {
  await empezar();
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: NEGOCIO.zona }).format(new Date());
  const id = await aprobada();
  await pagar(id, "100", { fecha: hoy });
  await s.enviar("/cuenta/agregar", { nombre: "Renta", importe: "300", vence: hoy, repite: "mes", clave: "c1" });
  await s.enviar("/cuenta/agregar", { nombre: "Renta", importe: "300", vence: hoy, repite: "mes", clave: "c1" });
  assert.equal((await s.enviar("/cuenta/pagada", { cuenta: 1, vence: hoy })).status, 303);
  assert.equal((await s.enviar("/cuenta/pagada", { cuenta: 1, vence: hoy })).status, 409);
  assert.equal((await s.herramienta("ver_proximos_30_dias"))[0].dinero_hoy, "$800.00");
  await s.enviar("/saldo", { saldo: "750" });
  assert.equal((await s.herramienta("ver_proximos_30_dias"))[0].dinero_hoy, "$750.00");
});

test("a copy restores into an empty department, and a changed file is refused", async () => {
  await empezar();
  const id = await aprobada({ cliente: "Peña & Hijos" });
  await pagar(id, "40");
  await s.enviar("/cuenta/agregar", { nombre: "Renta", importe: "300", vence: "2026-03-31", repite: "mes" });
  const copia = (await s.ver("/copia")).texto;
  const subir = (contenido, usuario) => {
    const d = new FormData();
    d.set("archivo", new File([contenido], "copia.json", { type: "application/json" }));
    return s.enviar("/restaurar", d, { usuario });
  };
  assert.equal((await subir(copia, "ana")).status, 409);
  assert.equal((await subir(copia.replace('"importe_centavos":4000', '"importe_centavos":40000'), "beto")).status, 400);
  assert.equal((await subir("hola", "beto")).status, 400);
  assert.equal((await subir(copia, "beto")).status, 303);
  const sinFecha = (texto) => JSON.parse(texto).tablas;
  assert.deepEqual(sinFecha((await s.ver("/copia", "beto")).texto), sinFecha(copia));
});

test("one button changes the language, and both languages have every text", async () => {
  await empezar();
  await s.enviar("/idioma", { idioma: "en", ruta: "/flujo" });
  assert.match((await s.ver("/flujo")).texto, /<html lang="en"[^>]*>[\s\S]*Your next 30 days/);
  assert.equal((await s.enviar("/idioma", { idioma: "es", ruta: "//otro.example" })).destino, "/");
  const claves = (o) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? claves(v).map((c) => `${k}.${c}`) : [k]));
  for (const textos of [TEXTOS, AVISOS, HECHO]) assert.deepEqual(claves(textos.es), claves(textos.en));
});

test("the page is at night until the person picks day, and each person has their own", async () => {
  await empezar();
  const tema = async (usuario) => /<html lang="es"(?: data-tema="(\w+)")?>/.exec((await s.ver("/flujo", usuario)).texto)[1];
  assert.equal(await tema(), "oscuro");
  assert.equal((await s.enviar("/tema", { tema: "claro", ruta: "/flujo" })).destino, "/flujo");
  assert.equal(await tema(), "claro");
  await s.enviar("/negocio/guardar", { ...NEGOCIO, nombre: "Beto" }, { usuario: "beto" });
  assert.equal(await tema("beto"), "oscuro");
  for (const valor of ["", '"><b>']) {
    await s.enviar("/tema", { tema: valor, ruta: "/flujo" });
    assert.equal(await tema(), "oscuro");
  }
  s.db.sqlite.exec("DROP TABLE preferencias");
  assert.equal((await s.ver("/flujo")).status, 200);
});

test("four sizes of letters, and spaces of 8 points", () => {
  const tamanos = new Set([...ESTILO.matchAll(/font-size:([^;}]+)/g)].map((x) => x[1]).filter((x) => x !== "11pt"));
  assert.deepEqual([...tamanos].sort(), ["var(--t1)", "var(--t2)", "var(--t3)", "var(--t4)"]);
  for (const [regla, valor] of ESTILO.matchAll(/(?:margin|padding|gap|border-radius|min-height)[a-z-]*:([^;}]+)/g)) {
    for (const [, numero] of valor.matchAll(/(\d*\.?\d+)rem/g)) assert.ok(Number(numero) % 0.5 === 0 || Number(numero) === 0.25, regla);
  }
});

// WCAG contrast between two #RRGGBB colors.
const luz = (color) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);

test("letters can be read on every color, on white and on black", () => {
  const temas = [...ESTILO.matchAll(/color-scheme:[^}]*/g)].map(([texto]) => Object.fromEntries([...texto.matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/g)].map((x) => x.slice(1))));
  assert.ok(temas.length >= 2);
  for (const c of temas) {
    const pares = [["tinta", "papel"], ["suave", "papel"], ["suave", "hoja"], ["alerta", "hoja"], ["sobre", "boton"], ...["facturas", "cobros", "pagos", "cuentas", "flujo", "nora"].map((a) => [`en-${a}`, a])];
    for (const [letra, fondo] of pares) assert.ok(contraste(c[letra], c[fondo]) >= 4.5, `${letra} on ${fondo}: ${contraste(c[letra], c[fondo])}`);
  }
  for (const [, letra] of estiloPropio({ colores: { cobros: "#ffe066" } }).matchAll(/--en-cobros:(#\w+)/g)) assert.equal(letra, "#0c0c0c");
  assert.match(estiloPropio({ colores: { cobros: "#7a0026" } }), /--en-cobros:#ffffff/);
});

test("customer text is shown as text, never as page code", async () => {
  await empezar();
  const malo = `<script>alert(1)</script>"'`;
  const id = await aprobada({ cliente: malo, partidas: [[malo, "1", "10"]], nota: malo });
  for (const ruta of ["/", "/facturas", `/factura/${id}`, `/factura/${id}/imprimir`, "/flujo", "/negocio", "/facturas/nueva"]) {
    assert.doesNotMatch((await s.ver(ruta)).texto, /<script>alert/, ruta);
  }
});

test("every change records who did it", async () => {
  await empezar();
  const id = await aprobada();
  await s.herramienta("proponer_pago", { factura: "F-001", importe: "25" });
  await s.enviar("/pago/confirmar", { pago: 1 });
  const filas = s.db.sqlite.prepare("SELECT quien, accion FROM actividad WHERE factura_id = ? ORDER BY actividad_id").all(id).map((f) => `${f.quien}:${f.accion}`);
  assert.deepEqual(filas, ["persona:factura_creada", "persona:factura_aprobada", "asistente:pago_propuesto", "persona:pago_registrado"]);
});
