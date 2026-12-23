// A problem the person can fix. The code is translated in textos.js.
export class Aviso extends Error {
  constructor(codigo, status = 400) {
    super(codigo);
    this.codigo = codigo;
    this.status = status;
  }
}

export const limpiar = (valor, maximo) => {
  const texto = String(valor ?? "").replace(/\s+/g, " ").trim();
  if (texto.length > maximo) throw new Aviso("texto_largo");
  return texto;
};

export const claveDe = (nombre) => nombre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Writes the activity line only if the statement just before it in the same batch changed something.
// ULTIMA stands for the invoice created earlier in that batch, whose id is not known yet.
export const ULTIMA = -1;
export function anotar(db, ownerId, { quien, accion, factura = null, antes = "", despues = "", ejemplo = 0 }) {
  return db
    .prepare(
      `INSERT INTO actividad (owner_id, actividad_id, cuando, quien, accion, factura_id, antes, despues, es_ejemplo)
       SELECT ?1, (SELECT COALESCE(MAX(actividad_id), 0) + 1 FROM actividad WHERE owner_id = ?1), ?2, ?3, ?4, f.id, ?6, ?7,
         COALESCE((SELECT es_ejemplo FROM facturas WHERE owner_id = ?1 AND factura_id = f.id), ?8)
       FROM (SELECT CASE WHEN ?5 = ${ULTIMA} THEN (SELECT MAX(factura_id) FROM facturas WHERE owner_id = ?1) ELSE ?5 END AS id) f
       WHERE changes() > 0`,
    )
    .bind(ownerId, new Date().toISOString(), quien, accion, factura, antes, despues, ejemplo);
}

export const cambio = (resultado) => resultado.meta.changes > 0;

export async function leerActividad(db, ownerId, limite = 40) {
  const { results } = await db
    .prepare(
      `SELECT a.*, f.numero, f.estado, f.es_ejemplo AS f_ejemplo FROM actividad a
       LEFT JOIN facturas f ON f.owner_id = a.owner_id AND f.factura_id = a.factura_id
       WHERE a.owner_id = ? ORDER BY a.actividad_id DESC LIMIT ?`,
    )
    .bind(ownerId, limite)
    .all();
  return results;
}
