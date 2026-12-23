// A small stand-in for the D1 methods the department uses, and helpers to act as a person or as the agent.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import "./sin-personal.mjs";
import worker from "../src/index.js";

export const SITIO = "https://prueba.example";

export const TABLAS_SQL = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries.map((x) => x.tag);
export const crearTablas = (sqlite, archivos) => {
  for (const archivo of archivos) sqlite.exec(readFileSync(`drizzle/${archivo}.sql`, "utf8").replaceAll("--> statement-breakpoint", ""));
};

export function crearDb(archivos = TABLAS_SQL) {
  const sqlite = new DatabaseSync(":memory:");
  crearTablas(sqlite, archivos);
  const usar = (sql, args) => {
    const results = sqlite.prepare(sql).all(...args);
    const cambia = !/^\s*SELECT/i.test(sql);
    return { results, meta: { changes: cambia ? Number(sqlite.prepare("SELECT changes() AS n").get().n) : 0 } };
  };
  const prepare = (sql) => ({
    bind: (...args) => ({
      all: async () => usar(sql, args),
      run: async () => usar(sql, args),
      first: async () => usar(sql, args).results[0] ?? null,
      ahora: () => usar(sql, args),
    }),
  });
  return {
    sqlite,
    prepare,
    async batch(consultas) {
      sqlite.exec("BEGIN");
      try {
        const resultados = consultas.map((c) => c.ahora());
        sqlite.exec("COMMIT");
        return resultados;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

export function crearSitio(db = crearDb()) {
  const env = { DB: db };
  const ver = async (ruta = "/", usuario = "ana", ctx) => {
    const r = await worker.fetch(new Request(SITIO + ruta, { headers: usuario ? { "oai-authenticated-user-id": usuario } : {} }), env, ctx);
    return { status: r.status, destino: r.headers.get("location"), texto: await r.text() };
  };
  const enviar = async (ruta, datos = {}, { usuario = "ana", origen = { origin: SITIO } } = {}) => {
    const body = datos instanceof FormData ? datos : new URLSearchParams(datos);
    const r = await worker.fetch(new Request(SITIO + ruta, { method: "POST", headers: { "oai-authenticated-user-id": usuario, ...origen }, body }), env);
    return { status: r.status, destino: r.headers.get("location"), texto: await r.text() };
  };
  const mcp = async (method, params, { usuario = "ana", cabeceras = {} } = {}) => {
    const headers = { "content-type": "application/json", ...cabeceras };
    if (usuario) headers["oai-authenticated-user-id"] = usuario;
    const r = await worker.fetch(new Request(`${SITIO}/mcp`, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), env);
    return { status: r.status, cuerpo: r.status === 401 ? null : await r.json() };
  };
  // Returns [text or data, whether it was refused].
  const herramienta = async (name, args = {}) => {
    const { result } = (await mcp("tools/call", { name, arguments: args })).cuerpo;
    const texto = result.content[0].text;
    return [texto.startsWith("{") ? JSON.parse(texto) : texto, result.isError];
  };
  // Asks from the page and returns the saved task and the address it leads to.
  const pedir = async (datos) => {
    const r = await enviar("/preguntar", datos);
    const id = /tarea=(\d+)/.exec(r.destino)?.[1];
    return { ...r, tarea: id && env.DB.sqlite.prepare("SELECT * FROM tareas WHERE tarea_id = ?").get(id) };
  };
  return { env, db: env.DB, pedir, ver, enviar, mcp, herramienta };
}

export const NEGOCIO = {
  nombre: "Servicios Ana", idioma: "es", zona: "America/Chicago", dias_pago: "15", formas_pago: "Zelle", impuesto: "0", primer_numero: "1", saldo: "1000", permiso: "aprobacion",
};

export const factura = (mas = {}) => {
  const datos = { cliente: "Carlos Demo", idioma: "es", emision: "2026-01-05", vence: "2026-01-20", impuesto: "0", nota: "", ...mas };
  const { partidas = [["Trabajo", "1", "100"]], ...resto } = datos;
  const pares = Object.entries(resto);
  for (const [descripcion, cantidad, precio] of partidas) pares.push(["descripcion", descripcion], ["cantidad", cantidad], ["precio", precio]);
  return pares;
};
