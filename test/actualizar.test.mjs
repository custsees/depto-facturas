import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, afterEach, beforeEach, test } from "node:test";

import { aplicar, planear, sacarAnterior, versionDe } from "../scripts/actualizar.mjs";
import { NOVEDADES, comparar, leerPublicadas } from "../src/datos/actualizaciones.js";
import { estiloPropio, instruccionesPropias, mezclar, personalizarTextos } from "../src/personalizar.js";
import { TEXTOS } from "../src/textos.js";
import { VERSION } from "../src/version.js";
import { NEGOCIO, TABLAS_SQL, crearDb, crearSitio, crearTablas } from "./apoyo.mjs";

const leerJson = (ruta) => JSON.parse(readFileSync(ruta, "utf8"));
const { fetch: real } = globalThis;
let s;
beforeEach(() => {
  s = crearSitio();
});
afterEach(() => {
  globalThis.fetch = real;
});

// --- What each release must keep ---

test("the version is the same everywhere, and its news is in both languages", () => {
  const novedades = leerJson("novedades.json");
  assert.deepEqual([leerJson("package.json").version, novedades[0].version], [VERSION, VERSION]);
  assert.deepEqual(leerPublicadas(novedades), novedades);
  for (const x of novedades) for (const idioma of ["es", "en"]) assert.ok(x[idioma].titulo && x[idioma].cambios.length && x[idioma].funciones.length, x.version);
  // Offices already installed refuse a longer file.
  assert.ok(readFileSync("novedades.json").length < 150_000);
});

test("the tables only grow: nothing is deleted, renamed or rewritten", () => {
  for (const archivo of TABLAS_SQL) assert.doesNotMatch(readFileSync(`drizzle/${archivo}.sql`, "utf8"), /^\s*(DROP|DELETE|UPDATE|REPLACE|TRUNCATE)\b|\b(DROP|RENAME)\b/im, archivo);
});

// The same rows with only the columns they had, because a new version can add some.
const comoAntes = (filas, antes) => filas.map((fila, i) => Object.fromEntries(Object.keys(antes[i] ?? fila).map((c) => [c, fila[c]])));

// Which tables each published version had. A new release adds its line and its copy in test/versiones/.
const PUBLICADAS = {
  "0.1.0": ["0000_inicio"], "0.2.0": ["0000_inicio", "0001_tareas"], "0.3.0": ["0000_inicio", "0001_tareas", "0002_actualizaciones", "0003_preferencias"],
  "0.7.0": ["0000_inicio", "0001_tareas", "0002_actualizaciones", "0003_preferencias", "0004_avisos_chat"],
  "0.8.0": ["0000_inicio", "0001_tareas", "0002_actualizaciones", "0003_preferencias", "0004_avisos_chat", "0005_estimados"],
  "0.9.0": ["0000_inicio", "0001_tareas", "0002_actualizaciones", "0003_preferencias", "0004_avisos_chat", "0005_estimados", "0006_versiones_y_manana"],
  "0.10.0": ["0000_inicio", "0001_tareas", "0002_actualizaciones", "0003_preferencias", "0004_avisos_chat", "0005_estimados", "0006_versiones_y_manana", "0007_impuestos_y_servicios"],
};
for (const [version, tablas] of Object.entries(PUBLICADAS)) {
  test(`an office on ${version} updates with every record in place`, async () => {
    const copia = leerJson(`test/versiones/${version}.json`);
    const db = crearDb(tablas);
    // An office that already uses the notices and the page color keeps working too.
    if (tablas.includes("0003_preferencias")) {
      db.sqlite.exec("INSERT INTO actualizaciones (owner_id, revisado) VALUES ('ana', '2026-12-23T00:00:00.000Z'); INSERT INTO preferencias (owner_id, tema) VALUES ('ana', 'oscuro')");
    }
    for (const [tabla, filas] of Object.entries(copia.tablas)) {
      for (const fila of filas) {
        const columnas = Object.keys(fila);
        db.sqlite.prepare(`INSERT INTO ${tabla} (owner_id, ${columnas.join(", ")}) VALUES ('ana', ${columnas.map(() => "?").join(", ")})`).run(...Object.values(fila));
      }
    }
    const foto = () => Object.keys(copia.tablas).map((tabla) => db.sqlite.prepare(`SELECT * FROM ${tabla}`).all());
    const antes = foto();
    crearTablas(db.sqlite, TABLAS_SQL.filter((x) => !tablas.includes(x)));
    assert.deepEqual(foto().map((filas, i) => comoAntes(filas, antes[i])), antes.map((filas) => filas.map((fila) => ({ ...fila }))));

    s = crearSitio(db);
    for (const ruta of ["/", "/tareas", "/facturas?ver=todas", "/factura/1", "/factura/1/imprimir", "/factura/2/editar", "/flujo", "/negocio", "/actualizar"]) {
      assert.equal((await s.ver(ruta)).status, 200, ruta);
    }
    const { tablas: ahora } = JSON.parse((await s.ver("/copia")).texto);
    for (const [tabla, filas] of Object.entries(copia.tablas)) assert.deepEqual(comoAntes(ahora[tabla], filas), filas, tabla);

    // The copy the owner downloaded before updating also opens in the new version.
    const d = new FormData();
    d.set("archivo", new File([JSON.stringify(copia)], "copia.json"));
    assert.equal((await s.enviar("/restaurar", d, { usuario: "beto" })).status, 303);
    assert.match((await s.ver("/", "beto")).texto, /Te deben<\/span> \$274/);
  });
}

// --- The notice ---

const nueva = (version, mas = {}) => ({
  version, fecha: "2027-01-10", tipo: "novedad", datos: "igual", es: { titulo: `Trae ${version}`, cambios: ["Algo nuevo."] }, en: { titulo: `Brings ${version}`, cambios: ["Something new."] }, ...mas,
});
function publicar(cuerpo, status = 200) {
  const pedidos = [];
  globalThis.fetch = async (...args) => {
    pedidos.push(args);
    if (cuerpo instanceof Error) throw cuerpo;
    return new Response(typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), { status });
  };
  return pedidos;
}
// Opens the office and waits for what it does after answering.
async function visitar() {
  const tareas = [];
  const pagina = await s.ver("/", "ana", { waitUntil: (p) => tareas.push(p) });
  await Promise.all(tareas);
  return pagina;
}
const empezar = () => s.enviar("/negocio/guardar", NEGOCIO);
const decidir = (que, mas = {}) => s.enviar("/actualizar/decidir", { que, ...mas });

test("the office checks once a day, sends nothing about the business, and installs nothing", async () => {
  await empezar();
  const pedidos = publicar([nueva("9.1.0"), nueva("9.0.0"), nueva(VERSION)]);
  assert.doesNotMatch((await visitar()).texto, /Hay algo nuevo/);
  assert.match((await visitar()).texto, /Hay algo nuevo[\s\S]*Trae 9\.1\.0/);
  assert.equal(pedidos.length, 1);
  const [url, opciones] = pedidos[0];
  assert.equal(url, NOVEDADES);
  assert.deepEqual([opciones.method, opciones.body, Object.keys(opciones.headers)], [undefined, undefined, ["accept"]]);
  const { texto } = await s.ver("/actualizar");
  assert.match(texto, /Trae 9\.1\.0[\s\S]*Trae 9\.0\.0/);
  assert.match((await s.ver("/actualizar?ver=poner")).texto, /sigue ACTUALIZAR\.md[^<]*9\.1\.0/);
  assert.ok(texto.indexOf("Trae 9.0.0") < texto.indexOf("Tu oficina ya hace") && texto.indexOf("Tu oficina ya hace") < texto.indexOf(`Trae ${VERSION}`));
});

test("the owner can leave it for later, skip it, or turn the notices off", async () => {
  await empezar();
  const pedidos = publicar([nueva("9.1.0")]);
  await visitar();
  const avisa = async () => /Hay algo nuevo/.test((await visitar()).texto);
  assert.equal(await avisa(), true);
  assert.equal((await decidir("despues", { ruta: "/" })).destino, "/?hecho=version_decidida");
  assert.equal(await avisa(), false);
  s.db.sqlite.exec("UPDATE actualizaciones SET despues = '2026-01-01T00:00:00.000Z'");
  assert.equal(await avisa(), true);
  await decidir("saltar", { version: "9.1.0" });
  assert.equal(await avisa(), false);
  publicar([nueva("9.2.0"), nueva("9.1.0")]);
  await s.enviar("/actualizar/buscar");
  assert.equal(await avisa(), true);
  await decidir("callar");
  s.db.sqlite.exec("UPDATE actualizaciones SET revisado = ''");
  assert.equal(await avisa(), false);
  assert.equal(pedidos.length, 1);
  await decidir("avisar");
  assert.equal(await avisa(), true);
  assert.equal((await decidir("saltar", { version: "<b>" })).status, 404);
});

test("a wrong, slow or hostile answer never stops the office", async () => {
  await empezar();
  for (const [cuerpo, status] of [[new Error("sin red")], ["no es json"], [{}], ["x".repeat(300_000)], ["", 500]]) {
    publicar(cuerpo, status);
    assert.equal((await s.enviar("/actualizar/buscar")).status, 502);
    assert.equal((await s.ver("/")).status, 200);
  }
  publicar([nueva("9.1.0", { es: { titulo: "<script>x</script>", cambios: [null, { a: 1 }] } }), { version: "9.9.9.9" }, null]);
  await s.enviar("/actualizar/buscar");
  assert.match((await s.ver("/actualizar")).texto, /&lt;script&gt;x/);
  s.db.sqlite.exec("DROP TABLE actualizaciones");
  assert.equal((await visitar()).status, 200);
});

test("versions are compared as numbers", () => {
  assert.ok(comparar("0.10.0", "0.9.9") > 0 && comparar("1.0.0", "0.99.0") > 0 && comparar("0.3.0", "0.3.0") === 0);
});

// --- The owner's own choices ---

test("the owner's choices change only what exists, and can't break a page", () => {
  const { warn } = console;
  const avisos = [];
  console.warn = (x) => avisos.push(x);
  const textos = { es: structuredClone({ enviar: "Enviar", areas: TEXTOS.es.areas }), en: structuredClone({ enviar: "Send", areas: TEXTOS.en.areas }) };
  personalizarTextos(textos, { equipo: { cobros: "Carmen", otra: "X" }, textos: { es: { enviar: "Va", nada: "x", areas: "x" } } });
  assert.deepEqual([textos.es.areas.cobros.quien, textos.en.areas.cobros.quien, textos.es.enviar, textos.es.nada], ["Carmen", "Carmen", "Va", undefined]);
  mezclar({ a: 1 }, JSON.parse('{"__proto__":{"b":1}}'));
  console.warn = warn;
  assert.equal({}.b, undefined);
  assert.ok(avisos.length >= 4);
  assert.equal(estiloPropio({ colores: { marca: "#112233", cobros: "red;}" }, css: "a{}</style>" }), ":root{--marca:#112233}a{}style>");
  assert.deepEqual([estiloPropio({}), instruccionesPropias({})], ["", ""]);
  assert.match(instruccionesPropias({ instrucciones: "Trata de usted." }), /sin cambiar las reglas anteriores:\nTrata de usted\./);
});

// --- Combining versions ---

const carpetas = [];
after(() => carpetas.forEach((x) => rmSync(x, { recursive: true, force: true })));
function carpeta(archivos) {
  const raiz = mkdtempSync(join(tmpdir(), "version-"));
  carpetas.push(raiz);
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), typeof texto === "string" ? texto : JSON.stringify(texto));
  }
  return raiz;
}
const lineas = (...x) => `${x.join("\n")}\n`;
const diario = (...tags) => ({ version: "7", entries: tags.map(([tag, when], idx) => ({ idx, when, tag })) });

test("an update keeps the owner's changes, combines what fits, and asks about the rest", () => {
  const base = { "a.js": "1\n", "b.js": "1\n", "c.js": lineas(1, 2, 3, 4, 5, 6, 7, 8), "d.js": "1\n", "viejo.js": "x\n", "drizzle/0000_a.sql": "A" };
  const antes = carpeta({ ...base, "drizzle/meta/_journal.json": diario(["0000_a", 10]), ".openai/hosting.json": { d1: "DB" } });
  const nuevaVersion = carpeta({
    "a.js": "2\n", "b.js": "1\n", "c.js": lineas(1, 2, 3, 4, 5, 6, 7, "nuevo"), "d.js": "nuevo\n", "e.js": "nuevo\n", "drizzle/0000_a.sql": "A", "drizzle/0001_b.sql": "B",
    "drizzle/meta/_journal.json": diario(["0000_a", 10], ["0001_b", 20]), ".openai/hosting.json": { d1: "DB", capabilities: ["mcp"] },
    "src/personal/ajustes.js": "original\n", "src/personal/otro.js": "nuevo\n",
  });
  const mio = carpeta({
    ...base, "a.js": "1\r\n", "b.js": "mio\n", "c.js": lineas("mio", 2, 3, 4, 5, 6, 7, 8), "d.js": "mio\n", "extra.js": "mio\n", ".env": "SECRETO=1", "node_modules/x/i.js": "x",
    "drizzle/mi_0001_x.sql": "X", "drizzle/meta/_journal.json": diario(["0000_a", 10], ["mi_0001_x", 30]), ".openai/hosting.json": { project_id: "p1", d1: "DB" }, "src/personal/ajustes.js": "mio\n",
  });
  const leer = (ruta) => readFileSync(join(mio, ruta), "utf8");
  const datos = { mio, antes, nueva: nuevaVersion };

  const plan = planear(datos);
  assert.deepEqual(plan.choques, ["d.js"]);
  assert.deepEqual(plan.cambian, ["a.js"]);
  assert.deepEqual(plan.quitados, ["viejo.js"]);
  assert.deepEqual(plan.nuevos, ["drizzle/0001_b.sql", "e.js", "src/personal/otro.js"]);
  assert.throws(() => aplicar(plan, mio), /Falta decidir: d\.js/);
  assert.equal(leer("a.js"), "1\r\n");

  aplicar(planear({ ...datos, decisiones: { "d.js": "conservar" } }), mio);
  assert.deepEqual(["a.js", "b.js", "d.js", "e.js", "extra.js", ".env", "src/personal/ajustes.js"].map(leer), ["2\n", "mio\n", "mio\n", "nuevo\n", "mio\n", "SECRETO=1", "mio\n"]);
  assert.equal(leer("c.js"), lineas("mio", 2, 3, 4, 5, 6, 7, "nuevo"));
  assert.ok(!readdirSync(mio).includes("viejo.js"));
  assert.deepEqual(JSON.parse(leer(".openai/hosting.json")), { d1: "DB", capabilities: ["mcp"], project_id: "p1" });
  assert.deepEqual(JSON.parse(leer("drizzle/meta/_journal.json")).entries.map((x) => [x.idx, x.tag, x.when]), [[0, "0000_a", 10], [1, "mi_0001_x", 30], [2, "0001_b", 31]]);

  // Doing it again changes nothing.
  const otra = planear({ ...datos, decisiones: { "d.js": "conservar" } });
  assert.equal([...otra.escribir].filter(([ruta, texto]) => texto !== leer(ruta)).length, 0);
  assert.equal(planear({ ...datos, decisiones: { "d.js": "cambiar" } }).escribir.get("d.js"), "nuevo\n");
});

test("the ZIP brings the earlier versions, and its guides replace the old ones", () => {
  const nuevaVersion = carpeta({
    "a.js": "2\n", "INSTALAR.md": "nueva\n", "src/version.js": 'export const VERSION = "2.0.0";',
    "anteriores.json": { versiones: { "1.0.0": { "a.js": 0, "INSTALAR.md": 1, "src/version.js": 2 } }, textos: ["1\n", "de GitHub\n", 'export const VERSION = "1.0.0";'] },
  });
  // It was installed from a ZIP whose guide was not the published one.
  const mio = carpeta({ "a.js": "1\n", "INSTALAR.md": "del ZIP\n", "src/version.js": 'export const VERSION = "1.0.0";' });
  const antes = sacarAnterior(nuevaVersion, versionDe(mio));
  carpetas.push(antes);
  const plan = planear({ mio, antes, nueva: nuevaVersion });
  assert.deepEqual([plan.choques, plan.nuevos, plan.cambian], [[], [], ["INSTALAR.md", "a.js", "src/version.js"]]);
  assert.equal(versionDe(carpeta({ "package.json": { version: "0.1.0" } })), "0.1.0");
  assert.throws(() => sacarAnterior(nuevaVersion, "3.0.0"), /no trae la versión 3\.0\.0/);
  assert.throws(() => sacarAnterior(mio, "1.0.0"), /Falta anteriores\.json/);
});

test("a version that rewrites a published table is refused", () => {
  const [antes, nuevaVersion] = [carpeta({ "drizzle/0000_a.sql": "A" }), carpeta({ "drizzle/0000_a.sql": "B" })];
  assert.throws(() => planear({ mio: antes, antes, nueva: nuevaVersion }), /cambia una tabla ya publicada/);
});
