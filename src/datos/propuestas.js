// Bills the team proposes, for example from a photo. They live apart from the real ones, so they count for
// nothing until the person adds them.
import { aCentavos, esFecha } from "../dinero.js";
import { Aviso, anotar, cambio, claveDe, limpiar } from "./comun.js";
import { REPITE, agregarCuenta, listarCuentas, pagarCuenta } from "./flujo.js";

export async function leerPropuestas(db, ownerId) {
  const { results } = await db.prepare("SELECT * FROM cuentas_propuestas WHERE owner_id = ? AND estado = 'propuesta' ORDER BY propuesta_id").bind(ownerId).all();
  return results;
}

function revisar(datos, hoy) {
  const nombre = limpiar(datos.nombre, 80);
  const importe = aCentavos(datos.importe);
  const repite = datos.repite || "no";
  const pagada = datos.pagada ? 1 : 0;
  if (!nombre) throw new Aviso("falta_cuenta");
  if (!importe) throw new Aviso("monto_invalido");
  if (!esFecha(datos.vence)) throw new Aviso("fecha_invalida");
  if (!REPITE.includes(repite)) throw new Aviso("repite_invalido");
  if (pagada && datos.vence > hoy) throw new Aviso("fecha_pago");
  return { nombre, importe, vence: datos.vence, repite, pagada, ayudante: limpiar(datos.ayudante, 80) };
}

export async function proponerCuenta(db, ownerId, datos, hoy, ejemplo = 0) {
  const c = revisar(datos, hoy);
  // The same photo sent twice must not become two bills.
  const misma = (x) => claveDe(x.nombre) === claveDe(c.nombre) && x.importe_centavos === c.importe && x.vence === c.vence;
  if ([...(await leerPropuestas(db, ownerId)), ...(await listarCuentas(db, ownerId))].some(misma)) throw new Aviso("cuenta_repetida", 409);
  const [creada] = await db.batch([
    db
      .prepare(
        `INSERT INTO cuentas_propuestas (owner_id, propuesta_id, nombre, importe_centavos, vence, repite, pagada, creado_por, creado, es_ejemplo, ayudante)
         VALUES (?1, (SELECT COALESCE(MAX(propuesta_id), 0) + 1 FROM cuentas_propuestas WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, 'asistente', ?7, ?8, ?9) RETURNING propuesta_id`,
      )
      .bind(ownerId, c.nombre, c.importe, c.vence, c.repite, c.pagada, new Date().toISOString(), ejemplo, c.ayudante),
    anotar(db, ownerId, { quien: "asistente", accion: "cuenta_propuesta", despues: `${c.nombre} · ${c.importe}`, ejemplo }),
  ]);
  return { ...c, id: creada.results[0].propuesta_id };
}

const cerrar = (db, ownerId, id, estado) =>
  db.prepare("UPDATE cuentas_propuestas SET estado = ? WHERE owner_id = ? AND propuesta_id = ? AND estado = 'propuesta'").bind(estado, ownerId, id);

// "datos" is what the person saw and maybe corrected. A bill already paid is recorded on the day of its receipt.
export async function aceptarPropuesta(db, ownerId, id, datos, hoy) {
  const propuesta = (await leerPropuestas(db, ownerId)).find((x) => x.propuesta_id === id);
  if (!propuesta) throw new Aviso("cambio_mientras", 409);
  const c = revisar(datos, hoy);
  const clave = `propuesta-${id}`;
  await agregarCuenta(db, ownerId, { nombre: c.nombre, importe: datos.importe, vence: c.vence, repite: c.repite, ayudante: c.ayudante }, { clave, ejemplo: propuesta.es_ejemplo });
  if (c.pagada) {
    const { cuenta_id: cuenta } = await db.prepare("SELECT cuenta_id FROM cuentas WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first();
    await pagarCuenta(db, ownerId, cuenta, c.vence, c.vence);
  }
  await cerrar(db, ownerId, id, "agregada").run();
}

export async function rechazarPropuesta(db, ownerId, id) {
  const [cerrada] = await db.batch([cerrar(db, ownerId, id, "rechazada"), anotar(db, ownerId, { quien: "persona", accion: "cuenta_rechazada" })]);
  if (!cambio(cerrada)) throw new Aviso("cambio_mientras", 409);
}
