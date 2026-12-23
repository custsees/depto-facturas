import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { TEXTOS } from "../src/textos.js";
import { NEGOCIO, crearSitio, factura } from "./apoyo.mjs";

const { fetch: real } = globalThis;
let s;
beforeEach(() => {
  s = crearSitio();
});
afterEach(() => {
  globalThis.fetch = real;
});
const empezar = (mas = {}) => s.enviar("/negocio/guardar", { ...NEGOCIO, permiso: "borradores", ...mas });
const conFactura = async (mas) => {
  await empezar(mas);
  await s.enviar("/facturas/nueva", factura());
  await s.enviar("/factura/aprobar", { factura: 1, version: 1 });
};
const contar = (tabla) => s.db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get().n;
const permiso = () => s.db.sqlite.prepare("SELECT permiso FROM negocio").get().permiso;

// Stands in for OpenAI: each answer is a list of output items, or [status, error code].
const usar = (name, args) => ({ type: "function_call", call_id: `c-${name}`, name, arguments: JSON.stringify(args) });
const decir = (text) => ({ type: "message", role: "assistant", content: [{ type: "output_text", text }] });
function conOpenAI(...respuestas) {
  const recibidas = [];
  s.env.OPENAI_API_KEY = "clave-de-prueba";
  globalThis.fetch = async (url, opciones) => {
    recibidas.push({ url, clave: opciones.headers.authorization, ...JSON.parse(opciones.body) });
    const r = respuestas.shift();
    return typeof r[0] === "number" ? Response.json({ error: { code: r[1] } }, { status: r[0] }) : Response.json({ output: r });
  };
  return recibidas;
}

test("one-tap questions answer with the site's own numbers, without calling anyone", async () => {
  globalThis.fetch = () => assert.fail("nothing should leave the site");
  await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" });
  for (const cual of Object.keys(TEXTOS.es.rapidas)) {
    const { status, tarea } = await s.pedir({ rapida: cual });
    assert.deepEqual([status, tarea.estado, tarea.via], [303, "lista", "sitio"], cual);
    assert.doesNotMatch(tarea.respuesta, /undefined|NaN|null/);
  }
  const { destino, tarea } = await s.pedir({ texto: "quien me debe" });
  assert.match(tarea.respuesta, /Te deben \$2,740\.00[\s\S]*Taller Ficticio: \$480\.00, venció/);
  assert.match((await s.ver(destino)).texto, /Te deben \$2,740\.00/);
  await s.enviar("/idioma", { idioma: "en", ruta: "/" });
  assert.match((await s.pedir({ rapida: "alcanza" })).tarea.respuesta, /^Not quite\. In the next 30 days/);
});

test("reminders for everything overdue are prepared once, and wait for the person", async () => {
  await s.enviar("/ejemplos", { idioma: "es", zona: "America/Chicago" });
  assert.match((await s.pedir({ rapida: "recordar" })).tarea.respuesta, /Preparé un recordatorio para: Sample Realty/);
  assert.match((await s.pedir({ rapida: "recordar" })).tarea.respuesta, /ya tiene un recordatorio/);
  assert.equal(contar("recordatorios"), 2);
  assert.match((await s.ver()).texto, /Necesita tu decisión <b class="cuenta">3</);
});

test("without a key, a task waits and ChatGPT can answer it once", async () => {
  await conFactura();
  const { destino, tarea } = await s.pedir({ texto: "Redacta un recordatorio más formal" });
  assert.deepEqual([tarea.estado, tarea.via], ["espera", "chatgpt"]);
  assert.match((await s.ver(destino)).texto, /conecta tu clave de OpenAI[\s\S]*revisa mis tareas en espera/);
  assert.deepEqual((await s.herramienta("ver_tareas_en_espera"))[0].tareas, [{ tarea: "1", pedido: "Redacta un recordatorio más formal" }]);
  assert.equal((await s.herramienta("contestar_tarea", { tarea: "1", respuesta: "<b>Listo</b>" }))[1], false);
  assert.equal((await s.herramienta("contestar_tarea", { tarea: "1", respuesta: "Otra vez" }))[1], true);
  assert.match((await s.ver("/tareas")).texto, /&lt;b&gt;Listo&lt;\/b&gt;[\s\S]*Contestado en ChatGPT/);
});

test("with a key, the team uses the site's tools and leaves a draft to approve", async () => {
  await conFactura();
  const recibidas = conOpenAI(
    [{ type: "reasoning", id: "r1", encrypted_content: "x" }, usar("ver_factura", { factura: "F-001" })],
    [usar("guardar_recordatorio", { factura: "F-001", texto: "Hola, Carlos." })],
    [decir("Guardé un **recordatorio** para Carlos.")],
  );
  const { destino, tarea } = await s.pedir({ texto: "Recuérdale a Carlos", area: "nora" });
  assert.deepEqual([tarea.estado, tarea.via, tarea.area, tarea.respuesta], ["lista", "openai", "cobros", "Guardé un recordatorio para Carlos."]);
  assert.deepEqual(JSON.parse(tarea.guardados), [{ que: "guardar_recordatorio", factura_id: 1 }]);
  assert.match((await s.ver(destino)).texto, /href="\/factura\/1#recordatorio"/);
  assert.equal(s.db.sqlite.prepare("SELECT estado || creado_por AS x FROM recordatorios").get().x, "pendienteasistente");
  const [primera, , ultima] = recibidas;
  assert.deepEqual([primera.url, primera.clave, primera.store], ["https://api.openai.com/v1/responses", "Bearer clave-de-prueba", false]);
  assert.ok(primera.tools.every((h) => !/tarea|aprobar|confirmar|enviar/.test(h.name)));
  assert.equal(ultima.input.find((x) => x.type === "reasoning").encrypted_content, "x");
  assert.match(ultima.input.find((x) => x.call_id === "c-ver_factura" && x.type === "function_call_output").output, /\$100\.00/);
});

test("the key never reaches the page, the tasks or the copy", async () => {
  await conFactura();
  conOpenAI([decir("Hola")]);
  await s.pedir({ texto: "Hola" });
  for (const ruta of ["/", "/?tarea=1", "/tareas", "/negocio", "/copia"]) assert.doesNotMatch((await s.ver(ruta)).texto, /clave-de-prueba/, ruta);
});

test("on read only nothing is saved, and the person can allow drafts and repeat", async () => {
  await conFactura({ permiso: "lectura" });
  const intento = [usar("guardar_recordatorio", { factura: "F-001", texto: "Hola" })];
  conOpenAI(intento, [decir("No pude guardarlo.")], intento, [decir("Guardado.")]);
  const { destino, tarea } = await s.pedir({ texto: "Recuérdale a Carlos" });
  assert.deepEqual([tarea.falta_permiso, contar("recordatorios")], ["borradores", 0]);
  assert.match((await s.ver(destino)).texto, /Permitir &quot;Borradores&quot; y repetir/);
  await s.enviar("/tarea/repetir", { tarea: 1, permitir: "borradores", ruta: "/" });
  assert.deepEqual([permiso(), contar("recordatorios"), contar("tareas")], ["borradores", 1, 2]);
  assert.doesNotMatch((await s.ver("/tareas")).texto, /Permitir/);
  assert.equal((await s.enviar("/tarea/repetir", { tarea: 1, permitir: "todo" }, { origen: { origin: "https://otro.example" } })).status, 403);
  conOpenAI([decir("Listo")]);
  await s.enviar("/tarea/repetir", { tarea: 1, permitir: "lectura", ruta: "/" });
  assert.equal(permiso(), "borradores");
});

for (const [respuesta, texto] of [
  [[401, "invalid_api_key"], /no aceptó la clave/],
  [[429, "project_spend_limit_exceeded"], /límite de gasto/],
  [[429, "rate_limit_exceeded"], /Intenta otra vez/],
  [[404, "model_not_found"], /no pudo usar el modelo/],
]) {
  test(`OpenAI says ${respuesta[1]}: the person reads what to do and can try again`, async () => {
    await conFactura();
    conOpenAI(respuesta);
    const { destino, tarea } = await s.pedir({ texto: "¿Cómo vamos?" });
    assert.equal(tarea.estado, "fallo");
    const pagina = (await s.ver(destino)).texto;
    assert.match(pagina, texto);
    assert.match(pagina, /Intentar otra vez/);
  });
}

test("the same form asks once, and a day has a limit", async () => {
  await conFactura();
  const recibidas = conOpenAI([decir("Uno")], [decir("Dos")]);
  for (let i = 0; i < 2; i += 1) assert.match((await s.pedir({ texto: "Hola", clave: "k1" })).destino, /tarea=1$/);
  assert.equal(recibidas.length, 1);
  s.db.sqlite.exec(`WITH RECURSIVE n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < 60)
    INSERT INTO tareas (owner_id, tarea_id, area, texto, estado, via, creado) SELECT 'ana', i, 'nora', 'x', 'lista', 'openai', '${new Date().toISOString()}' FROM n`);
  assert.equal((await s.pedir({ texto: "Una más" })).status, 429);
  assert.equal((await s.pedir({ rapida: "mes" })).status, 303);
  assert.equal(recibidas.length, 1);
});

test("a tool that never stops ends with a clear message", async () => {
  await conFactura();
  const recibidas = conOpenAI(...Array.from({ length: 8 }, () => [usar("ver_resumen", {})]));
  assert.equal((await s.pedir({ texto: "Da vueltas" })).tarea.estado, "fallo");
  assert.deepEqual([recibidas.length, recibidas.at(-1).tool_choice], [8, "none"]);
});

test("tasks are private, travel in the copy, and older copies still work", async () => {
  await conFactura();
  await s.pedir({ rapida: "quien_debe" });
  await s.enviar("/negocio/guardar", { ...NEGOCIO, nombre: "Beto" }, { usuario: "beto" });
  assert.doesNotMatch((await s.ver("/tareas", "beto")).texto, /Quién me debe/);
  assert.equal((await s.enviar("/tarea/repetir", { tarea: 1 }, { usuario: "beto" })).status, 404);
  const copia = JSON.parse((await s.ver("/copia")).texto);
  assert.equal(copia.tablas.tareas.length, 1);
  const subir = async (contenido, usuario) => {
    const d = new FormData();
    d.set("archivo", new File([JSON.stringify(contenido)], "copia.json"));
    return (await s.enviar("/restaurar", d, { usuario })).status;
  };
  assert.equal(await subir(copia, "carla"), 303);
  assert.match((await s.ver("/tareas", "carla")).texto, /Quién me debe/);
  copia.tablas.tareas[0].guardados = "no";
  assert.equal(await subir(copia, "dora"), 400);
  delete copia.tablas.tareas;
  assert.equal(await subir(copia, "dora"), 303);
});

test("each desk opens with its own numbers, and removing a task keeps the records", async () => {
  await conFactura();
  for (const [area, esperado] of [["facturas", /Hacer una factura/], ["cobros", /Vencido[\s\S]*\$100\.00/], ["pagos", /Recibido este mes/], ["cuentas", /A pagar en 7 días/], ["flujo", /Punto más bajo/]]) {
    assert.match((await s.ver(`/?area=${area}`)).texto.split('id="lado"')[1], esperado);
  }
  assert.equal((await s.ver("/?area=otra&tarea=99")).status, 200);
  await s.pedir({ rapida: "recordar" });
  await s.enviar("/tarea/quitar", { tarea: 1 });
  assert.deepEqual([contar("tareas"), contar("recordatorios")], [0, 1]);
});

test("your day says what to do, and it is the same on the page, in a question and in ChatGPT", async () => {
  await conFactura();
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: NEGOCIO.zona }).format(new Date());
  await s.enviar("/cuenta/agregar", { nombre: "Renta", importe: "1500", vence: hoy, repite: "no", clave: "c1" });
  const lineas = [/Paga Renta, \$1,500\.00: vence en menos de 3 días\./, /1 factura vencida todavía no tiene recordatorio: \$100\.00\./, /Te faltarían \$500\.00 el /];
  const [{ para_hoy, areas, ultimos_trabajos }] = await s.herramienta("ver_oficina");
  const pagina = (await s.ver()).texto.split('class="dia')[1].split("</section>")[0];
  const { respuesta } = (await s.pedir({ rapida: "hoy" })).tarea;
  for (const linea of lineas) for (const texto of [para_hoy.join("\n"), pagina, respuesta]) assert.match(texto, linea);
  assert.deepEqual(areas.map((a) => [a.area, a.estado]), [["Facturas", "Al día"], ["Cobros", "Atención"], ["Pagos", "Al día"], ["Cuentas", "Al día"], ["Flujo", "Atención"]]);
  assert.deepEqual([ultimos_trabajos[0].area, ultimos_trabajos[0].que, ultimos_trabajos[0].quien], ["Cuentas", "Cuenta agregada", "la persona"]);

  // A reminder already prepared leaves the list and starts waiting for the person.
  await s.pedir({ rapida: "recordar" });
  const [luego] = await s.herramienta("ver_oficina");
  assert.doesNotMatch(luego.para_hoy.join("\n"), /recordatorio/);
  assert.deepEqual([luego.esperan_decision, luego.areas[1].estado, luego.areas[1].esperan_decision], [["Recordatorio por aprobar: F-001, Carlos Demo"], "Te espera", 1]);
  await s.enviar("/idioma", { idioma: "en", ruta: "/" });
  assert.match((await s.herramienta("ver_oficina"))[0].para_hoy.join("\n"), /Pay Renta, \$1,500\.00: it's due in less than 3 days\./);
});

test("with nothing pending, the day says so", async () => {
  await empezar();
  assert.match((await s.ver()).texto, /Hoy no tienes nada urgente/);
  assert.equal((await s.pedir({ rapida: "hoy" })).tarea.respuesta, "Hoy no tienes nada urgente.");
});

test("the screen that opens holds every area's numbers, and money moves only when there is money", async () => {
  await empezar();
  assert.doesNotMatch((await s.ver()).texto, /data-sentido=/);
  await s.enviar("/facturas/nueva", factura());
  await s.enviar("/factura/aprobar", { factura: 1, version: 1 });
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: NEGOCIO.zona }).format(new Date());
  await s.enviar("/cuenta/agregar", { nombre: "Renta", importe: "1500", vence: hoy, repite: "no", clave: "c1" });
  const { texto } = await s.ver();
  assert.match(texto, /data-sentido="sale"[^>]*aria-label="−\$1,500\.00 sale en 30 días"/);
  const abierta = texto.split('id="pizarra"')[1].split("</dialog>")[0];
  for (const area of ["facturas", "cobros", "pagos", "cuentas", "flujo"]) {
    const numeros = (html) => [...html.matchAll(/<dd class="num[^"]*">([^<]+)<\/dd>/g)].map((x) => x[1]);
    const tarjeta = numeros(abierta.split(`href="/?area=${area}"`)[1].split("</li>")[0]);
    const ficha = numeros((await s.ver(`/?area=${area}`)).texto.split('id="lado"')[1].split("<dialog")[0]);
    assert.ok(tarjeta.length > 1);
    assert.deepEqual(tarjeta, ficha, area);
  }
  await s.enviar("/idioma", { idioma: "en", ruta: "/" });
  assert.match((await s.ver()).texto, /Your office's money|Your office&#39;s money/);
});
