import { aCentavos, esFecha } from "../dinero.js";
import { Aviso, anotar, cambio, limpiar } from "./comun.js";

// The balance check lives inside the same statement that writes, so two payments at once can't exceed the total.
const SALDO = `(SELECT f.total_centavos - COALESCE((SELECT SUM(c.importe_centavos) FROM pagos c
    WHERE c.owner_id = f.owner_id AND c.factura_id = f.factura_id AND c.estado = 'confirmado'), 0)
  FROM facturas f WHERE f.owner_id = ?1 AND f.factura_id = ?2 AND f.estado = 'aprobada')`;

// A reminder states the balance, so any change to it withdraws the reminders that were not sent yet.
const retirarRecordatorios = (db, ownerId, facturaId) =>
  db
    .prepare("UPDATE recordatorios SET estado = 'cancelado' WHERE owner_id = ? AND factura_id = ? AND estado IN ('pendiente', 'aprobado') AND changes() > 0")
    .bind(ownerId, facturaId);

function revisar(datos, hoy) {
  const importe = aCentavos(datos.importe);
  if (!importe) throw new Aviso("monto_invalido");
  // Earlier than the invoice is fine: deposits are often paid first.
  if (!esFecha(datos.fecha) || datos.fecha > hoy) throw new Aviso("fecha_pago");
  return { importe, fecha: datos.fecha, metodo: limpiar(datos.metodo, 40) };
}

async function insertar(db, ownerId, facturaId, datos, hoy, { quien, estado, clave }) {
  const p = revisar(datos, hoy);
  if (clave) {
    const previo = await db.prepare("SELECT * FROM pagos WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first();
    if (previo) {
      if (previo.factura_id === facturaId && previo.importe_centavos === p.importe && previo.fecha === p.fecha) return;
      throw new Aviso("pago_repetido", 409);
    }
  }
  const [nuevo] = await db.batch([
    db
      .prepare(
        `INSERT INTO pagos (owner_id, pago_id, factura_id, fecha, importe_centavos, metodo, estado, creado_por, creado, clave)
         SELECT ?1, (SELECT COALESCE(MAX(pago_id), 0) + 1 FROM pagos WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9
         WHERE ?4 <= ${SALDO}
         AND (?6 = 'confirmado' OR NOT EXISTS (SELECT 1 FROM pagos WHERE owner_id = ?1 AND factura_id = ?2 AND estado = 'propuesto'))`,
      )
      .bind(ownerId, facturaId, p.fecha, p.importe, p.metodo, estado, quien, new Date().toISOString(), clave),
    anotar(db, ownerId, { quien, accion: estado === "confirmado" ? "pago_registrado" : "pago_propuesto", factura: facturaId, despues: String(p.importe) }),
    ...(estado === "confirmado" ? [retirarRecordatorios(db, ownerId, facturaId)] : []),
  ]);
  if (!cambio(nuevo)) throw new Aviso(estado === "confirmado" ? "supera_saldo" : "propuesta_no_cabe", 409);
}

export const registrarPago = (db, ownerId, facturaId, datos, hoy, clave) =>
  insertar(db, ownerId, facturaId, datos, hoy, { quien: "persona", estado: "confirmado", clave });

// The agent's version: it changes no balance until a person confirms it on the page.
export const proponerPago = (db, ownerId, facturaId, datos, hoy) =>
  insertar(db, ownerId, facturaId, datos, hoy, { quien: "asistente", estado: "propuesto", clave: null });

async function pagoDe(db, ownerId, pagoId) {
  const pago = await db.prepare("SELECT * FROM pagos WHERE owner_id = ? AND pago_id = ?").bind(ownerId, pagoId).first();
  if (!pago) throw new Aviso("pago_no_existe", 404);
  return pago;
}

export async function confirmarPago(db, ownerId, pagoId) {
  const pago = await pagoDe(db, ownerId, pagoId);
  const [confirmado] = await db.batch([
    db
      .prepare(
        `UPDATE pagos SET estado = 'confirmado', creado = ?4
         WHERE owner_id = ?1 AND factura_id = ?2 AND pago_id = ?3 AND estado = 'propuesto' AND importe_centavos <= ${SALDO}`,
      )
      .bind(ownerId, pago.factura_id, pagoId, new Date().toISOString()),
    anotar(db, ownerId, { quien: "persona", accion: "pago_registrado", factura: pago.factura_id, despues: String(pago.importe_centavos) }),
    retirarRecordatorios(db, ownerId, pago.factura_id),
  ]);
  if (!cambio(confirmado)) throw new Aviso("supera_saldo", 409);
  return pago.factura_id;
}

// Nothing is erased: a wrong payment stays in the history as void, or as rejected if it was only a proposal.
export async function quitarPago(db, ownerId, pagoId) {
  const pago = await pagoDe(db, ownerId, pagoId);
  const propuesto = pago.estado === "propuesto";
  const [quitado] = await db.batch([
    db
      .prepare("UPDATE pagos SET estado = ? WHERE owner_id = ? AND pago_id = ? AND estado = ?")
      .bind(propuesto ? "rechazado" : "anulado", ownerId, pagoId, propuesto ? "propuesto" : "confirmado"),
    anotar(db, ownerId, { quien: "persona", accion: propuesto ? "pago_rechazado" : "pago_anulado", factura: pago.factura_id, antes: String(pago.importe_centavos) }),
    ...(propuesto ? [] : [retirarRecordatorios(db, ownerId, pago.factura_id)]),
  ]);
  if (!cambio(quitado)) throw new Aviso("cambio_mientras", 409);
  return pago.factura_id;
}

// What was invoiced, received and paid in one month, written as 2026-01.
export const sumarMes = (db, ownerId, mes) =>
  db
    .prepare(
      `SELECT
         COALESCE((SELECT SUM(total_centavos) FROM facturas WHERE owner_id = ?1 AND estado = 'aprobada' AND substr(emision, 1, 7) = ?2), 0) AS facturado,
         COALESCE((SELECT SUM(importe_centavos) FROM pagos WHERE owner_id = ?1 AND estado = 'confirmado' AND substr(fecha, 1, 7) = ?2), 0) AS recibido,
         COALESCE((SELECT SUM(importe_centavos) FROM cuentas_pagadas WHERE owner_id = ?1 AND substr(fecha, 1, 7) = ?2), 0) AS pagado`,
    )
    .bind(ownerId, mes)
    .first();
