// Connecting the owner's OpenAI key: the guide, the test, and what each mistake says.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { TEXTOS } from "../src/textos.js";
import { NEGOCIO, crearSitio } from "./apoyo.mjs";

const { fetch: real } = globalThis;
const CLAVE = "sk-proj-abcdefghijklmnop123456";
let s;
beforeEach(async () => {
  s = crearSitio();
  await s.enviar("/negocio/guardar", { ...NEGOCIO, permiso: "lectura" });
});
afterEach(() => {
  globalThis.fetch = real;
});

const pagina = async () => (await s.ver("/clave")).texto;
const probar = () => s.enviar("/clave/probar");
// Stands in for OpenAI: an answer, or [status, error code].
function openai(respuesta) {
  const claves = [];
  globalThis.fetch = async (url, { headers }) => {
    claves.push(headers.authorization);
    return Array.isArray(respuesta)
      ? Response.json({ error: { code: respuesta[1] } }, { status: respuesta[0] })
      : Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: respuesta }] }] });
  };
  return claves;
}

test("without a key, the guide has the four steps, and checking says what is missing", async () => {
  globalThis.fetch = () => assert.fail("nothing should leave the site");
  await s.enviar("/tema", { tema: "" }, { origen: { "sec-fetch-site": "same-origin", origin: "https://mi-oficina.example" } });
  const texto = await pagina();
  for (const parte of [/platform\.openai\.com\/settings\/organization\/billing/, /platform\.openai\.com\/api-keys/, /chatgpt\.com\/sites/, /data-copiar="OPENAI_API_KEY"/, /data-copiar="@Sites Publica otra vez mi sitio https:\/\/mi-oficina\.example /, /Ya publiqué, revisar/]) assert.match(texto, parte);
  const { destino } = await probar();
  assert.equal(destino, "/clave?problema=sin_clave#paso4");
  assert.match((await s.ver(destino.split("#")[0])).texto, /role="alert">Tu sitio todavía no ve la clave/);
  assert.match((await s.ver("/negocio")).texto, /href="\/clave">Conectar mi clave/);
  assert.equal(s.db.sqlite.prepare("SELECT COUNT(*) AS n FROM tareas").get().n, 0);
});

test("a key under another name is found, and the page never shows a key", async () => {
  s.env.OPENAI_KEY = CLAVE;
  assert.match(await pagina(), /guardada con el nombre OPENAI_KEY\./);
  delete s.env.OPENAI_KEY;
  s.env[CLAVE] = CLAVE;
  assert.doesNotMatch(await pagina(), /guardada con el nombre|sk-proj/);
  s.env.OPENAI_API_KEY = CLAVE;
  openai([401, "invalid_api_key"]);
  for (let i = 0; i < 2; i += 1) {
    for (const ruta of ["/clave", "/negocio", "/", "/tareas", "/copia"]) assert.doesNotMatch((await s.ver(ruta)).texto, /sk-proj|abcdefgh/, ruta);
    await probar();
  }
});

test("the test is a real question: when it works, the page says what to do next", async () => {
  s.env.OPENAI_API_KEY = CLAVE;
  assert.match(await pagina(), /Tu sitio ya ve la clave[\s\S]*Probar mi clave/);
  openai("Van bien. <b>Todo</b> al día.");
  assert.equal((await probar()).destino, "/clave");
  const texto = await pagina();
  assert.match(texto, /Tu clave funciona[\s\S]*Van bien\. &lt;b&gt;Todo[\s\S]*Qué hacer ahora[\s\S]*Permitir borradores/);
  assert.equal((await s.enviar("/permiso", { permiso: "borradores", ruta: "/clave" })).destino, "/clave?hecho=negocio");
  assert.match(await pagina(), /tu equipo está en Borradores/);
  assert.match((await s.ver("/negocio")).texto, /Tu clave funciona/);
  await s.enviar("/idioma", { idioma: "en", ruta: "/clave" });
  assert.match(await pagina(), /Your key works[\s\S]*What to do now/);
});

test("each failure says how to fix it, and testing again replaces the failed test", async () => {
  s.env.OPENAI_API_KEY = CLAVE;
  const { arreglos } = TEXTOS.es.clave;
  for (const [respuesta, arreglo] of [[[401, "invalid_api_key"], arreglos.ia_clave], [[429, "credit_balance_exhausted"], arreglos.ia_saldo], [[404, "model_not_found"], arreglos.ia_modelo], [[500, "x"], arreglos.ia_ocupada]]) {
    openai(respuesta);
    await probar();
    const texto = await pagina();
    assert.ok(texto.includes("no funcionó") && texto.includes(arreglo), respuesta[1]);
    assert.equal(s.db.sqlite.prepare("SELECT COUNT(*) AS n FROM tareas").get().n, 1);
  }
  s.env.OPENAI_API_KEY = "mi clave";
  openai([401, "invalid_api_key"]);
  await probar();
  assert.match(await pagina(), /debe empezar con sk-/);
  s.env.OPENAI_API_KEY = CLAVE;
  openai("Bien.");
  await probar();
  assert.match(await pagina(), /Tu clave funciona/);
});

test("a key pasted with spaces, quotes or its name still works", async () => {
  const claves = openai("Bien.");
  for (const pegada of [` ${CLAVE}\n`, `"${CLAVE}"`, `OPENAI_API_KEY=${CLAVE}`, `OPENAI_API_KEY="${CLAVE}"`]) {
    s.env.OPENAI_API_KEY = pegada;
    await probar();
  }
  assert.deepEqual(new Set(claves), new Set([`Bearer ${CLAVE}`]));
  s.env.OPENAI_API_KEY = "  ";
  assert.equal((await probar()).destino, "/clave?problema=sin_clave#paso4");
});
