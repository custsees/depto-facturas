// What belongs to each person and not to the business: a white or black page (empty follows the device),
// and the address where they open their office, so a chat can link to it.
const TEMAS = ["claro", "oscuro"];

export async function leerPreferencias(db, ownerId) {
  const fila = await db.prepare("SELECT tema, direccion FROM preferencias WHERE owner_id = ?").bind(ownerId).first();
  return { tema: TEMAS.includes(fila?.tema) ? fila.tema : "", direccion: fila?.direccion ?? "" };
}

export const guardarTema = (db, ownerId, tema) =>
  db
    .prepare("INSERT INTO preferencias (owner_id, tema) VALUES (?, ?) ON CONFLICT (owner_id) DO UPDATE SET tema = excluded.tema")
    .bind(ownerId, TEMAS.includes(tema) ? tema : "")
    .run();

export const guardarDireccion = (db, ownerId, direccion) =>
  db
    .prepare("INSERT INTO preferencias (owner_id, direccion) VALUES (?, ?) ON CONFLICT (owner_id) DO UPDATE SET direccion = excluded.direccion")
    .bind(ownerId, direccion)
    .run();
