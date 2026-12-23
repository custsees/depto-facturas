// The owner's logo, for what their customers receive. The page shrinks it before sending it.
import { Aviso, anotar, cambio } from "./comun.js";

export const MAX_LOGO = 300_000;
const FIRMAS = {
  "image/png": (b) => [0x89, 0x50, 0x4e, 0x47].every((x, i) => b[i] === x),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/webp": (b) => String.fromCharCode(...b.slice(0, 4), ...b.slice(8, 12)) === "RIFFWEBP",
};

// What a file says about itself doesn't count: its first bytes decide which kind of picture it is.
export const tipoDeImagen = (bytes) => Object.keys(FIRMAS).find((x) => bytes.length > 12 && FIRMAS[x](bytes));
export const leerBytes = async (archivo) => (!archivo || typeof archivo === "string" ? new Uint8Array() : new Uint8Array(await archivo.arrayBuffer()));
export function enBase64(bytes) {
  let texto = "";
  for (let i = 0; i < bytes.length; i += 8192) texto += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(texto);
}

export const esLogo = ({ tipo, datos }) => Object.hasOwn(FIRMAS, tipo) && /^[A-Za-z0-9+/]+={0,2}$/.test(datos) && datos.length <= MAX_LOGO * 1.4;

// The address of the picture, or nothing.
export async function leerLogo(db, ownerId) {
  const fila = await db.prepare("SELECT tipo, datos FROM logos WHERE owner_id = ?").bind(ownerId).first();
  return fila ? `data:${fila.tipo};base64,${fila.datos}` : "";
}

export async function guardarLogo(db, ownerId, negocio, archivo) {
  const bytes = await leerBytes(archivo);
  const tipo = tipoDeImagen(bytes);
  if (!tipo || bytes.length > MAX_LOGO) throw new Aviso("logo_invalido");
  await db.batch([
    db
      .prepare("INSERT INTO logos (owner_id, tipo, datos) VALUES (?, ?, ?) ON CONFLICT (owner_id) DO UPDATE SET tipo = excluded.tipo, datos = excluded.datos")
      .bind(ownerId, tipo, enBase64(bytes)),
    anotar(db, ownerId, { quien: "persona", accion: "marca_logo", ejemplo: negocio.es_ejemplo }),
  ]);
}

export async function quitarLogo(db, ownerId, negocio) {
  const [quitado] = await db.batch([
    db.prepare("DELETE FROM logos WHERE owner_id = ?").bind(ownerId),
    anotar(db, ownerId, { quien: "persona", accion: "marca_logo", ejemplo: negocio.es_ejemplo }),
  ]);
  if (!cambio(quitado)) throw new Aviso("cambio_mientras", 409);
}
