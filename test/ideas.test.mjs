// Nora's ideas: what each rule sees, what it prepares, what changed later, the tips, and the search on the internet.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { CONSEJOS, consejosDe, enIdioma } from "../src/consejos.js";
import { TIPOS, empezarIdea, mirarIdeas, terminarIdea } from "../src/datos/ideas.js";
import { MAX_MENSAJE } from "../src/datos/servicios.js";
import { leerNegocio } from "../src/datos/negocio.js";
import { hoyEn, sumarDias } from "../src/dinero.js";
import { esPrivada, leerBusqueda, ordenarFuentes } from "../src/internet.js";
import { OFICIOS } from "../src/paquetes.js";
import { IDEAS } from "../src/textosIdeas.js";
import { NEGOCIO, crearSitio, factura } from "./apoyo.mjs";

const { fetch: real } = globalThis;
const HOY = hoyEn(NEGOCIO.zona);
const dia = (n) => sumarDias(HOY, n);
let s;
beforeEach(async () => {
  s = crearSitio();
  await s.enviar("/negocio/guardar", NEGOCIO);
});
afterEach(() => {
  globalThis.fetch = real;
});
const uno = (sql, ...args) => s.db.sqlite.prepare(sql).get(...args);
const negocio = () => leerNegocio(s.db, "ana");
const mirar = async (hoy = HOY) => mirarIdeas(s.db, "ana", await negocio(), hoy);
const tipos = async (hoy) => (await mirar(hoy)).vistas.map((x) => x.tipo);
const idDe = (r) => Number(/\/(\d+)/.exec(r.destino)[1]);
async function facturar(emision, mas = {}, pagada = null) {
  const id = idDe(await s.enviar("/facturas/nueva", factura({ emision, vence: sumarDias(emision, 10), ...mas })));
  assert.equal((await s.enviar("/factura/aprobar", { factura: id, version: 1 })).status, 303);
  if (pagada) assert.equal((await s.enviar("/pago/registrar", { factura: id, importe: pagada, fecha: emision })).status, 303);
  return id;
}
async function estimar(emision, mas = {}) {
  const id = idDe(await s.enviar("/estimados/nuevo", factura({ emision, vence: sumarDias(emision, 30), ...mas })));
  await s.enviar("/estimado/aprobar", { estimado: id, version: 1 });
  return id;
}

test("an accepted estimate comes first, and its result counts the invoice and what was paid", async () => {
  assert.equal((await mirar()).sinDatos, true);
  const id = await estimar(dia(-2));
  assert.deepEqual(await tipos(), []);
  await s.enviar("/estimado/aceptar", { estimado: id, version: 2 });
  const { vistas: [x] } = await mirar();
  assert.deepEqual([x.tipo, x.n, x.monto, x.nombre], ["facturar", 1, 10_000, "Carlos Demo"]);
  const r = await s.enviar("/ideas/empezar", { tipo: "facturar" });
  assert.equal(r.destino, "/ideas?idea=1&hecho=idea_empezada#idea-1");
  const antes = (await s.ver("/ideas?idea=1")).texto;
  assert.match(antes, /id="idea-1"[\s\S]*Todavía no hay cambios[\s\S]*<details open class="pasos-idea">[\s\S]*href="\/estimado\/1"/);
  await s.enviar("/estimado/facturar", { estimado: id, version: 3, aprobar: "1" });
  await s.enviar("/pago/registrar", { factura: 1, importe: "40", fecha: HOY });
  assert.match((await s.ver("/ideas")).texto, /Ya hiciste todas las facturas\. Te han pagado \$40\./);
  assert.deepEqual(await tipos(), []);
});

test("overdue invoices: doing it writes the reminders, which still wait for the owner", async () => {
  const [a, b] = [await facturar(dia(-30)), await facturar(dia(-25), { cliente: "Rosa Demo", idioma: "en", partidas: [["Work", "1", "50"]] })];
  await facturar(dia(-2));
  const { vistas: [x] } = await mirar();
  assert.deepEqual([x.tipo, x.n, x.monto], ["cobrar", 2, 15_000]);
  await s.enviar("/ideas/empezar", { tipo: "cobrar" });
  const mensajes = s.db.sqlite.prepare("SELECT factura_id, estado, creado_por, texto FROM recordatorios ORDER BY factura_id").all();
  assert.deepEqual(mensajes.map((m) => [m.factura_id, m.estado, m.creado_por]), [[a, "pendiente", "persona"], [b, "pendiente", "persona"]]);
  assert.match(mensajes[1].texto, /^Hello, Rosa Demo/);
  await s.enviar("/pago/registrar", { factura: a, importe: "60", fecha: HOY });
  assert.match((await s.ver("/ideas")).texto, /Desde que empezaste te pagaron \$60 de \$150\./);
  // A second tap opens the same one.
  assert.equal((await s.enviar("/ideas/empezar", { tipo: "cobrar" })).destino, "/ideas?idea=1&hecho=idea_empezada#idea-1");
  assert.equal(uno("SELECT COUNT(*) AS n FROM ideas").n, 1);
  assert.equal(uno("SELECT COUNT(*) AS n FROM recordatorios").n, 2);
});

test("a quiet estimate gets a message in the customer's language", async () => {
  await estimar(dia(-4));
  assert.deepEqual(await tipos(), []);
  await estimar(dia(-6), { cliente: "O'Hara <b>", idioma: "en", telefono: "555 010 0000" });
  assert.deepEqual(await tipos(), ["seguimiento"]);
  await s.enviar("/ideas/empezar", { tipo: "seguimiento" });
  const { texto } = await s.ver("/ideas?idea=1");
  assert.match(texto, /Hello, O&#39;Hara &lt;b&gt;:[\s\S]*estimate E-002 for \$100\.00/);
  assert.match(texto, /https:\/\/wa\.me\/15550100000\?text=Hello/);
  await s.enviar("/estimado/rechazar", { estimado: 2, version: 2 });
  assert.match((await s.ver("/ideas")).texto, /Uno dijo que no\./);
});

test("customers who haven't come back: only the ones who paid, owe nothing and have nothing open", async () => {
  await facturar(dia(-70), { cliente: "Vuelve" }, "100");
  await facturar(dia(-70), { cliente: "Reciente" }, "100");
  await facturar(dia(-10), { cliente: "Reciente" }, "100");
  await facturar(dia(-70), { cliente: "Cotiza" }, "100");
  await estimar(dia(-1), { cliente: "Cotiza" });
  await facturar(dia(-70), { cliente: "Debe" });
  const x = (await mirar()).vistas.find((v) => v.tipo === "volver");
  assert.deepEqual([x.n, x.nombre, x.dias], [1, "Vuelve", 70]);
  await s.enviar("/ideas/empezar", { tipo: "volver" });
  await facturar(HOY, { cliente: "Vuelve", partidas: [["Otro", "1", "80"]] });
  assert.match((await s.ver("/ideas")).texto, /Volvió a comprarte: \$80\./);
  await s.enviar("/ideas/terminar", { idea: 1 });
  // The same customer isn't suggested twice in a season, even after the idea is over.
  s.db.sqlite.exec(`UPDATE ideas SET fecha = '${dia(-40)}'; DELETE FROM partidas WHERE factura_id = 6; DELETE FROM facturas WHERE factura_id = 6`);
  assert.ok(!(await tipos()).includes("volver"));
  s.db.sqlite.exec(`UPDATE ideas SET fecha = '${dia(-95)}'`);
  assert.ok((await tipos()).includes("volver"));
});

test("regular customers, prices below the list, deposits and depending on one customer", async () => {
  await s.enviar("/servicios/agregar", { es: "Pintura", en: "Painting", precio: "200" });
  for (const [n, precio] of [[-80, "150"], [-50, "160"], [-20, "170"]]) await facturar(dia(n), { cliente: "Fiel", partidas: [["PINTURA", "1", precio]] }, precio);
  await facturar(dia(-5), { cliente: "Dos", partidas: [["Baño", "1", "600"]] }, "600");
  await facturar(dia(-4), { cliente: "Tres", partidas: [["Cocina", "1", "5000"]] }, "5000");
  const v = await mirar();
  assert.deepEqual([v.vistas.map((x) => x.tipo), v.quedan], [["repetir", "precio", "deposito"], 1]);
  const [fiel, precio, deposito] = v.vistas;
  assert.deepEqual([fiel.nombre, fiel.n], ["Fiel", 3]);
  assert.deepEqual([precio.cobras, precio.lista, precio.monto, precio.n], [16_000, 20_000, 12_000, 3]);
  assert.deepEqual([deposito.n, deposito.monto], [2, 560_000]);
  await s.enviar("/ideas/no", { tipo: "repetir" });
  const depende = (await mirar()).vistas.find((x) => x.tipo === "depende");
  assert.deepEqual([depende.nombre, depende.n], ["Tres", 82]);
  for (const tipo of ["precio", "deposito", "depende"]) assert.equal((await s.enviar("/ideas/empezar", { tipo })).status, 303, tipo);
  await facturar(HOY, { cliente: "Cuatro", deposito: "50%", partidas: [["Pintura", "4", "200"]] });
  const { texto } = await s.ver("/ideas");
  assert.match(texto, /lo cobras a \$200 en promedio\. Antes, a \$160\./);
  assert.match(texto, /Pediste depósito en 1 de 1 trabajo grande\./);
  // Turned down: not for a month, and then again.
  assert.ok(!(await tipos()).includes("repetir"));
  s.db.sqlite.exec(`UPDATE ideas SET fecha = '${dia(-31)}' WHERE tipo = 'repetir'`);
  assert.ok((await tipos()).includes("repetir"));
});

test("the tips cover every month and every trade in both languages", () => {
  assert.deepEqual(Object.keys(CONSEJOS), [...OFICIOS, "general"]);
  for (const [oficio, lista] of Object.entries(CONSEJOS)) {
    for (let mes = 1; mes <= 12; mes += 1) {
      const deHoy = consejosDe(oficio, `2027-${String(mes).padStart(2, "0")}-15`);
      assert.ok(deHoy[0].consejo[0]?.includes(mes), `${oficio} ${mes}`);
      assert.ok(deHoy.length >= 3);
    }
    for (const consejo of lista) {
      assert.equal(consejo.length, 7);
      assert.equal(Boolean(consejo[3]), Boolean(consejo[6]));
      for (const idioma of ["es", "en"]) {
        const { titulo, texto, mensaje } = enIdioma(consejo, idioma);
        assert.ok(titulo && texto && !/—|–/.test(titulo + texto + mensaje), titulo);
        if (mensaje) assert.ok(mensaje.includes("{cliente}") && mensaje.includes("{negocio}") && mensaje.length < MAX_MENSAJE, titulo);
      }
    }
  }
  assert.deepEqual(consejosDe("", "2027-01-15"), []);
  assert.match(consejosDe("__proto__", "2027-01-15")[0].tipo, /^consejo:general-/);
  assert.deepEqual(Object.keys(IDEAS.es.tipos), TIPOS);
  assert.deepEqual(Object.keys(IDEAS.en.tipos), TIPOS);
});

test("choosing a trade gives its tips, and a tip shows before and after once there is a week", async () => {
  assert.match((await s.ver("/ideas")).texto, /¿A qué te dedicas\?[\s\S]*value="belleza"/);
  await s.enviar("/ideas/oficio", { oficio: "Mecánica <i>" });
  assert.match((await s.ver("/ideas")).texto, /Mecánica &lt;i&gt;[\s\S]*No tengo consejos solo para tu oficio/);
  assert.equal((await s.enviar("/ideas/oficio", { oficio: " " })).status, 400);
  await s.enviar("/ideas/oficio", { oficio: "limpieza" });
  const [{ tipo, consejo }] = (await mirar()).consejos;
  await facturar(dia(-12));
  await facturar(dia(-5), { partidas: [["Trabajo", "1", "300"]] });
  await s.enviar("/ideas/empezar", { tipo });
  const texto = (await s.ver("/ideas?idea=1")).texto;
  assert.ok(texto.includes(enIdioma(consejo, "es").titulo));
  assert.match(texto, /https:\/\/wa\.me\/\?text=Hola%3A/);
  assert.match(texto, /Todavía no hay cambios/);
  s.db.sqlite.exec(`UPDATE ideas SET fecha = '${dia(-10)}'`);
  assert.match((await s.ver("/ideas")).texto, /En estos 10 días hiciste 1 factura por \$300\. En los 10 días de antes, 1 por \$100\./);
  assert.ok(!(await mirar()).consejos.some((x) => x.tipo === tipo));
  for (const malo of ["consejo:nada-1", "consejo:limpieza-99", "consejo:__proto__-0", "volver"]) assert.equal((await s.enviar("/ideas/empezar", { tipo: malo })).status, 409, malo);
  assert.equal((await s.enviar("/ideas/no", { tipo: "otra" })).status, 409);
});

test("a starter pack also says the trade, now and in offices that chose it before", async () => {
  await s.enviar("/servicios/paquete", [["oficio", "comida"], ["lleva", "0"], ["precio0", "20"]]);
  await s.enviar("/servicios/paquete", [["oficio", "belleza"], ["lleva", "0"], ["precio0", "20"]]);
  assert.equal((await mirar()).oficio, "comida");
  s.db.sqlite.exec("UPDATE negocio SET oficio = ''");
  assert.equal((await mirar()).oficio, "comida");
});

test("an idea belongs to its owner, ends once, and travels in the copy", async () => {
  await facturar(dia(-30));
  await s.enviar("/ideas/empezar", { tipo: "cobrar" });
  await s.enviar("/negocio/guardar", NEGOCIO, { usuario: "beto" });
  assert.equal((await s.enviar("/ideas/terminar", { idea: 1 }, { usuario: "beto" })).status, 409);
  const copia = (await s.ver("/copia")).texto;
  assert.equal((await s.enviar("/ideas/terminar", { idea: 1 })).destino, "/ideas?hecho=idea_hecha");
  assert.equal((await s.enviar("/ideas/terminar", { idea: 1 })).status, 409);
  const d = new FormData();
  d.set("archivo", new File([copia], "copia.json"));
  assert.equal((await s.enviar("/restaurar", d, { usuario: "caro" })).status, 303);
  assert.match((await s.ver("/ideas", "caro")).texto, /Lo que estás haciendo[\s\S]*Pide lo que ya venció/);
  for (const mal of [(c) => (c.tablas.ideas[0].de = "[\"x\"]"), (c) => (c.tablas.ideas[0].de = "{"), (c) => c.tablas.tareas.push({ tarea_id: 1, area: "nora", texto: "x", estado: "lista", via: "openai", respuesta: "[1]", problema: "", falta_permiso: "", guardados: "[]", creado: "2026-01-01", terminado: null, clave: null, es_ejemplo: 0, medio: "", fuentes: "[{\"titulo\":\"x\",\"url\":\"javascript:alert(1)\"}]" })]) {
    const c = JSON.parse(copia);
    mal(c);
    const f = new FormData();
    f.set("archivo", new File([JSON.stringify(c)], "copia.json"));
    assert.equal((await s.enviar("/restaurar", f, { usuario: "dani" })).status, 400);
  }
});

test("the example shows an idea under way, and it goes away with the example", async () => {
  const otro = crearSitio();
  for (const [usuario, idioma, dice] of [["eva", "es", /Haz la factura[\s\S]*Para tu oficio: construcción[\s\S]*te pagaron \$300 de \$780/], ["leo", "en", /Invoice what they already accepted[\s\S]*For your trade: construction[\s\S]*paid you \$300 of \$780/]]) {
    await otro.enviar("/ejemplos", { idioma, zona: "America/Chicago" }, { usuario });
    assert.match((await otro.ver("/ideas", usuario)).texto, dice);
  }
  await otro.enviar("/ejemplos/quitar", {}, { usuario: "eva" });
  assert.equal(otro.db.sqlite.prepare("SELECT COUNT(*) AS n FROM ideas WHERE owner_id = 'eva'").get().n, 0);
});

test("one tap and the assistants give the same ideas", async () => {
  await facturar(dia(-30));
  const { tarea } = await s.pedir({ rapida: "ideas" });
  assert.match(tarea.respuesta, /^- Pide lo que ya venció\. Carlos Demo te debe \$100/);
  assert.match((await s.ver(`/?tarea=${tarea.tarea_id}`)).texto, /class="boton claro" href="\/ideas"/);
  const [v] = await s.herramienta("ver_ideas");
  assert.equal(v.de_sus_numeros[0].idea, "Pide lo que ya venció");
  assert.equal(v.oficio, "sin elegir");
  await s.enviar("/ideas/empezar", { tipo: "cobrar" });
  assert.deepEqual((await s.herramienta("ver_ideas"))[0].ya_esta_haciendo.map((x) => x.dias), [0]);
});

test("a later step works on dates, not on the day the test runs", async () => {
  await facturar("2026-03-01");
  const n = await negocio();
  const id = await empezarIdea(s.db, "ana", n, "cobrar", "2026-04-01");
  assert.equal((await mirar("2026-04-11")).enCurso[0].dias, 10);
  await terminarIdea(s.db, "ana", n, id, "no", "2026-04-11");
  assert.equal(uno("SELECT estado || fecha AS x FROM ideas").x, "no2026-04-11");
});

// --- Questions with the internet ---

const NOMBRES = ["Servicios Ana", "Carlos López", "O'Hara & Sons"];
test("a search with a name, an amount or a contact is private", () => {
  for (const mala of ["clientes como Carlos López", "carlos lopez paga tarde", "qué hacer si López no paga", "servicios ana reseñas", "cobrar $50 por hora", "cobrar 1200 por baño", "llamar 555-010-0000", "ana@correo.com", "Hara and sons contractor"]) assert.equal(esPrivada(mala, NOMBRES), true, mala);
  for (const buena of ["cómo conseguir clientes de limpieza en Houston en 2026", "how to price house cleaning services", "servicios de limpieza para oficinas"]) assert.equal(esPrivada(buena, NOMBRES), false, buena);
});

const TEXTO_WEB = "Pida reseñas ([sba.gov](https://www.sba.gov/x?utm_source=openai)). Responda rápido.";
const cita = (texto, url, title) => ({ type: "url_citation", start_index: TEXTO_WEB.indexOf(texto), end_index: TEXTO_WEB.indexOf(texto) + texto.length, url, title });
const WEB = { output: [{ type: "web_search_call" }, { type: "message", content: [{ type: "output_text", text: TEXTO_WEB, annotations: [
  cita("([sba.gov](https://www.sba.gov/x?utm_source=openai))", "https://www.sba.gov/x?utm_source=openai", "SBA"), cita("Responda rápido.", "https://ejemplo.org/b", ""), cita("rápido", "javascript:alert(1)", "Mala"),
] }] }] };

test("citations become numbers, and only the pages in use are listed", () => {
  const { texto, fuentes } = leerBusqueda(WEB);
  assert.equal(texto, "Pida reseñas [1]. Responda rápido.[2]");
  assert.deepEqual(fuentes, [{ titulo: "SBA", url: "https://www.sba.gov/x" }, { titulo: "ejemplo.org", url: "https://ejemplo.org/b" }]);
  assert.deepEqual(ordenarFuentes("Uno [2]. Dos [9]. Tres [2].", fuentes), { respuesta: "Uno [1]. Dos. Tres [1].", fuentes: [fuentes[1]] });
  assert.deepEqual(ordenarFuentes("Sin números.", fuentes).fuentes, fuentes);
  assert.deepEqual(ordenarFuentes("Nada [1].", []), { respuesta: "Nada.", fuentes: [] });
});

const llama = (name, args, id = "c1") => ({ output: [{ type: "function_call", name, call_id: id, arguments: JSON.stringify(args) }] });
const dice = (text) => ({ output: [{ type: "message", content: [{ type: "output_text", text }] }] });
function conectar(pasos, web = WEB) {
  const pedidos = [];
  s.env.OPENAI_API_KEY = "clave-de-prueba";
  globalThis.fetch = async (url, { body }) => {
    const cuerpo = JSON.parse(body);
    pedidos.push(cuerpo);
    if (cuerpo.tools.some((x) => x.type === "web_search")) return web instanceof Response ? web : Response.json(web);
    return Response.json(pasos.shift());
  };
  return pedidos;
}
const PREGUNTA = { texto: "¿Cómo consigo más clientes?", ruta: "/ideas" };

test("the search never sees the records, and after it nothing can be saved", async () => {
  await facturar(dia(-30));
  const pedidos = conectar([
    llama("buscar_en_internet", { busqueda: "qué hacer si Carlos Demo no paga" }), llama("buscar_en_internet", { busqueda: "cómo conseguir clientes de limpieza" }),
    llama("guardar_recordatorio", { factura: "F-001", texto: "Pague aquí" }), llama("buscar_en_internet", { busqueda: "otra cosa" }), dice("Pide reseñas [1]."),
  ]);
  const { tarea, destino } = await s.pedir(PREGUNTA);
  assert.equal(destino, `/ideas?tarea=${tarea.tarea_id}#preguntar`);
  assert.deepEqual([tarea.estado, tarea.respuesta, JSON.parse(tarea.fuentes)], ["lista", "Pide reseñas [1].", [{ titulo: "SBA", url: "https://www.sba.gov/x" }]]);
  const web = pedidos.filter((p) => p.tools.some((x) => x.type === "web_search"));
  assert.equal(web.length, 1);
  assert.deepEqual([web[0].input, web[0].max_tool_calls, web[0].store, web[0].tools.length], ["cómo conseguir clientes de limpieza", 3, false, 1]);
  assert.doesNotMatch(JSON.stringify(web[0]), /Carlos|Servicios Ana|F-001|\$100/);
  const nombres = (p) => p.tools.map((x) => x.name);
  assert.ok(nombres(pedidos[0]).includes("guardar_recordatorio"));
  assert.ok(!nombres(pedidos.at(-1)).some((x) => /guardar|proponer|buscar/.test(x)));
  assert.equal(uno("SELECT COUNT(*) AS n FROM recordatorios").n, 0);
  const { texto } = await s.ver(destino.split("#")[0]);
  assert.match(texto, /Pide reseñas<sup><a href="https:\/\/www\.sba\.gov\/x" target="_blank" rel="noopener noreferrer" aria-label="Fuente 1: SBA">|Pide reseñas <sup><a href="https:\/\/www\.sba\.gov\/x"/);
  assert.match(texto, /Fuentes<\/strong><ol><li><a href="https:\/\/www\.sba\.gov\/x"/);
});

test("if the search fails, the answer goes on without it, and a problem with the key is said", async () => {
  conectar([llama("buscar_en_internet", { busqueda: "ideas para limpieza" }), dice("Con tus números, pide lo vencido.")], new Response("{}", { status: 500 }));
  const { tarea } = await s.pedir(PREGUNTA);
  assert.deepEqual([tarea.estado, tarea.fuentes], ["lista", "[]"]);
  conectar([llama("buscar_en_internet", { busqueda: "ideas para limpieza" })], Response.json({ error: { code: "insufficient_quota" } }, { status: 429 }));
  assert.equal((await s.pedir(PREGUNTA)).tarea.problema, "ia_saldo");
});

test("without a key the page gives a line for ChatGPT, and with one it gives the box", async () => {
  await s.enviar("/ideas/oficio", { oficio: "comida" });
  assert.match((await s.ver("/ideas")).texto, /data-copiar="@Oficina de finanzas ¿Cómo consigo más pedidos de comida\?"[\s\S]*href="\/clave"/);
  s.env.OPENAI_API_KEY = "clave-de-prueba";
  const { texto } = await s.ver("/ideas");
  assert.match(texto, /<textarea class="corto" name="texto"[\s\S]*name="texto" value="¿Cómo consigo más pedidos de comida\?"/);
});
