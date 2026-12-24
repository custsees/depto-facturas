import { aCentavos, esFecha, siguienteFecha, sumarDias } from "../dinero.js";
import { AYUDANTE_ID, guardarAyudante } from "./ayudantes.js";
import { Aviso, anotar, cambio, claveDe, limpiar } from "./comun.js";

export const DIAS = 30;
export const REPITE = ["no", "semana", "quincena", "mes"];

export async function listarCuentas(db, ownerId) {
  const { results } = await db
    .prepare("SELECT * FROM cuentas WHERE owner_id = ? AND estado = 'pendiente' ORDER BY vence, cuenta_id")
    .bind(ownerId)
    .all();
  return results;
}

export async function agregarCuenta(db, ownerId, datos, { clave = null, ejemplo = 0 } = {}) {
  const nombre = limpiar(datos.nombre, 80);
  const importe = aCentavos(datos.importe);
  if (!nombre) throw new Aviso("falta_cuenta");
  if (!importe) throw new Aviso("monto_invalido");
  if (!esFecha(datos.vence)) throw new Aviso("fecha_invalida");
  if (!REPITE.includes(datos.repite)) throw new Aviso("repite_invalido");
  const ayudante = limpiar(datos.ayudante, 80);
  await db.batch([
    ...(ayudante ? [guardarAyudante(db, ownerId, ayudante, ejemplo)] : []),
    db
      .prepare(
        `INSERT INTO cuentas (owner_id, cuenta_id, nombre, vence, dia, importe_centavos, repite, clave, es_ejemplo, ayudante_id)
         VALUES (?1, (SELECT COALESCE(MAX(cuenta_id), 0) + 1 FROM cuentas WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7, ?8, ${AYUDANTE_ID(9)})
         ON CONFLICT (owner_id, clave) DO NOTHING`,
      )
      .bind(ownerId, nombre, datos.vence, Number(datos.vence.slice(8)), importe, datos.repite, clave, ejemplo, claveDe(ayudante)),
    anotar(db, ownerId, { quien: "persona", accion: "cuenta_agregada", despues: `${nombre} · ${importe}`, ejemplo }),
  ]);
}

const cuentaDe = async (db, ownerId, cuentaId) => {
  const cuenta = await db.prepare("SELECT * FROM cuentas WHERE owner_id = ? AND cuenta_id = ?").bind(ownerId, cuentaId).first();
  if (!cuenta) throw new Aviso("cuenta_no_existe", 404);
  return cuenta;
};

// "vence" is the date the person saw, so pressing the button twice pays one occurrence, not two.
export async function pagarCuenta(db, ownerId, cuentaId, vence, hoy) {
  const cuenta = await cuentaDe(db, ownerId, cuentaId);
  const siguiente = siguienteFecha(cuenta.vence, cuenta.repite, cuenta.dia);
  const [pagada] = await db.batch([
    db
      .prepare("UPDATE cuentas SET vence = ?, estado = ? WHERE owner_id = ? AND cuenta_id = ? AND vence = ? AND estado = 'pendiente'")
      .bind(siguiente ?? vence, siguiente ? "pendiente" : "pagada", ownerId, cuentaId, vence),
    anotar(db, ownerId, { quien: "persona", accion: "cuenta_pagada", despues: `${cuenta.nombre} · ${cuenta.importe_centavos}`, ejemplo: cuenta.es_ejemplo }),
    db
      .prepare(
        `INSERT INTO cuentas_pagadas (owner_id, cuenta_id, vence, fecha, importe_centavos, creado)
         SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0`,
      )
      .bind(ownerId, cuentaId, vence, hoy, cuenta.importe_centavos, new Date().toISOString()),
  ]);
  if (!cambio(pagada)) throw new Aviso("cambio_mientras", 409);
}

export async function quitarCuenta(db, ownerId, cuentaId) {
  const cuenta = await cuentaDe(db, ownerId, cuentaId);
  const [quitada] = await db.batch([
    db.prepare("UPDATE cuentas SET estado = 'quitada' WHERE owner_id = ? AND cuenta_id = ? AND estado = 'pendiente'").bind(ownerId, cuentaId),
    anotar(db, ownerId, { quien: "persona", accion: "cuenta_quitada", antes: `${cuenta.nombre} · ${cuenta.importe_centavos}`, ejemplo: cuenta.es_ejemplo }),
  ]);
  if (!cambio(quitada)) throw new Aviso("cambio_mientras", 409);
}

// Today's money: the balance the person typed, plus what was recorded as paid in or out since then, and without
// what was set aside for taxes.
export async function saldoDeHoy(db, ownerId, negocio) {
  const fila = await db
    .prepare(
      `SELECT
         COALESCE((SELECT SUM(importe_centavos) FROM pagos WHERE owner_id = ?1 AND estado = 'confirmado'
           AND (fecha > ?2 OR (fecha = ?2 AND creado > ?3))), 0)
         - COALESCE((SELECT SUM(importe_centavos) FROM cuentas_pagadas WHERE owner_id = ?1
           AND (fecha > ?2 OR (fecha = ?2 AND creado > ?3))), 0)
         - COALESCE((SELECT SUM(importe_centavos) FROM apartados WHERE owner_id = ?1 AND tipo = 'apartado' AND estado = 'bien'
           AND (fecha > ?2 OR (fecha = ?2 AND creado > ?3))), 0) AS desde`,
    )
    .bind(ownerId, negocio.saldo_fecha, negocio.saldo_en)
    .first();
  return negocio.saldo_centavos + fila.desde;
}

// The 30 days start today. Overdue invoices stay out of the projection, because nobody knows when they
// will be paid. Overdue bills count today, because they are still owed.
export function proyectar({ hoy, saldo, facturas, cuentas }) {
  const fin = sumarDias(hoy, DIAS - 1);
  const eventos = [];
  let vencido = 0;
  for (const f of facturas) {
    if (f.estado !== "aprobada" || f.saldo <= 0) continue;
    if (f.vence < hoy) vencido += f.saldo;
    else if (f.vence <= fin) eventos.push({ fecha: f.vence, tipo: "entra", nombre: f.cliente, codigo: f.codigo, factura_id: f.factura_id, importe: f.saldo });
  }
  for (const c of cuentas) {
    let vence = c.vence;
    while (vence && vence <= fin) {
      eventos.push({ fecha: vence < hoy ? hoy : vence, tipo: "sale", nombre: c.nombre, importe: c.importe_centavos, atrasada: vence < hoy });
      vence = siguienteFecha(vence, c.repite, c.dia);
    }
  }
  eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.tipo.localeCompare(b.tipo));
  const suma = (tipo) => eventos.filter((e) => e.tipo === tipo).reduce((total, e) => total + e.importe, 0);

  let actual = saldo;
  const dias = [];
  for (let i = 0; i < DIAS; i += 1) {
    const fecha = sumarDias(hoy, i);
    for (const e of eventos) if (e.fecha === fecha) actual += e.tipo === "entra" ? e.importe : -e.importe;
    dias.push({ fecha, saldo: actual });
  }
  const minimo = dias.reduce((menor, d) => (d.saldo < menor.saldo ? d : menor));
  const falta = dias.find((d) => d.saldo < 0)?.fecha ?? null;
  return { hoy, fin, saldo, falta, entra: suma("entra"), sale: suma("sale"), final: actual, minimo, vencido, eventos, dias };
}
