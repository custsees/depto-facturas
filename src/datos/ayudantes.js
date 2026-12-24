// The people who help the business and what each one was paid. A payment to a helper is a paid bill with their name on
// it, so it also counts in the month and in the money of today.
import { aCentavos, esFecha } from "../dinero.js";
import { Aviso, anotar, cambio, claveDe, limpiar } from "./comun.js";
import { umbralDe } from "./impuestos.js";

export const METODOS = ["efectivo", "zelle", "cheque", "banco", "tarjeta", "app"];
// Whoever processes a card or a payment app reports it, so it doesn't count for the 1099-NEC.
const LO_REPORTA_OTRO = ["tarjeta", "app"];

// The helper with that name, new if there is none. It goes in the same batch, before the bill that needs it.
export const guardarAyudante = (db, ownerId, nombre, ejemplo = 0) =>
  db
    .prepare(
      `INSERT INTO ayudantes (owner_id, ayudante_id, clave, nombre, es_ejemplo)
       VALUES (?1, (SELECT COALESCE(MAX(ayudante_id), 0) + 1 FROM ayudantes WHERE owner_id = ?1), ?2, ?3, ?4) ON CONFLICT (owner_id, clave) DO NOTHING`,
    )
    .bind(ownerId, claveDe(nombre), nombre, ejemplo);
export const AYUDANTE_ID = (posicion) => `(SELECT ayudante_id FROM ayudantes WHERE owner_id = ?1 AND clave = ?${posicion})`;

const nombreDe = (valor) => {
  const nombre = limpiar(valor, 80);
  if (!nombre) throw new Aviso("falta_ayudante");
  return nombre;
};

export async function listarAyudantes(db, ownerId, anio) {
  const [ayudantes, pagos] = await db.batch([
    db.prepare("SELECT * FROM ayudantes WHERE owner_id = ? ORDER BY nombre").bind(ownerId),
    db
      .prepare(
        `SELECT p.*, c.ayudante_id, c.nombre AS cuenta FROM cuentas_pagadas p JOIN cuentas c ON c.owner_id = p.owner_id AND c.cuenta_id = p.cuenta_id
         WHERE p.owner_id = ? AND c.ayudante_id IS NOT NULL AND substr(p.fecha, 1, 4) = ? ORDER BY p.fecha DESC, p.creado DESC`,
      )
      .bind(ownerId, String(anio)),
  ]);
  const suma = (lista) => lista.reduce((s, p) => s + p.importe_centavos, 0);
  return ayudantes.results.map((a) => {
    const suyos = pagos.results.filter((p) => p.ayudante_id === a.ayudante_id);
    const cuenta = suma(suyos.filter((p) => !LO_REPORTA_OTRO.includes(p.metodo)));
    return { ...a, pagos: suyos, total: suma(suyos), cuenta, avisa: cuenta >= umbralDe(Number(anio)) };
  });
}

export async function pagarAyudante(db, ownerId, datos, hoy, { clave = null, ejemplo = 0 } = {}) {
  const nombre = nombreDe(datos.nombre);
  const importe = aCentavos(datos.importe);
  if (!importe) throw new Aviso("monto_invalido");
  if (!esFecha(datos.fecha) || datos.fecha > hoy) throw new Aviso("fecha_pago");
  if (!METODOS.includes(datos.metodo)) throw new Aviso("metodo_invalido");
  const unica = clave || crypto.randomUUID();
  await db.batch([
    guardarAyudante(db, ownerId, nombre, ejemplo),
    db
      .prepare(
        `INSERT INTO cuentas (owner_id, cuenta_id, nombre, vence, dia, importe_centavos, repite, estado, clave, es_ejemplo, ayudante_id)
         VALUES (?1, (SELECT COALESCE(MAX(cuenta_id), 0) + 1 FROM cuentas WHERE owner_id = ?1), ?2, ?3, ?4, ?5, 'no', 'pagada', ?6, ?7, ${AYUDANTE_ID(8)})
         ON CONFLICT (owner_id, clave) DO NOTHING`,
      )
      .bind(ownerId, nombre, datos.fecha, Number(datos.fecha.slice(8)), importe, unica, ejemplo, claveDe(nombre)),
    anotar(db, ownerId, { quien: "persona", accion: "ayudante_pagado", despues: `${nombre} · ${importe}`, ejemplo }),
    db
      .prepare(
        `INSERT INTO cuentas_pagadas (owner_id, cuenta_id, vence, fecha, importe_centavos, creado, metodo)
         SELECT owner_id, cuenta_id, vence, vence, importe_centavos, ?3, ?4 FROM cuentas WHERE owner_id = ?1 AND clave = ?2 AND estado = 'pagada'
         ON CONFLICT (owner_id, cuenta_id, vence) DO NOTHING`,
      )
      .bind(ownerId, unica, new Date().toISOString(), datos.metodo),
  ]);
}

// A payment noted by mistake. What it said stays in the activity record.
export async function quitarPagoAyudante(db, ownerId, cuentaId, vence) {
  const pago = await db
    .prepare(
      `SELECT p.importe_centavos, a.nombre, c.repite, c.es_ejemplo FROM cuentas_pagadas p JOIN cuentas c ON c.owner_id = p.owner_id AND c.cuenta_id = p.cuenta_id
       JOIN ayudantes a ON a.owner_id = c.owner_id AND a.ayudante_id = c.ayudante_id WHERE p.owner_id = ? AND p.cuenta_id = ? AND p.vence = ?`,
    )
    .bind(ownerId, cuentaId, vence)
    .first();
  if (!pago) throw new Aviso("cambio_mientras", 409);
  await db.batch([
    db.prepare("DELETE FROM cuentas_pagadas WHERE owner_id = ? AND cuenta_id = ? AND vence = ?").bind(ownerId, cuentaId, vence),
    anotar(db, ownerId, { quien: "persona", accion: "ayudante_quitado", antes: `${pago.nombre} · ${pago.importe_centavos}`, ejemplo: pago.es_ejemplo }),
    db.prepare("UPDATE cuentas SET estado = 'quitada' WHERE owner_id = ? AND cuenta_id = ? AND estado = 'pagada'").bind(ownerId, cuentaId),
  ]);
}

export async function marcarW9(db, ownerId, id, tiene) {
  const { meta } = await db.prepare("UPDATE ayudantes SET w9 = ? WHERE owner_id = ? AND ayudante_id = ?").bind(tiene ? 1 : 0, ownerId, id).run();
  if (!meta.changes) throw new Aviso("cambio_mientras", 409);
}

// A bill that was already there, such as "Helper, every week", gets a name. What was paid of it before counts too.
export async function enlazarCuenta(db, ownerId, cuentaId, valor, ejemplo = 0) {
  const nombre = nombreDe(valor);
  const [, enlazada] = await db.batch([
    guardarAyudante(db, ownerId, nombre, ejemplo),
    db.prepare(`UPDATE cuentas SET ayudante_id = ${AYUDANTE_ID(3)} WHERE owner_id = ?1 AND cuenta_id = ?2`).bind(ownerId, cuentaId, claveDe(nombre)),
  ]);
  if (!cambio(enlazada)) throw new Aviso("cuenta_no_existe", 404);
}
