// The message that starts the day. The site writes it with its own numbers, so it needs no key, and ChatGPT
// only delivers it.
import { DIAS_DE } from "./datos/manana.js";
import { dinero, hoyEn, sumarDias } from "./dinero.js";
import { mirarOficina } from "./oficina.js";
import { TEXTOS } from "./textos.js";

export async function mensajeDeManana(db, ownerId, negocio, direccion = "") {
  const hoy = hoyEn(negocio.zona);
  const o = await mirarOficina(db, ownerId, negocio, hoy);
  const { entro } = await db
    .prepare("SELECT COALESCE(SUM(importe_centavos), 0) AS entro FROM pagos WHERE owner_id = ? AND estado = 'confirmado' AND fecha = ?")
    .bind(ownerId, sumarDias(hoy, -1))
    .first();
  return TEXTOS[negocio.idioma].manana.mensaje({ o, hoy, negocio, direccion, ayer: entro && dinero(entro, negocio.idioma) });
}

// Whether the message arrived: "nunca", "hoy", "falta" (its time passed more than an hour ago) or "antes".
export function comoVa({ hora, dias, ultimo }, zona, ahora = new Date()) {
  if (!ultimo) return "nunca";
  const hoy = hoyEn(zona, ahora);
  if (hoyEn(zona, new Date(ultimo)) === hoy) return "hoy";
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour: "2-digit", minute: "2-digit" }).format(ahora).split(":").map(Number);
  const [hh, mm] = hora.split(":").map(Number);
  const toca = DIAS_DE[dias]?.includes(new Date(`${hoy}T12:00:00Z`).getUTCDay());
  return toca && h * 60 + m > hh * 60 + mm + 60 ? "falta" : "antes";
}
