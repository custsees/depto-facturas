// Estimates: a price the customer has not accepted yet. An accepted one becomes an invoice with the same lines.
import { sumarDias } from "../dinero.js";
import { Aviso, ULTIMA, anotar, cambio } from "./comun.js";
import { DE_JSON, aprobarFactura, guardarCliente, lineasJson, revisarDocumento } from "./facturas.js";

// How many days a price holds if nobody says otherwise, and when to ask a customer who hasn't answered.
export const DIAS_VALE = 30;
export const DIAS_SIN_RESPUESTA = 5;

export const codigoEstimado = (e) => {
  if (e.numero == null) return `BE-${e.estimado_id}`;
  return `${e.es_ejemplo ? "EJ-" : ""}E-${String(e.numero).padStart(3, "0")}`;
};

// An estimate whose invoice was discarded or voided is accepted again, so another invoice can be made.
export function situacionEstimado(e, hoy) {
  if (e.estado === "facturado" && ["descartada", "anulada"].includes(e.factura_estado)) return "aceptado";
  return e.estado === "aprobado" && e.vence < hoy ? "vencido" : e.estado;
}

// The customer must be of the same kind, real or example. If an earlier version of the office removed the
// examples without knowing about estimates, the ones left behind don't show up under another customer.
const SELECCION = `
  SELECT e.*, c.nombre AS cliente, c.idioma AS cliente_idioma, c.telefono, c.correo, f.estado AS factura_estado, f.numero AS factura_numero
  FROM estimados e JOIN clientes c ON c.owner_id = e.owner_id AND c.cliente_id = e.cliente_id AND c.es_ejemplo = e.es_ejemplo
  LEFT JOIN facturas f ON f.owner_id = e.owner_id AND f.factura_id = e.factura_id
  WHERE e.owner_id = ?`;
const completar = (hoy) => (e) => ({ ...e, codigo: codigoEstimado(e), situacion: situacionEstimado(e, hoy) });

export async function listarEstimados(db, ownerId, hoy) {
  const { results } = await db.prepare(`${SELECCION} ORDER BY e.emision DESC, e.estimado_id DESC`).bind(ownerId).all();
  return results.map(completar(hoy));
}

export async function leerEstimado(db, ownerId, id, hoy) {
  const fila = await db.prepare(`${SELECCION} AND e.estimado_id = ?`).bind(ownerId, id).first();
  if (!fila) throw new Aviso("estimado_no_existe", 404);
  const { results } = await db.prepare("SELECT * FROM partidas_estimado WHERE owner_id = ? AND estimado_id = ? ORDER BY linea").bind(ownerId, id).all();
  return { ...completar(hoy)(fila), partidas: results };
}

// Accepts the codes people see: E-012, EJ-E-002 or BE-7.
export async function buscarEstimado(db, ownerId, codigo) {
  const partes = /^(E|EJ-E|BE)-0*(\d{1,7})$/i.exec(String(codigo ?? "").trim());
  const [tipo, numero] = partes ? [partes[1].toUpperCase(), Number(partes[2])] : [];
  const buscar = tipo === "BE" ? ["estimado_id = ? AND numero IS NULL"] : ["numero = ? AND es_ejemplo = ?", tipo === "EJ-E" ? 1 : 0];
  const fila = partes && (await db.prepare(`SELECT estimado_id FROM estimados WHERE owner_id = ? AND ${buscar[0]}`).bind(ownerId, numero, ...buscar.slice(1)).first());
  if (!fila) throw new Aviso("estimado_no_existe", 404);
  return fila.estimado_id;
}

const resumen = (e) => `${e.cliente} · ${e.total ?? e.total_centavos}`;
const COLUMNAS_PARTIDA =
  "INSERT INTO partidas_estimado (owner_id, estimado_id, linea, descripcion, cantidad_centesimas, precio_centavos, importe_centavos)";
const clienteEsEjemplo = async (db, ownerId, clave, ejemplo) =>
  (await db.prepare("SELECT es_ejemplo FROM clientes WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first())?.es_ejemplo ?? ejemplo;

export async function crearEstimado(db, ownerId, datos, quien, { clave = null, ejemplo = 0 } = {}) {
  const d = revisarDocumento(datos);
  if (clave) {
    const previo = await db.prepare("SELECT estimado_id FROM estimados WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first();
    if (previo) return previo.estimado_id;
  }
  const esEjemplo = await clienteEsEjemplo(db, ownerId, d.clave, ejemplo);
  const resultados = await db.batch([
    guardarCliente(db, ownerId, d, ejemplo),
    db
      .prepare(
        `INSERT INTO estimados (owner_id, estimado_id, cliente_id, emision, vence, impuesto_pb, subtotal_centavos, impuesto_centavos,
           total_centavos, deposito_centavos, nota, creado_por, creado, clave, es_ejemplo)
         SELECT ?1, (SELECT COALESCE(MAX(estimado_id), 0) + 1 FROM estimados WHERE owner_id = ?1), c.cliente_id,
           ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, c.es_ejemplo
         FROM clientes c WHERE c.owner_id = ?1 AND c.clave = ?13
         RETURNING estimado_id`,
      )
      .bind(ownerId, d.emision, d.vence, d.impuestoPb, d.subtotal, d.impuesto, d.total, d.deposito, d.nota, quien, new Date().toISOString(), clave, d.clave),
    db
      .prepare(`${COLUMNAS_PARTIDA} SELECT ?, (SELECT MAX(estimado_id) FROM estimados WHERE owner_id = ?), ${DE_JSON}`)
      .bind(ownerId, ownerId, lineasJson(d.lineas)),
    anotar(db, ownerId, { quien, accion: "estimado_creado", despues: resumen(d), ejemplo: esEjemplo }),
  ]);
  return resultados[1].results[0].estimado_id;
}

// A customer often asks for changes, so the person can also reopen one already sent or refused. It goes back to
// draft and keeps its number, unless it moves between a real customer and an example one. The assistants only change drafts nobody has approved.
export const SE_EDITA = { persona: ["borrador", "aprobado", "rechazado"], asistente: ["borrador"] };
export async function editarEstimado(db, ownerId, id, version, datos, quien, hoy) {
  const d = revisarDocumento(datos);
  const antes = await leerEstimado(db, ownerId, id, hoy);
  if (!SE_EDITA[quien].includes(antes.estado) || (quien === "asistente" && antes.numero !== null)) throw new Aviso("estimado_cerrado", 409);
  const resultados = await db.batch([
    guardarCliente(db, ownerId, d, 0),
    db
      .prepare(
        `UPDATE estimados SET estado = 'borrador', emision = ?, vence = ?, impuesto_pb = ?, subtotal_centavos = ?, impuesto_centavos = ?,
           total_centavos = ?, deposito_centavos = ?, nota = ?, version = version + 1,
           (cliente_id, es_ejemplo, numero) = (SELECT c.cliente_id, c.es_ejemplo, CASE WHEN c.es_ejemplo = estimados.es_ejemplo THEN estimados.numero END
             FROM clientes c WHERE c.owner_id = estimados.owner_id AND c.clave = ?)
         WHERE owner_id = ? AND estimado_id = ? AND estado = ? AND version = ?`,
      )
      .bind(d.emision, d.vence, d.impuestoPb, d.subtotal, d.impuesto, d.total, d.deposito, d.nota, d.clave, ownerId, id, antes.estado, version),
    // Each step runs only if the one before it changed something, so a refused edit leaves the lines alone.
    db.prepare("DELETE FROM partidas_estimado WHERE owner_id = ? AND estimado_id = ? AND changes() > 0").bind(ownerId, id),
    db.prepare(`${COLUMNAS_PARTIDA} SELECT ?, ?, ${DE_JSON} WHERE changes() > 0`).bind(ownerId, id, lineasJson(d.lineas)),
    anotar(db, ownerId, { quien, accion: "estimado_editado", despues: resumen(d), ejemplo: antes.es_ejemplo }),
  ]);
  if (!cambio(resultados[1])) throw new Aviso("cambio_mientras", 409);
}

// Approving gives it its number the first time. Real and example estimates are counted apart.
export async function aprobarEstimado(db, ownerId, id, version, hoy) {
  const e = await leerEstimado(db, ownerId, id, hoy);
  const [aprobado] = await db.batch([
    db
      .prepare(
        `UPDATE estimados SET estado = 'aprobado', version = version + 1, numero = COALESCE(numero,
           (SELECT COALESCE(MAX(o.numero), 0) + 1 FROM estimados o WHERE o.owner_id = estimados.owner_id AND o.es_ejemplo = estimados.es_ejemplo))
         WHERE owner_id = ? AND estimado_id = ? AND estado = 'borrador' AND version = ?`,
      )
      .bind(ownerId, id, version),
    anotar(db, ownerId, { quien: "persona", accion: "estimado_aprobado", despues: resumen(e), ejemplo: e.es_ejemplo }),
  ]);
  if (!cambio(aprobado)) throw new Aviso("cambio_mientras", 409);
}

const PASOS = { aceptado: ["aprobado"], rechazado: ["aprobado", "aceptado"], descartado: ["borrador"] };
// What the customer answered, or a draft that isn't needed.
export async function moverEstimado(db, ownerId, id, version, a, hoy) {
  const e = await leerEstimado(db, ownerId, id, hoy);
  if (!PASOS[a].includes(e.estado)) throw new Aviso("cambio_mientras", 409);
  const [movido] = await db.batch([
    db
      .prepare("UPDATE estimados SET estado = ?, version = version + 1 WHERE owner_id = ? AND estimado_id = ? AND estado = ? AND version = ?")
      .bind(a, ownerId, id, e.estado, version),
    anotar(db, ownerId, { quien: "persona", accion: `estimado_${a}`, despues: resumen(e), ejemplo: e.es_ejemplo }),
  ]);
  if (!cambio(movido)) throw new Aviso("cambio_mientras", 409);
}

// Copies the estimate into an invoice dated today. With "aprobar" the invoice is ready to send; without it, it stays
// as a draft to change something first. The conditions live in the statement, so two clicks make one invoice.
export async function facturarEstimado(db, ownerId, id, version, { hoy, dias, aprobar }) {
  const e = await leerEstimado(db, ownerId, id, hoy);
  const [nueva] = await db.batch([
    db
      .prepare(
        `INSERT INTO facturas (owner_id, factura_id, cliente_id, emision, vence, impuesto_pb, subtotal_centavos, impuesto_centavos,
           total_centavos, deposito_centavos, nota, creado_por, creado, es_ejemplo)
         SELECT ?1, (SELECT COALESCE(MAX(factura_id), 0) + 1 FROM facturas WHERE owner_id = ?1), e.cliente_id, ?4, ?5, e.impuesto_pb,
           e.subtotal_centavos, e.impuesto_centavos, e.total_centavos, e.deposito_centavos, e.nota, 'persona', ?6, e.es_ejemplo
         FROM estimados e WHERE e.owner_id = ?1 AND e.estimado_id = ?2 AND e.version = ?3
           AND (e.estado IN ('aprobado', 'aceptado') OR (e.estado = 'facturado' AND EXISTS (SELECT 1 FROM facturas f
             WHERE f.owner_id = ?1 AND f.factura_id = e.factura_id AND f.estado IN ('descartada', 'anulada'))))
         RETURNING factura_id`,
      )
      .bind(ownerId, id, version, hoy, sumarDias(hoy, dias), new Date().toISOString()),
    db
      .prepare(
        `INSERT INTO partidas (owner_id, factura_id, linea, descripcion, cantidad_centesimas, precio_centavos, importe_centavos)
         SELECT owner_id, (SELECT MAX(factura_id) FROM facturas WHERE owner_id = ?1), linea, descripcion, cantidad_centesimas, precio_centavos, importe_centavos
         FROM partidas_estimado WHERE owner_id = ?1 AND estimado_id = ?2 AND changes() > 0`,
      )
      .bind(ownerId, id),
    db
      .prepare(
        `UPDATE estimados SET estado = 'facturado', version = version + 1, factura_id = (SELECT MAX(factura_id) FROM facturas WHERE owner_id = ?1)
         WHERE owner_id = ?1 AND estimado_id = ?2 AND changes() > 0`,
      )
      .bind(ownerId, id),
    anotar(db, ownerId, { quien: "persona", accion: "estimado_facturado", factura: ULTIMA, ejemplo: e.es_ejemplo }),
  ]);
  const facturaId = nueva.results[0]?.factura_id;
  if (!facturaId) throw new Aviso("cambio_mientras", 409);
  if (aprobar) await aprobarFactura(db, ownerId, facturaId, 1);
  return facturaId;
}
