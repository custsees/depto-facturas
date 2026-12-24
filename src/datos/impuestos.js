// The money the owner sets aside for taxes. The site moves nothing and says nothing about what is owed: the owner
// picks the part to set aside, and this keeps the account of it.
import { aCentavos, esFecha, sumarDias } from "../dinero.js";
import { Aviso, anotar, cambio, limpiar } from "./comun.js";

export const MAX_PARTE = 6000;
// What a business paid a helper in one year before the IRS asks for a 1099-NEC. 2026: instructions of December 2026.
// 2027: Rev. Proc. 2026-35, section 3.52. A later year uses the last one known, which can only warn too early.
const UMBRALES = { 2025: 60_000, 2026: 200_000, 2027: 210_000 };
export const umbralDe = (anio) => UMBRALES[anio] ?? (anio > 2027 ? UMBRALES[2027] : UMBRALES[2025]);
// The dates the IRS published for paying during the year (Publication 509). After the last one, the page says nothing.
const FECHAS = ["2027-01-15", "2027-04-15", "2027-06-15", "2027-09-15"];
export const proximasFechas = (hoy) => FECHAS.filter((x) => x >= hoy);
// The 1099-NEC of a year is due on January 31, or on Monday if that is a weekend.
export function limite1099(anio) {
  const dia = `${Number(anio) + 1}-01-31`;
  return sumarDias(dia, { 6: 2, 0: 1 }[new Date(`${dia}T12:00:00Z`).getUTCDay()] ?? 0);
}

export async function leerReglas(db, ownerId) {
  const { results } = await db.prepare("SELECT desde, porcentaje_pb FROM reglas_apartado WHERE owner_id = ? ORDER BY desde").bind(ownerId).all();
  return results;
}

// The sales tax inside a payment. A partial payment carries its share.
export const ventasDe = (p) => Math.round((p.importe_centavos * p.impuesto_centavos) / p.total_centavos);

// What to set aside from one payment: all its sales tax, because it isn't the owner's, and the chosen part of the rest.
export function parteDe(p, reglas) {
  const regla = reglas.findLast((r) => r.desde <= p.fecha);
  if (!regla?.porcentaje_pb) return 0;
  const ventas = ventasDe(p);
  return ventas + Math.round(((p.importe_centavos - ventas) * regla.porcentaje_pb) / 10_000);
}

const POZO = `(SELECT COALESCE(SUM(CASE tipo WHEN 'apartado' THEN importe_centavos ELSE -importe_centavos END), 0)
  FROM apartados WHERE owner_id = ?1 AND estado = 'bien')`;

export async function mirarImpuestos(db, ownerId) {
  const reglas = await leerReglas(db, ownerId);
  const [pagos, registro] = await db.batch([
    db
      .prepare(
        `SELECT p.pago_id, p.fecha, p.importe_centavos, p.factura_id, f.numero, f.es_ejemplo, f.impuesto_centavos, f.total_centavos, c.nombre AS cliente
         FROM pagos p JOIN facturas f ON f.owner_id = p.owner_id AND f.factura_id = p.factura_id
         JOIN clientes c ON c.owner_id = f.owner_id AND c.cliente_id = f.cliente_id
         WHERE p.owner_id = ? AND p.estado = 'confirmado' AND p.fecha >= ? ORDER BY p.fecha DESC, p.pago_id DESC`,
      )
      .bind(ownerId, reglas[0]?.desde ?? "9999"),
    db.prepare("SELECT * FROM apartados WHERE owner_id = ? AND estado = 'bien' ORDER BY fecha DESC, apartado_id DESC").bind(ownerId),
  ]);
  const conParte = pagos.results.map((p) => ({ ...p, parte: parteDe(p, reglas), ventas: ventasDe(p) })).filter((p) => p.parte > 0);
  const suma = (tipo) => registro.results.filter((x) => x.tipo === tipo).reduce((s, x) => s + x.importe_centavos, 0);
  const [apartado, pagado] = [suma("apartado"), suma("pagado")];
  const meta = conParte.reduce((s, p) => s + p.parte, 0);
  return { parte: reglas.at(-1)?.porcentaje_pb ?? 0, pagos: conParte, registro: registro.results, meta, apartado, pagado, pozo: apartado - pagado, falta: Math.max(0, meta - apartado) };
}

// "desde" can be today or January 1. The new part counts from that day on, over whatever was chosen before.
export async function guardarRegla(db, ownerId, { porcentaje, desde }, hoy, ejemplo = 0) {
  const pb = aCentavos(String(porcentaje ?? "").replace(/\s*%\s*$/, ""));
  if (pb === null || pb > MAX_PARTE) throw new Aviso("parte_invalida");
  const dia = desde === "anio" ? `${hoy.slice(0, 4)}-01-01` : hoy;
  await db.batch([
    db.prepare("DELETE FROM reglas_apartado WHERE owner_id = ? AND desde >= ?").bind(ownerId, dia),
    db.prepare("INSERT INTO reglas_apartado (owner_id, desde, porcentaje_pb, es_ejemplo) VALUES (?, ?, ?, ?)").bind(ownerId, dia, pb, ejemplo),
    anotar(db, ownerId, { quien: "persona", accion: "apartado_regla", despues: `${pb / 100}%`, ejemplo }),
  ]);
}

const insertar = (db, ownerId, { tipo, fecha, importe, nota = "", clave, ejemplo }) =>
  db
    .prepare(
      `INSERT INTO apartados (owner_id, apartado_id, tipo, fecha, importe_centavos, nota, creado, clave, es_ejemplo)
       VALUES (?1, (SELECT COALESCE(MAX(apartado_id), 0) + 1 FROM apartados WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (owner_id, clave) DO NOTHING`,
    )
    .bind(ownerId, tipo, fecha, importe, nota, new Date().toISOString(), clave, ejemplo);

export async function anotarApartado(db, ownerId, datos, hoy, { clave = null, ejemplo = 0 } = {}) {
  const importe = aCentavos(datos.importe);
  if (!importe) throw new Aviso("monto_invalido");
  await db.batch([
    insertar(db, ownerId, { tipo: "apartado", fecha: hoy, importe, clave, ejemplo }),
    anotar(db, ownerId, { quien: "persona", accion: "apartado_anotado", despues: String(importe), ejemplo }),
  ]);
}

// Taxes already paid come out of the money set aside. If there wasn't enough, the rest came from the business, so it
// is noted as set aside that same day.
export async function anotarImpuesto(db, ownerId, datos, hoy, { clave = null, ejemplo = 0 } = {}) {
  const importe = aCentavos(datos.importe);
  if (!importe) throw new Aviso("monto_invalido");
  if (!esFecha(datos.fecha) || datos.fecha > hoy) throw new Aviso("fecha_pago");
  const nota = limpiar(datos.nota, 60);
  if (clave && (await db.prepare("SELECT 1 FROM apartados WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first())) return;
  const { pozo } = await db.prepare(`SELECT ${POZO} AS pozo`).bind(ownerId).first();
  await db.batch([
    ...(importe > pozo ? [insertar(db, ownerId, { tipo: "apartado", fecha: datos.fecha, importe: importe - pozo, clave: clave && `${clave}-resto`, ejemplo })] : []),
    insertar(db, ownerId, { tipo: "pagado", fecha: datos.fecha, importe, nota, clave, ejemplo }),
    anotar(db, ownerId, { quien: "persona", accion: "apartado_impuesto", despues: String(importe), ejemplo }),
  ]);
}

export async function quitarApartado(db, ownerId, id) {
  const [quitado] = await db.batch([
    db
      .prepare(`UPDATE apartados SET estado = 'anulado' WHERE owner_id = ?1 AND apartado_id = ?2 AND estado = 'bien' AND (tipo = 'pagado' OR importe_centavos <= ${POZO})`)
      .bind(ownerId, id),
    anotar(db, ownerId, { quien: "persona", accion: "apartado_quitado" }),
  ]);
  if (!cambio(quitado)) throw new Aviso("apartado_usado", 409);
}
