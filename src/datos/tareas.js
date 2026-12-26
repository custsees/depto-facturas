// What the person asks for on the page: questions and tasks, with their answer and what they left saved.
import { Aviso, cambio, limpiar } from "./comun.js";

export const MAX_TEXTO = 600;
// Two minutes of talking are longer than what people type.
const MAX_DICTADO = 3000;
export const MAX_RESPUESTA = 3000;
// The site refuses more than this many paid questions a day, besides the limit set at OpenAI.
export const POR_DIA = 60;
// If the site stops halfway through, the task shows as failed instead of working forever.
const ATORADA = 4 * 60_000;

const completar = (fila) => {
  const atorada = fila.estado === "trabajando" && Date.now() - Date.parse(fila.creado) > ATORADA;
  return { ...fila, ...(atorada && { estado: "fallo", problema: "ia_ocupada" }), guardados: JSON.parse(fila.guardados), fuentes: JSON.parse(fila.fuentes) };
};

// A page where part of an answer comes from. Only addresses that a browser opens safely.
export const esFuente = (x) => typeof x?.titulo === "string" && typeof x.url === "string" && /^https:\/\/[^\s"'<>]+$/.test(x.url);

export async function revisarLimite(db, ownerId, ahora = Date.now()) {
  const hoy = await db
    .prepare("SELECT COUNT(*) AS n FROM tareas WHERE owner_id = ? AND via = 'openai' AND creado > ?")
    .bind(ownerId, new Date(ahora - 86_400_000).toISOString())
    .first();
  if (hoy.n >= POR_DIA) throw new Aviso("muchas_preguntas", 429);
}

export const tareaDeClave = async (db, ownerId, clave) =>
  (await db.prepare("SELECT tarea_id FROM tareas WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first())?.tarea_id;

// The same form sent twice gives back the first task instead of asking, and paying, again.
// "medio" says if it came with a photo or a voice note, which are not kept.
export async function crearTarea(db, ownerId, { area, texto, estado, via, medio = "", clave = null, ejemplo = 0 }) {
  const limpio = limpiar(texto, medio ? MAX_DICTADO : MAX_TEXTO);
  if (!limpio) throw new Aviso("falta_pregunta");
  if (via === "openai") await revisarLimite(db, ownerId);
  const creada = await db
    .prepare(
      `INSERT INTO tareas (owner_id, tarea_id, area, texto, estado, via, creado, clave, es_ejemplo, medio)
       VALUES (?1, (SELECT COALESCE(MAX(tarea_id), 0) + 1 FROM tareas WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT (owner_id, clave) DO NOTHING RETURNING tarea_id`,
    )
    .bind(ownerId, area, limpio, estado, via, new Date().toISOString(), clave, ejemplo, medio)
    .first();
  if (creada) return { id: creada.tarea_id, nueva: true };
  return { id: await tareaDeClave(db, ownerId, clave), nueva: false };
}

export const terminarTarea = (db, ownerId, id, { area, respuesta = "", problema = "", falta = "", guardados = [], fuentes = [] }) =>
  db
    .prepare(
      `UPDATE tareas SET estado = ?, area = ?, respuesta = ?, problema = ?, falta_permiso = ?, guardados = ?, fuentes = ?, terminado = ?
       WHERE owner_id = ? AND tarea_id = ? AND estado = 'trabajando'`,
    )
    .bind(problema ? "fallo" : "lista", area, respuesta.slice(0, MAX_RESPUESTA), problema, falta, JSON.stringify(guardados), JSON.stringify(fuentes), new Date().toISOString(), ownerId, id)
    .run();

export async function leerTareas(db, ownerId, limite = 60) {
  const { results } = await db.prepare("SELECT * FROM tareas WHERE owner_id = ? ORDER BY tarea_id DESC LIMIT ?").bind(ownerId, limite).all();
  return results.map(completar);
}

// OpenAI's last finished answer, good or bad: it says whether the owner's key works.
export async function ultimaDeOpenAI(db, ownerId) {
  const fila = await db.prepare("SELECT * FROM tareas WHERE owner_id = ? AND via = 'openai' AND estado IN ('lista', 'fallo') ORDER BY tarea_id DESC LIMIT 1").bind(ownerId).first();
  return fila && completar(fila);
}

export async function leerTarea(db, ownerId, id) {
  const fila = await db.prepare("SELECT * FROM tareas WHERE owner_id = ? AND tarea_id = ?").bind(ownerId, id).first();
  if (!fila) throw new Aviso("tarea_no_existe", 404);
  return completar(fila);
}

export async function tareasEnEspera(db, ownerId) {
  const { results } = await db.prepare("SELECT tarea_id, texto FROM tareas WHERE owner_id = ? AND estado = 'espera' ORDER BY tarea_id LIMIT 20").bind(ownerId).all();
  return results;
}

export async function contestarTarea(db, ownerId, id, respuesta) {
  const hecho = await db
    .prepare("UPDATE tareas SET estado = 'lista', via = 'chatgpt', respuesta = ?, terminado = ? WHERE owner_id = ? AND tarea_id = ? AND estado = 'espera'")
    .bind(respuesta.trim(), new Date().toISOString(), ownerId, /^\d{1,9}$/.test(id) ? Number(id) : 0)
    .run();
  if (!cambio(hecho)) throw new Aviso("tarea_no_existe", 404);
}

export async function quitarTarea(db, ownerId, id) {
  await db.prepare("DELETE FROM tareas WHERE owner_id = ? AND tarea_id = ? AND estado != 'trabajando'").bind(ownerId, id).run();
}
