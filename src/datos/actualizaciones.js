// Tells the owner when there is a new version. It reads one public file, sends nothing about the business,
// and installs nothing: the owner decides, and ChatGPT does the work.
import { VERSION } from "../version.js";
import { Aviso } from "./comun.js";

export const NOVEDADES = "https://raw.githubusercontent.com/custsees/depto-facturas/main/novedades.json";
const DIA = 24 * 60 * 60_000;
const MAX_ARCHIVO = 200_000;
export const TIPOS = ["novedad", "arreglo", "importante"];

const ES_VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
export function comparar(a, b) {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

// The file comes from outside, so only short, plain text in the expected shape is kept.
export function leerPublicadas(lista) {
  if (!Array.isArray(lista)) throw new Error("novedades");
  const corto = (valor, maximo) => String(valor ?? "").replace(/\s+/g, " ").trim().slice(0, maximo);
  const textos = (x) => ({ titulo: corto(x?.titulo, 120), cambios: (Array.isArray(x?.cambios) ? x.cambios : []).slice(0, 12).map((c) => corto(c, 300)) });
  return lista
    .filter((x) => ES_VERSION.test(x?.version) && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha))
    .map((x) => ({ version: x.version, fecha: x.fecha, tipo: TIPOS.includes(x.tipo) ? x.tipo : "novedad", datos: x.datos === "agrega" ? "agrega" : "igual", es: textos(x.es), en: textos(x.en) }))
    .sort((a, b) => comparar(b.version, a.version))
    .slice(0, 30);
}

const guardar = (db, ownerId, columna, valor) =>
  db.prepare(`INSERT INTO actualizaciones (owner_id, ${columna}) VALUES (?1, ?2) ON CONFLICT (owner_id) DO UPDATE SET ${columna} = ?2`).bind(ownerId, valor);

export async function leerActualizacion(db, ownerId, ahora = Date.now()) {
  const fila = await db.prepare("SELECT * FROM actualizaciones WHERE owner_id = ?").bind(ownerId).first();
  const nuevas = leerPublicadas(JSON.parse(fila?.publicadas ?? "[]")).filter((x) => comparar(x.version, VERSION) > 0);
  const ultima = nuevas[0]?.version ?? null;
  const avisar = fila?.avisar !== 0;
  const saltada = Boolean(ultima && fila.saltada && comparar(ultima, fila.saltada) <= 0);
  const despues = Boolean(ultima && !saltada && fila.despues && Date.parse(fila.despues) > ahora);
  return {
    actual: VERSION, nuevas, ultima, avisar, saltada, despues, revisado: fila?.revisado ?? "",
    mostrar: Boolean(ultima && avisar && !saltada && !despues),
    toca: avisar && !(Date.parse(fila?.revisado ?? "") > ahora - DIA),
  };
}

export async function buscarActualizacion(db, ownerId) {
  // Written first, so a slow or failed answer is not asked for again on every visit.
  await guardar(db, ownerId, "revisado", new Date().toISOString()).run();
  const r = await fetch(NOVEDADES, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  const texto = await r.text();
  if (!r.ok || texto.length > MAX_ARCHIVO) throw new Error(`novedades ${r.status}`);
  await guardar(db, ownerId, "publicadas", JSON.stringify(leerPublicadas(JSON.parse(texto)))).run();
}

export async function decidirActualizacion(db, ownerId, que, version, ahora = Date.now()) {
  const limpiar = [guardar(db, ownerId, "saltada", ""), guardar(db, ownerId, "despues", "")];
  if (que === "saltar" && ES_VERSION.test(version)) return db.batch([guardar(db, ownerId, "saltada", version)]);
  if (que === "despues") return db.batch([guardar(db, ownerId, "despues", new Date(ahora + 7 * DIA).toISOString())]);
  if (que === "avisar") return db.batch([...limpiar, guardar(db, ownerId, "avisar", 1)]);
  if (que === "callar") return db.batch([guardar(db, ownerId, "avisar", 0)]);
  throw new Aviso("no_encontrado", 404);
}
