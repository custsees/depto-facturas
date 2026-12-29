// Tells the owner when there is a new version. It reads one public file, sends nothing about the business,
// and installs nothing: the owner decides, and ChatGPT does the work.
import { VERSION } from "../version.js";
import { Aviso } from "./comun.js";

const PUBLICO = "https://comunidad.nuestraoferta.online/productos/finanzas";
export const NOVEDADES = `${PUBLICO}/novedades.json`;
// The pictures stay there, so an installed office doesn't carry them.
const FOTOS = `${PUBLICO}/fotos`;
// Where the owner signs in with their email and downloads the new version.
export const DESCARGA = { es: "https://comunidad.nuestraoferta.online/mis-departamentos/finanzas#actualizar", en: "https://comunidad.nuestraoferta.online/en/my-departments/finanzas#actualizar" };
export const CUALES = ["antes", "despues"];
const DIA = 24 * 60 * 60_000;
const MAX_ARCHIVO = 200_000;
const MAX_FOTO = 150_000;
export const TIPOS = ["novedad", "arreglo", "importante"];

// A feature's address is always inside this site.
const PROPIA = /^\/(?![/\\])[\w/?=&-]*(#\w+)?$/;
const ES_VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
export function comparar(a, b) {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

// The file comes from outside, so only short, plain text in the expected shape is kept.
export function leerPublicadas(lista) {
  if (!Array.isArray(lista)) throw new Error("novedades");
  const corto = (valor, maximo) => String(valor ?? "").replace(/\s+/g, " ").trim().slice(0, maximo);
  // "antes" and "despues" say what each picture shows. A version without pictures has neither.
  const pies = (x) => Object.fromEntries(CUALES.filter((cual) => x?.[cual]).map((cual) => [cual, corto(x[cual], 160)]));
  // What each version lets the owner do, how it improves the office and how to use it.
  const funciones = (x) => Array.isArray(x?.funciones) && {
    funciones: x.funciones.slice(0, 12).filter((f) => f?.nombre).map((f) => ({ nombre: corto(f.nombre, 80), mejora: corto(f.mejora, 200), uso: corto(f.uso, 200), ruta: PROPIA.test(f.ruta) ? f.ruta : "", area: corto(f.area, 20) })),
  };
  const textos = (x) => ({ titulo: corto(x?.titulo, 120), cambios: (Array.isArray(x?.cambios) ? x.cambios : []).slice(0, 12).map((c) => corto(c, 300)), ...pies(x), ...funciones(x) });
  return lista
    .filter((x) => ES_VERSION.test(x?.version) && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha))
    .map((x) => ({ version: x.version, fecha: x.fecha, tipo: TIPOS.includes(x.tipo) ? x.tipo : "novedad", datos: x.datos === "agrega" ? "agrega" : "igual", es: textos(x.es), en: textos(x.en) }))
    .sort((a, b) => comparar(b.version, a.version))
    .slice(0, 30);
}

const guardar = (db, ownerId, columna, valor) =>
  db.prepare(`INSERT INTO actualizaciones (owner_id, ${columna}) VALUES (?1, ?2) ON CONFLICT (owner_id) DO UPDATE SET ${columna} = ?2`).bind(ownerId, valor);

export async function leerActualizacion(db, ownerId, ahora = Date.now()) {
  const [{ results: [fila] }, { results: registro }] = await db.batch([
    db.prepare("SELECT * FROM actualizaciones WHERE owner_id = ?").bind(ownerId),
    db.prepare("SELECT version, instalada, saltada FROM versiones WHERE owner_id = ?").bind(ownerId),
  ]);
  const publicadas = leerPublicadas(JSON.parse(fila?.publicadas ?? "[]"));
  const nuevas = publicadas.filter((x) => comparar(x.version, VERSION) > 0);
  const instalada = publicadas.find((x) => x.version === VERSION) ?? null;
  const ultima = nuevas[0]?.version ?? null;
  const avisar = fila?.avisar !== 0;
  const seSalto = (version) => Boolean(fila?.saltada && comparar(version, fila.saltada) <= 0);
  const saltada = Boolean(ultima && seSalto(ultima));
  const despues = Boolean(ultima && !saltada && fila.despues && Date.parse(fila.despues) > ahora);
  // Every version, with what this office did with it. An older one has no date if it arrived inside a later one.
  const historia = publicadas.map((x) => {
    const suya = registro.find((r) => r.version === x.version);
    const tiene = comparar(x.version, VERSION) <= 0;
    return {
      ...x, tiene, desde: (tiene && suya?.instalada) || "", saltadaEl: suya?.saltada || "",
      estado: tiene ? "instalada" : seSalto(x.version) ? "saltada" : despues ? "despues" : "nueva",
    };
  });
  return {
    actual: VERSION, instalada, nuevas, ultima, avisar, saltada, despues, historia, revisado: fila?.revisado ?? "",
    mostrar: Boolean(ultima && avisar && !saltada && !despues),
    toca: avisar && !(Date.parse(fila?.revisado ?? "") > ahora - DIA),
    // The list saved by an earlier version doesn't say what each feature does.
    incompleta: !instalada?.es.funciones,
    anotada: registro.some((r) => r.version === VERSION && r.instalada),
  };
}

// The first day the office ran on this version.
export const anotarVersion = (db, ownerId, ahora = Date.now()) =>
  db
    .prepare("INSERT INTO versiones (owner_id, version, instalada) VALUES (?1, ?2, ?3) ON CONFLICT (owner_id, version) DO UPDATE SET instalada = ?3 WHERE instalada = ''")
    .bind(ownerId, VERSION, new Date(ahora).toISOString())
    .run();

export async function buscarActualizacion(db, ownerId) {
  // Written first, so a slow or failed answer is not asked for again on every visit.
  await guardar(db, ownerId, "revisado", new Date().toISOString()).run();
  const r = await fetch(NOVEDADES, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  const texto = await r.text();
  if (!r.ok || texto.length > MAX_ARCHIVO) throw new Error(`novedades ${r.status}`);
  await guardar(db, ownerId, "publicadas", JSON.stringify(leerPublicadas(JSON.parse(texto)))).run();
}

// The picture's bytes, or null. A page or a chat without pictures still says everything in words.
export async function leerFoto(version, cual, idioma) {
  if (!ES_VERSION.test(version) || !CUALES.includes(cual)) return null;
  try {
    const r = await fetch(`${FOTOS}/${version}/${cual}-${idioma === "en" ? "en" : "es"}.webp`, { signal: AbortSignal.timeout(5000) });
    const bytes = new Uint8Array(await r.arrayBuffer());
    const firma = String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12));
    return r.ok && bytes.length <= MAX_FOTO && firma === "RIFFWEBP" ? bytes : null;
  } catch {
    return null;
  }
}

// Says whether this is the moment to mention the new version in a chat, and writes it down in the same step,
// so two questions at once don't mention it twice.
export async function tocaContar(db, ownerId, ahora = Date.now()) {
  const { meta } = await db
    .prepare("UPDATE actualizaciones SET contado = ?2 WHERE owner_id = ?1 AND contado < ?3")
    .bind(ownerId, new Date(ahora).toISOString(), new Date(ahora - 7 * DIA).toISOString())
    .run();
  return meta.changes > 0;
}

export async function decidirActualizacion(db, ownerId, que, version, ahora = Date.now()) {
  const limpiar = [guardar(db, ownerId, "saltada", ""), guardar(db, ownerId, "despues", "")];
  if (que === "saltar" && ES_VERSION.test(version)) {
    // Skipping one skips the ones before it, and the versions page remembers it even after they arrive.
    const { nuevas } = await leerActualizacion(db, ownerId, ahora);
    const anotar = nuevas.filter((x) => comparar(x.version, version) <= 0).map((x) =>
      db
        .prepare("INSERT INTO versiones (owner_id, version, saltada) VALUES (?1, ?2, ?3) ON CONFLICT (owner_id, version) DO UPDATE SET saltada = ?3")
        .bind(ownerId, x.version, new Date(ahora).toISOString()),
    );
    return db.batch([guardar(db, ownerId, "saltada", version), ...anotar]);
  }
  if (que === "despues") return db.batch([guardar(db, ownerId, "despues", new Date(ahora + 7 * DIA).toISOString())]);
  if (que === "avisar") {
    // Changing their mind about a version they don't have yet means it was never skipped.
    const olvidar = db.prepare("UPDATE versiones SET saltada = '' WHERE owner_id = ? AND instalada = '' AND version IN (SELECT value FROM json_each(?))");
    const { nuevas } = await leerActualizacion(db, ownerId, ahora);
    return db.batch([...limpiar, guardar(db, ownerId, "avisar", 1), olvidar.bind(ownerId, JSON.stringify(nuevas.map((x) => x.version)))]);
  }
  if (que === "callar") return db.batch([guardar(db, ownerId, "avisar", 0)]);
  throw new Aviso("no_encontrado", 404);
}
