// White or black pages. Empty means the page follows the person's device.
const TEMAS = ["claro", "oscuro"];

export async function leerTema(db, ownerId) {
  const fila = await db.prepare("SELECT tema FROM preferencias WHERE owner_id = ?").bind(ownerId).first();
  return TEMAS.includes(fila?.tema) ? fila.tema : "";
}

export const guardarTema = (db, ownerId, tema) =>
  db
    .prepare("INSERT INTO preferencias (owner_id, tema) VALUES (?, ?) ON CONFLICT (owner_id) DO UPDATE SET tema = excluded.tema")
    .bind(ownerId, TEMAS.includes(tema) ? tema : "")
    .run();
