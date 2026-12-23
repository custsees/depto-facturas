import { Aviso, anotar, cambio } from "./comun.js";

export const MAX_RECORDATORIO = 900;

// Only an approved invoice with money still owed can have a reminder. A paid one never gets it.
const SE_DEBE = `EXISTS (SELECT 1 FROM facturas f WHERE f.owner_id = ?1 AND f.factura_id = ?2 AND f.estado = 'aprobada'
  AND f.total_centavos > COALESCE((SELECT SUM(p.importe_centavos) FROM pagos p
    WHERE p.owner_id = f.owner_id AND p.factura_id = f.factura_id AND p.estado = 'confirmado'), 0))`;

function revisar(texto) {
  const limpio = String(texto ?? "").replace(/\r\n/g, "\n").trim();
  if (!limpio || limpio.length > MAX_RECORDATORIO) throw new Aviso("recordatorio_largo");
  return limpio;
}

// One reminder at a time waits per invoice; saving again replaces it.
export async function guardarRecordatorio(db, ownerId, facturaId, texto, quien) {
  const [guardado] = await db.batch([
    db
      .prepare(
        `INSERT INTO recordatorios (owner_id, recordatorio_id, factura_id, texto, creado_por, creado)
         SELECT ?1, (SELECT COALESCE(MAX(recordatorio_id), 0) + 1 FROM recordatorios WHERE owner_id = ?1), ?2, ?3, ?4, ?5
         WHERE ${SE_DEBE}
         ON CONFLICT (owner_id, factura_id) WHERE estado = 'pendiente'
         DO UPDATE SET texto = excluded.texto, creado_por = excluded.creado_por, creado = excluded.creado, version = version + 1`,
      )
      .bind(ownerId, facturaId, revisar(texto), quien, new Date().toISOString()),
    anotar(db, ownerId, { quien, accion: "recordatorio_guardado", factura: facturaId }),
  ]);
  if (!cambio(guardado)) throw new Aviso("nada_que_cobrar", 409);
}

async function mover(db, ownerId, recordatorioId, { de, a, accion, version = null, texto = null, exigeDeuda = false }) {
  const fila = await db
    .prepare("SELECT factura_id FROM recordatorios WHERE owner_id = ? AND recordatorio_id = ?")
    .bind(ownerId, recordatorioId)
    .first();
  if (!fila) throw new Aviso("recordatorio_no_existe", 404);
  const [movido] = await db.batch([
    db
      .prepare(
        `UPDATE recordatorios SET estado = ?4, texto = COALESCE(?7, texto), version = version + 1
         WHERE owner_id = ?1 AND factura_id = ?2 AND recordatorio_id = ?3 AND estado = ?5 AND (?6 IS NULL OR version = ?6)
         ${exigeDeuda ? `AND ${SE_DEBE}` : ""}`,
      )
      .bind(ownerId, fila.factura_id, recordatorioId, a, de, version, texto),
    anotar(db, ownerId, { quien: "persona", accion, factura: fila.factura_id, antes: de, despues: a }),
  ]);
  if (!cambio(movido)) throw new Aviso("cambio_mientras", 409);
  return fila.factura_id;
}

// The person approves the text exactly as it was on their screen, with their own edits.
export const aprobarRecordatorio = (db, ownerId, id, version, texto) =>
  mover(db, ownerId, id, { de: "pendiente", a: "aprobado", accion: "recordatorio_aprobado", version, texto: revisar(texto), exigeDeuda: true });
export const rechazarRecordatorio = (db, ownerId, id) =>
  mover(db, ownerId, id, { de: "pendiente", a: "rechazado", accion: "recordatorio_rechazado" });
export const marcarEnviado = (db, ownerId, id) =>
  mover(db, ownerId, id, { de: "aprobado", a: "enviado", accion: "recordatorio_enviado" });
