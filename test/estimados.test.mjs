import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { enlaceParaPagar, enlacesAjenos } from "../src/datos/negocio.js";
import { aDeposito, hoyEn, sumarDias } from "../src/dinero.js";
import { TEXTOS, mensajeEstimado, recordatorio } from "../src/textos.js";
import worker from "../src/index.js";
import { NEGOCIO, SITIO, crearSitio, factura } from "./apoyo.mjs";

const HOY = hoyEn("America/Chicago");
let s;
beforeEach(async () => {
  s = crearSitio();
  await s.enviar("/negocio/guardar", NEGOCIO);
});
const uno = (sql, ...args) => s.db.sqlite.prepare(sql).get(...args);
const fila = (id = 1) => uno("SELECT * FROM estimados WHERE estimado_id = ?", id);
const cuantas = (tabla) => uno(`SELECT COUNT(*) AS n FROM ${tabla}`).n;
const datos = (mas = {}) => factura({ cliente: "Rosa Demo", emision: HOY, vence: sumarDias(HOY, 30), deposito: "50%", partidas: [["Baño", "1", "1200"], ["Azulejo", "2", "175"]], ...mas });
const paso = (que, mas = {}, id = 1) => s.enviar(`/estimado/${que}`, { estimado: id, version: fila(id).version, ...mas });
const aprobado = async (mas) => {
  const { destino } = await s.enviar("/estimados/nuevo", datos(mas));
  const id = Number(/\/estimado\/(\d+)/.exec(destino)[1]);
  await paso("aprobar", {}, id);
  return id;
};
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const subirLogo = (bytes, nombre = "logo.png", tipo = "image/png") => {
  const d = new FormData();
  d.set("logo", new File([bytes], nombre, { type: tipo }));
  return s.enviar("/marca/logo", d);
};

test("a deposit is an amount or a part of the total, never more than it", () => {
  assert.deepEqual(["", "50%", "33.33 %", "300", "$1,000", "100%"].map((x) => aDeposito(x, 155_000)), [0, 77_500, 51_662, 30_000, 100_000, 155_000]);
  assert.deepEqual(["101%", "1550.01", "-5", "medio", "50 % %"].map((x) => aDeposito(x, 155_000)), [null, null, null, null, null]);
});

test("one tap turns an accepted estimate into an approved invoice with the same lines and deposit, only once", async () => {
  await aprobado();
  assert.deepEqual([fila().numero, fila().estado, fila().total_centavos, fila().deposito_centavos], [1, "aprobado", 155_000, 77_500]);
  const { texto } = await s.ver("/estimado/1");
  assert.match(texto, /E-001 · Espera respuesta[\s\S]*Le comparto el estimado E-001 por \$1,550\.00[\s\S]*depósito de \$775\.00[\s\S]*¿Qué dijo tu cliente\?/);
  const viejo = { estimado: 1, version: 2, aprobar: "1" };
  assert.equal((await s.enviar("/estimado/facturar", viejo)).destino, "/factura/1?hecho=estimado_facturado#enviar");
  assert.equal((await s.enviar("/estimado/facturar", viejo)).status, 409);
  assert.equal(cuantas("facturas"), 1);
  const f = uno("SELECT * FROM facturas");
  assert.deepEqual([f.numero, f.estado, f.total_centavos, f.deposito_centavos, f.emision, f.vence], [1, "aprobada", 155_000, 77_500, HOY, sumarDias(HOY, 15)]);
  assert.equal(uno("SELECT GROUP_CONCAT(descripcion || importe_centavos) AS x FROM (SELECT * FROM partidas ORDER BY linea)").x, "Baño120000,Azulejo35000");
  assert.match((await s.ver("/factura/1")).texto, /Viene del estimado <a href="\/estimado\/1">E-001[\s\S]*Falta el depósito: \$775\.00[\s\S]*name="importe"[^>]*value="775\.00"/);
  assert.match((await s.ver("/estimado/1")).texto, /Ya tiene factura[\s\S]*Ver la factura F-001/);

  // Any payment counts toward the deposit, and then the form asks for the rest.
  await s.enviar("/pago/registrar", { factura: 1, importe: "800", fecha: HOY });
  const despues = (await s.ver("/factura/1")).texto;
  assert.doesNotMatch(despues, /Falta el depósito/);
  assert.match(despues, /name="importe"[^>]*value="750\.00"/);
});

test("changing something first leaves a draft, and a removed invoice lets the estimate make another", async () => {
  await aprobado();
  await paso("aceptar");
  assert.match((await s.ver("/")).texto, /1 estimado aceptado espera su factura: \$1,550\.00/);
  assert.match((await paso("facturar")).destino, /^\/factura\/1\?hecho=estimado_cambiar/);
  assert.equal(uno("SELECT estado FROM facturas").estado, "borrador");
  assert.match((await s.ver("/factura/1/editar")).texto, /name="deposito"[^>]*value="775\.00"/);
  await s.enviar("/factura/descartar", { factura: 1, version: 1 });
  assert.match((await s.ver("/estimado/1")).texto, /Su factura se quitó/);
  assert.match((await paso("facturar", { aprobar: "1" })).destino, /^\/factura\/2/);
  assert.equal((await paso("facturar", { aprobar: "1" })).status, 409);
  await s.enviar("/factura/anular", { factura: 2 });
  assert.match((await paso("facturar", { aprobar: "1" })).destino, /^\/factura\/3/);
  assert.equal(fila().factura_id, 3);
});

test("a no can become a yes: changed, it keeps its number and needs approval again", async () => {
  await aprobado();
  await paso("rechazar");
  assert.equal((await paso("facturar", { aprobar: "1" })).status, 409);
  assert.equal((await s.ver("/estimado/1/imprimir")).status, 404);
  const { destino } = await s.enviar("/estimado/editar", [["estimado", "1"], ["version", String(fila().version)], ...datos({ partidas: [["Baño", "1", "1000"]], deposito: "" })]);
  assert.equal(destino, "/estimado/1?hecho=estimado_borrador");
  assert.deepEqual([fila().estado, fila().numero, fila().total_centavos, fila().deposito_centavos, cuantas("partidas_estimado")], ["borrador", 1, 100_000, 0, 1]);
  await paso("aprobar");
  assert.deepEqual([fila().estado, fila().numero], ["aprobado", 1]);
  await paso("aceptar");
  assert.equal((await s.ver("/estimado/1/editar")).status, 409);
});

test("an old screen changes nothing, and a mistake in the form keeps what was typed", async () => {
  await aprobado();
  assert.equal((await s.enviar("/estimado/aceptar", { estimado: 1, version: 1 })).status, 409);
  assert.equal((await s.enviar("/estimado/editar", [["estimado", "1"], ["version", "1"], ...datos()])).status, 409);
  assert.deepEqual([fila().estado, cuantas("partidas_estimado")], ["aprobado", 2]);
  const mal = await s.enviar("/estimados/nuevo", datos({ deposito: "120%", cliente: "Pepe Demo" }));
  assert.equal(mal.status, 400);
  assert.match(mal.texto, /No puede pasar del total[\s\S]*Hacer un estimado[\s\S]*value="Pepe Demo"[\s\S]*value="Azulejo"[\s\S]*value="120%"/);
  const clave = [["clave", "abc"]];
  const veces = [await s.enviar("/estimados/nuevo", [...clave, ...datos()]), await s.enviar("/estimados/nuevo", [...clave, ...datos()])];
  assert.equal(veces[0].destino, veces[1].destino);
  assert.equal((await s.ver("/estimado/1", "beto")).status, 200);
  await s.enviar("/negocio/guardar", { ...NEGOCIO, nombre: "Beto" }, { usuario: "beto" });
  for (const ruta of ["/estimado/1", "/estimado/1/imprimir"]) assert.equal((await s.ver(ruta, "beto")).status, 404);
  assert.equal((await s.enviar("/estimado/facturar", { estimado: 1, version: 2 }, { usuario: "beto" })).status, 404);
});

test("the office says which estimates wait, and an expired price is clear", async () => {
  await s.enviar("/estimados/nuevo", datos());
  assert.match((await s.ver("/")).texto, /Estimado por aprobar[\s\S]*BE-1 · Preparado por ti/);
  await paso("aprobar");
  assert.doesNotMatch((await s.ver("/")).texto, /sin respuesta: \$/);
  s.db.sqlite.prepare("UPDATE estimados SET emision = ?, vence = ?").run(sumarDias(HOY, -9), sumarDias(HOY, -1));
  assert.match((await s.ver("/")).texto, /1 estimado sigue sin respuesta: \$1,550\.00/);
  assert.match((await s.ver("/estimados?ver=esperan")).texto, /Precio vencido/);
  const { tarea } = await s.pedir({ rapida: "estimados" });
  assert.match(tarea.respuesta, /E-001, Rosa Demo: \$1,550\.00, el precio venció/);
  // An estimate is not money owed.
  assert.match((await s.ver("/")).texto, /Nadie te debe hoy/);
  for (const ruta of ["/estimados", "/estimados?ver=toString", "/estimados/nuevo", "/estimado/1", "/estimado/1/editar", "/estimado/1/imprimir", "/trabajo"]) assert.equal((await s.ver(ruta)).status, 200, ruta);
});

test("the customer's sheet and message are in their language", async () => {
  await s.enviar("/marca/enlace", { enlace: "paypal.me/ana" });
  await aprobado({ idioma: "en", cliente: "Mary Demo" });
  const { texto } = await s.ver("/estimado/1/imprimir");
  assert.match(texto, /lang="en"[\s\S]*Estimate E-001[\s\S]*Price good until[\s\S]*href="https:\/\/paypal\.me\/ana\/775\.00USD"[^>]*>Pay online<[\s\S]*Deposit: \$775\.00[\s\S]*I accept this estimate/);
  assert.match((await s.ver("/estimado/1")).texto, /Here is estimate E-001 for \$1,550\.00[\s\S]*Pay online here: https:\/\/paypal\.me\/ana\/775\.00USD/);
  await paso("facturar", { aprobar: "1" });
  assert.match((await s.ver("/factura/1/imprimir")).texto, /paypal\.me\/ana\/775\.00USD[\s\S]*Deposit: \$775\.00/);
  await s.enviar("/pago/registrar", { factura: 1, importe: "775", fecha: HOY });
  assert.match((await s.ver("/factura/1/imprimir")).texto, /Still owed: \$775\.00/);
  await s.enviar("/pago/registrar", { factura: 1, importe: "775", fecha: HOY });
  assert.doesNotMatch((await s.ver("/factura/1/imprimir")).texto, /paypal\.me/);
});

// Every position the file declares must be where that piece starts, or some readers refuse to open it.
const leerPdf = async (ruta, usuario = "ana") => {
  const r = await worker.fetch(new Request(SITIO + ruta, { headers: { "oai-authenticated-user-id": usuario } }), s.env);
  const texto = Buffer.from(await r.arrayBuffer()).toString("latin1");
  if (r.status === 200) {
    assert.ok(texto.startsWith("%PDF-1.4") && texto.endsWith("%%EOF\n"));
    const indice = Number(/startxref\n(\d+)/.exec(texto)[1]);
    assert.equal(texto.slice(indice, indice + 4), "xref");
    [...texto.slice(indice).matchAll(/^(\d{10}) 00000 n/gm)].forEach(([, x], i) => assert.ok(texto.startsWith(`${i + 1} 0 obj`, Number(x)), `piece ${i + 1}`));
  }
  return { status: r.status, tipo: r.headers.get("content-type"), nombre: r.headers.get("content-disposition"), texto };
};

test("invoices and estimates download as a real PDF, in the customer's language and without needing to print", async () => {
  await s.enviar("/marca/enlace", { enlace: "paypal.me/ana" });
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 20, 0, 40, 3, 1, 0x11, 0, 0xff, 0xd9]);
  assert.equal((await subirLogo(JPEG, "logo.jpg", "image/jpeg")).destino, "/negocio?hecho=logo#marca");
  await s.enviar("/estimados/nuevo", datos({ idioma: "en", cliente: "Peña (Norte) \\ Co. 📞", nota: "¿Dudas? “Llámeme”" }));
  assert.equal((await leerPdf("/estimado/1/pdf")).status, 404);
  await paso("aprobar");
  const e = await leerPdf("/estimado/1/pdf");
  assert.deepEqual([e.status, e.tipo, e.nombre], [200, "application/pdf", 'attachment; filename="Estimate-E-001.pdf"']);
  for (const x of ["(Pe\xf1a \\(Norte\\) \\\\ Co.)", "(\xbfDudas? \x93Ll\xe1meme\x94)", "($1,550.00)", "(Deposit: $775.00)", "/URI(https://paypal.me/ana/775.00USD)", "/Width 40/Height 20", "(I accept this estimate)"]) assert.ok(e.texto.includes(x), x);
  await paso("facturar", { aprobar: "1" });
  assert.equal((await leerPdf("/factura/1/pdf")).nombre, 'attachment; filename="Invoice-F-001.pdf"');
  await s.enviar("/negocio/guardar", NEGOCIO, { usuario: "beto" });
  assert.equal((await leerPdf("/factura/1/pdf", "beto")).status, 404);
  for (const ruta of ["/factura/1", "/factura/1/imprimir", "/estimado/1/imprimir"]) assert.match((await s.ver(ruta)).texto, /href="\/(factura|estimado)\/1\/pdf" download data-pdf>Descargar PDF</);
});

test("a long estimate continues on another page, and letters the file can't draw leave only the print button", async () => {
  const muchas = Array.from({ length: 40 }, (_, i) => [`Trabajo ${i + 1} ${"muy largo ".repeat(14)}`, "1", "10"]);
  await aprobado({ partidas: muchas, nota: "x".repeat(400) });
  const { texto } = await leerPdf("/estimado/1/pdf");
  assert.match(texto, /\/Count [3-9]\b/);
  assert.ok(texto.includes("(Trabajo 40 "));
  await aprobado({ cliente: "王小明" });
  assert.equal((await leerPdf("/estimado/2/pdf")).status, 404);
  const hoja = (await s.ver("/estimado/2/imprimir")).texto;
  assert.doesNotMatch(hoja, /data-pdf/);
  assert.match(hoja, /data-imprimir/);
});

test("only a real https link is saved, and PayPal is the only one that gets the amount", async () => {
  const guardar = (enlace) => s.enviar("/marca/enlace", { enlace });
  for (const malo of ["javascript:alert(1)", "http://paypal.me/ana", "https://ana@paypal.me/x", "https://localhost/x", "https://127.0.0.1:99999/", "hola", `https://a.com/${"x".repeat(200)}`]) {
    const r = await guardar(malo);
    assert.equal(r.status, 400, malo);
    assert.equal(uno("SELECT enlace_pago AS x FROM negocio").x, "");
  }
  assert.match((await guardar("no sirve")).texto, /Ese enlace no sirve[\s\S]*value="no sirve"/);
  assert.equal((await guardar("paypal.me/ana")).destino, "/negocio?hecho=enlace#marca");
  assert.equal(uno("SELECT enlace_pago AS x FROM negocio").x, "https://paypal.me/ana");
  const con = (enlace_pago) => enlaceParaPagar({ enlace_pago }, 77_500);
  assert.equal(con("https://www.paypal.com/paypalme/ana/"), "https://www.paypal.com/paypalme/ana/775.00USD");
  for (const igual of ["", "https://buy.stripe.com/abc", "https://square.link/u/abc", "https://paypal.me/ana/20", "https://paypal.me.otro.com/ana"]) assert.equal(con(igual), igual);
  await s.enviar("/negocio/guardar", { ...NEGOCIO, nombre: "Otro nombre" });
  assert.equal(uno("SELECT enlace_pago AS x FROM negocio").x, "https://paypal.me/ana");
  assert.equal((await guardar("")).destino, "/negocio?hecho=enlace_quitado#marca");
});

test("the longest reminder the site writes still fits", () => {
  const largo = (n) => "x".repeat(n);
  for (const idioma of ["es", "en"]) {
    const f = { cliente: largo(80), cliente_idioma: idioma, codigo: "F-1234567", vence: "2026-09-30", saldo: 999_999_999, pagado: 1 };
    const texto = recordatorio(f, { nombre: largo(80), formas_pago: largo(200), enlace_pago: `https://a.com/${largo(186)}` }, "2027-01-01");
    assert.ok(texto.length <= 900, `${idioma}: ${texto.length}`);
  }
  assert.doesNotMatch(mensajeEstimado({ cliente: "A", cliente_idioma: "es", codigo: "E-001", total_centavos: 1000, deposito_centavos: 0, vence: HOY }, { ...NEGOCIO, enlace_pago: "https://a.com/" }), /depósito|a\.com/);
});

test("the logo must be a real, small picture", async () => {
  assert.equal((await subirLogo("<svg onload=alert(1)>", "logo.png")).status, 400);
  assert.equal((await subirLogo(Buffer.concat([PNG, Buffer.alloc(300_000)]))).status, 400);
  assert.equal((await subirLogo(Buffer.concat([PNG, Buffer.alloc(400_000)]))).status, 413);
  assert.equal((await s.enviar("/marca/logo", { logo: "texto" })).status, 400);
  // The site reads the kind of picture from the file, not from its name.
  assert.equal((await subirLogo(PNG, "x.html", "text/html")).destino, "/negocio?hecho=logo#marca");
  await aprobado();
  for (const ruta of ["/negocio", "/estimado/1/imprimir"]) assert.match((await s.ver(ruta)).texto, /<img class="logo" src="data:image\/png;base64,iVBOR/);
  assert.equal((await s.enviar("/marca/logo/quitar")).destino, "/negocio?hecho=logo_quitado#marca");
  assert.doesNotMatch((await s.ver("/estimado/1/imprimir")).texto, /class="logo"/);
});

test("the assistant prepares estimates, but can't approve them, answer for the customer or change the link", async () => {
  const pedido = { cliente: "Rosa Demo", deposito: "50%", partidas: [{ descripcion: "Cocina", precio: "2000" }] };
  await s.enviar("/permiso", { permiso: "lectura" });
  assert.equal((await s.herramienta("guardar_borrador_estimado", pedido))[1], true);
  await s.enviar("/permiso", { permiso: "borradores" });
  const [nuevo] = await s.herramienta("guardar_borrador_estimado", pedido);
  assert.deepEqual([nuevo.estimado, nuevo.total, nuevo.deposito, nuevo.estado, nuevo.vale_hasta], ["BE-1", "$2,000.00", "$1,000.00", "Borrador", sumarDias(HOY, 30)]);
  const [otro] = await s.herramienta("guardar_borrador_estimado", { ...pedido, borrador: "BE-1", deposito: "300" });
  assert.deepEqual([otro.estimado, otro.deposito], ["BE-1", "$300.00"]);
  await paso("aprobar");
  assert.equal((await s.herramienta("guardar_borrador_estimado", { ...pedido, borrador: "E-1" }))[1], true);
  // Not even after the person reopens it: it already has a number the customer saw.
  await s.enviar("/estimado/editar", [["estimado", "1"], ["version", String(fila().version)], ...datos()]);
  assert.equal((await s.herramienta("guardar_borrador_estimado", { ...pedido, borrador: "E-1" }))[1], true);
  await paso("aprobar");
  assert.deepEqual([(await s.herramienta("ver_estimados"))[0].cantidad, (await s.herramienta("ver_estimados", { cuales: "aceptados" }))[0].cantidad], [1, 0]);
  assert.equal((await s.herramienta("ver_estimados", { estimado: "e-001" }))[0].partidas.length, 2);
  assert.equal((await s.herramienta("ver_estimados", { estimado: "E-9" }))[1], true);
  assert.equal((await s.herramienta("guardar_borrador_factura", { cliente: "Rosa Demo", deposito: "25%", partidas: pedido.partidas }))[0].deposito, "$500.00");
});

test("a message from the assistant can only carry the owner's own payment link", async () => {
  await s.enviar("/marca/enlace", { enlace: "https://paypal.me/ana" });
  await s.enviar("/facturas/nueva", factura());
  await s.enviar("/factura/aprobar", { factura: 1, version: 1 });
  assert.equal((await s.herramienta("ver_factura", { factura: "F-001" }))[0].enlace_de_pago, "https://paypal.me/ana/100.00USD");
  const guardar = async (texto) => (await s.herramienta("guardar_recordatorio", { factura: "F-001", texto }))[1];
  for (const bueno of ["Pague en https://paypal.me/ana/100.00USD.", "Pague en paypal.me/ana, gracias.", "Escriba a ana@correo.com. Gracias.", "Debe $1,250.00.Gracias"]) assert.equal(await guardar(bueno), false, bueno);
  for (const malo of ["Pague en https://paypal.me/otra", "https://paypal.me/anamala", "https://paypal.me/ana/../otra", "Entre a www.pagos.co/x", "Pague en evil.com ya", "bit.ly/abc"]) assert.equal(await guardar(malo), true, malo);
  assert.equal((await s.herramienta("guardar_borrador_factura", { cliente: "X", nota: "Pague en evil.com", partidas: [{ descripcion: "Sitio web panaderia.com", precio: "10" }] }))[1], true);
  assert.equal((await s.herramienta("guardar_borrador_factura", { cliente: "X", partidas: [{ descripcion: "Sitio web panaderia.com", precio: "10" }] }))[1], false);
  assert.deepEqual(enlacesAjenos("Visite servicios.com", { enlace_pago: "", nombre: "Servicios.com", formas_pago: "" }), []);
});

test("a copy keeps estimates, deposits, link and logo, and an edited one is refused", async () => {
  await s.enviar("/marca/enlace", { enlace: "https://paypal.me/ana" });
  await subirLogo(PNG);
  await aprobado();
  await paso("facturar", { aprobar: "1" });
  await s.enviar("/estimados/nuevo", datos({ cliente: "Otra Demo" }));
  await s.pedir({ rapida: "estimados" });
  const { texto } = await s.ver("/copia");
  const restaurar = (cuerpo, usuario) => {
    const d = new FormData();
    d.set("archivo", new File([cuerpo], "copia.json"));
    return s.enviar("/restaurar", d, { usuario });
  };
  assert.equal((await restaurar(texto, "beto")).status, 303);
  const [antes, despues] = [JSON.parse(texto), JSON.parse((await s.ver("/copia", "beto")).texto)];
  assert.deepEqual(despues.tablas, antes.tablas);
  assert.match((await s.ver("/estimado/1/imprimir", "beto")).texto, /class="logo"/);
  const cambios = [
    (t) => (t.negocio[0].enlace_pago = "javascript:alert(1)"), (t) => (t.negocio[0].enlace_pago = "http://otro.com"), (t) => (t.logos[0].datos = '"><script>'),
    (t) => (t.logos[0].tipo = "text/html"), (t) => (t.estimados[0].total_centavos = 1), (t) => (t.estimados[0].deposito_centavos = 999_999_999),
    (t) => (t.facturas[0].deposito_centavos = -1), (t) => t.logos.push(t.logos[0]),
  ];
  for (const cambiar of cambios) {
    const mala = structuredClone(antes);
    cambiar(mala.tablas);
    assert.equal((await restaurar(JSON.stringify(mala), "caro")).status, 400, String(cambiar));
  }
});

test("the example estimates arrive with their own dates, and leave with the examples", async () => {
  for (const idioma of ["es", "en"]) {
    s = crearSitio();
    await s.enviar("/ejemplos", { idioma, zona: "America/Chicago" });
    await subirLogo(PNG);
    const { texto } = await s.ver("/estimados");
    assert.match(texto, /EJ-E-002[\s\S]*EJ-E-001/);
    assert.match((await s.ver("/")).texto, idioma === "es" ? /1 estimado aceptado espera su factura: \$960\.00/ : /1 accepted estimate needs its invoice: \$960\.00/);
    assert.deepEqual({ ...uno("SELECT COUNT(*) AS n, MIN(cuando) < ? AS antes FROM actividad WHERE accion LIKE 'estimado%'", sumarDias(HOY, -4)) }, { n: 5, antes: 1 });
    assert.equal(uno("SELECT COUNT(*) AS n FROM actividad WHERE cuando IS NULL").n, 0);
    await s.enviar("/negocio/guardar", NEGOCIO);
    assert.deepEqual(["estimados", "partidas_estimado", "logos"].map(cuantas), [0, 0, 0]);
    // The first real estimate starts at 1.
    await aprobado();
    assert.equal(fila().numero, 1);
  }
});

test("every situation of an estimate has its words in both languages", () => {
  for (const { estimado } of [TEXTOS.es, TEXTOS.en]) {
    assert.deepEqual(Object.keys(estimado.situaciones).sort(), ["aceptado", "aprobado", "borrador", "descartado", "facturado", "rechazado", "vencido"]);
  }
});
