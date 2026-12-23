// The versions page: what the office has, what it is missing, and what the owner decided about each one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";

import { TEXTOS } from "../src/textos.js";
import { VERSION } from "../src/version.js";
import { NEGOCIO, crearSitio } from "./apoyo.mjs";

const REALES = JSON.parse(readFileSync("novedades.json", "utf8"));
const contar = (lista, idioma) => lista.reduce((n, x) => n + x[idioma].funciones.length, 0);
const nueva = (version, ...nombres) => {
  const textos = { titulo: `Trae ${version}`, cambios: ["Algo."], funciones: nombres.map((n) => ({ nombre: n, mejora: `${n} mejora`, uso: `${n} se usa`, ruta: "/flujo" })) };
  return { version, fecha: "2027-01-10", tipo: "novedad", datos: "igual", es: textos, en: textos };
};
const { fetch: real } = globalThis;
let s, publicadas, pedidos;
beforeEach(async () => {
  s = crearSitio();
  pedidos = 0;
  publicadas = [nueva("9.1.0", "Uno", "Dos"), nueva("9.0.0", "Tres"), ...REALES];
  globalThis.fetch = async () => {
    pedidos += 1;
    return publicadas ? Response.json(publicadas) : new Response("", { status: 500 });
  };
  await s.enviar("/negocio/guardar", NEGOCIO);
});
afterEach(() => {
  globalThis.fetch = real;
});
const pagina = async (ver = "") => (await s.ver(`/actualizar${ver && `?ver=${ver}`}`)).texto;
const filas = () => s.db.sqlite.prepare("SELECT version, instalada != '' AS i, saltada != '' AS s FROM versiones ORDER BY version").all().map((x) => [x.version, x.i, x.s]);

test("the page says what is missing, how it helps, what is installed and how to use it", async () => {
  // It reads the list by itself the first time, so an office that just updated doesn't see an empty page.
  const texto = await pagina();
  assert.equal(pedidos, 1);
  assert.match(texto, /Te faltan 3 funciones[\s\S]*Buscar ahora/);
  assert.match(texto, new RegExp(`Tienes la versión ${VERSION.replaceAll(".", "\\.")}\\. Incluye ${contar(REALES, "es")} funciones`));
  assert.match(texto, /Uno mejora[\s\S]*Cómo se usará: Uno se usa[\s\S]*Con la 9\.1\.0 recibes todo[\s\S]*Lo que ya tienes/);
  const [faltan, tengo] = [await pagina("faltan"), await pagina("tengo")];
  assert.ok(faltan.includes("Trae 9.0.0") && !faltan.includes("Lo que ya tienes") && !tengo.includes("Trae 9.0.0"));
  for (const x of REALES) for (const f of x.es.funciones) assert.ok(tengo.includes(f.nombre) && (!f.ruta || tengo.includes(`href="${f.ruta}"`)), f.nombre);
  // Nothing missing has a button, because its page doesn't exist here yet.
  assert.doesNotMatch(faltan, /aria-label="Abrir/);
  assert.equal(pedidos, 1);
  publicadas = REALES;
  await s.enviar("/actualizar/buscar");
  assert.match(await pagina(), /Tienes la versión más nueva que conocemos[\s\S]*Nada\. Tienes todo/);
});

test("every feature opens a page that exists, in both languages", async () => {
  for (const idioma of ["es", "en"]) {
    await s.enviar("/idioma", { idioma, ruta: "/" });
    for (const ruta of new Set(REALES.flatMap((x) => x[idioma].funciones.map((f) => f.ruta)).filter(Boolean))) {
      const { status, texto } = await s.ver(ruta.split("#")[0]);
      assert.equal(status, 200, ruta);
      if (ruta.includes("#")) assert.ok(texto.includes(`id="${ruta.split("#")[1]}"`), ruta);
    }
  }
  for (const [i, x] of REALES.entries()) assert.deepEqual(x.es.funciones.map((f) => f.ruta), REALES[i].en.funciones.map((f) => f.ruta));
});

test("it remembers when each version arrived and which ones were skipped", async () => {
  await s.ver("/");
  assert.deepEqual(filas(), [[VERSION, 1, 0]]);
  const [{ instalada }] = s.db.sqlite.prepare("SELECT instalada FROM versiones").all();
  await pagina();
  assert.equal(s.db.sqlite.prepare("SELECT instalada FROM versiones").get().instalada, instalada);
  assert.match(await pagina("tengo"), /la tienes desde el [\s\S]*incluida en tu versión/);
  await s.enviar("/actualizar/decidir", { que: "saltar", version: "9.0.0" });
  assert.deepEqual(filas(), [[VERSION, 1, 0], ["9.0.0", 0, 1]]);
  assert.match(await pagina("faltan"), /Trae 9\.1\.0[^<]*<\/h3><span class="ficha-tipo nueva">Nueva[\s\S]*Trae 9\.0\.0[^<]*<\/h3><span class="ficha-tipo saltada">La saltaste/);
  await s.enviar("/actualizar/decidir", { que: "saltar", version: "9.1.0" });
  assert.match(await pagina(), /Saltaste esta versión/);
  await s.enviar("/actualizar/decidir", { que: "avisar" });
  assert.deepEqual(filas().filter((x) => x[2]), []);
  await s.enviar("/actualizar/decidir", { que: "despues" });
  assert.match(await pagina("faltan"), /Para después/);
  // One that was skipped and arrived later, inside another.
  s.db.sqlite.exec("INSERT INTO versiones (owner_id, version, saltada) VALUES ('ana', '0.5.0', '2026-12-24T10:00:00.000Z')");
  assert.match(await pagina("tengo"), /0\.5\.0[^<]*la saltaste el 24 de diciembre de 2026 y llegó con otra/);
});

test("without internet the page opens, and does not insist", async () => {
  publicadas = null;
  for (let i = 0; i < 2; i += 1) assert.match(await pagina(), /Todavía no pudimos leer la lista/);
  assert.equal(pedidos, 1);
  assert.equal((await s.herramienta("ver_versiones"))[1], true);
});

test("a feature's address can only be inside the office", async () => {
  const mala = nueva(VERSION, "Uno", "Dos", "Tres", "Cuatro");
  for (const [i, ruta] of ["https://otro.example", "//otro.example", "javascript:alert(1)", '/x"onclick="y'].entries()) mala.es.funciones[i] = { ...mala.es.funciones[i], ruta };
  publicadas = [mala];
  assert.doesNotMatch(await pagina(), /otro\.example|javascript:|onclick/);
});

test("a chat and the team can say what the office does and what it is missing", async () => {
  const [todo, mal] = await s.herramienta("ver_versiones");
  assert.equal(mal, false);
  assert.deepEqual([todo.version_instalada, todo.funciones_que_tiene, todo.funciones_que_le_faltan], [VERSION, contar(REALES, "es"), 3]);
  assert.deepEqual(todo.le_faltan[0], { version: "9.1.0", titulo: "Trae 9.1.0", publicada: "2027-01-10", decision: "Nueva", funciones: [{ nombre: "Uno", que_mejora: "Uno mejora" }, { nombre: "Dos", que_mejora: "Dos mejora" }] });
  assert.ok(todo.ya_tiene.find((x) => x.version === "0.8.0").funciones.every((f) => f.como_se_usa));
  const [faltan] = await s.herramienta("ver_versiones", { cuales: "faltan" });
  assert.equal("ya_tiene" in faltan, false);
  await s.enviar("/idioma", { idioma: "en", ruta: "/" });
  assert.equal((await s.herramienta("ver_versiones", { cuales: "tiene" }))[0].ya_tiene.at(-1).funciones[0].nombre, "Invoices");
  assert.equal(TEXTOS.en.version.teFaltan(1), "You're missing 1 feature");
});
