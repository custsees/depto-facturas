import { MAX_CENTAVOS, aCentavos, aDeposito, calcular, esFecha } from "../dinero.js";
import { Aviso, ULTIMA, anotar, cambio, claveDe, limpiar } from "./comun.js";

export const codigoDe = (f) => {
  if (f.numero == null) return `B-${f.factura_id}`;
  return `${(f.f_ejemplo ?? f.es_ejemplo) ? "EJ" : "F"}-${String(f.numero).padStart(3, "0")}`;
};

// What a person reads: it depends on the payments and on today's date, so it is never stored.
export function situacion(f, hoy) {
  if (f.estado !== "aprobada") return f.estado;
  if (f.saldo <= 0) return "pagada";
  if (f.vence < hoy) return "vencida";
  return f.pagado > 0 ? "parcial" : "pendiente";
}

const SELECCION = `
  SELECT f.*, c.nombre AS cliente, c.idioma AS cliente_idioma, c.telefono, c.correo,
    COALESCE((SELECT SUM(p.importe_centavos) FROM pagos p
      WHERE p.owner_id = f.owner_id AND p.factura_id = f.factura_id AND p.estado = 'confirmado'), 0) AS pagado
  FROM facturas f JOIN clientes c ON c.owner_id = f.owner_id AND c.cliente_id = f.cliente_id
  WHERE f.owner_id = ?`;

// "falta_deposito" is what is still missing of the deposit: any payment counts toward it.
const completar = (hoy) => (f) => {
  const conSaldo = { ...f, saldo: f.total_centavos - f.pagado, falta_deposito: Math.max(0, f.deposito_centavos - f.pagado) };
  return { ...conSaldo, codigo: codigoDe(f), situacion: situacion(conSaldo, hoy) };
};

export async function listarFacturas(db, ownerId, hoy) {
  const { results } = await db.prepare(`${SELECCION} ORDER BY f.vence, f.factura_id`).bind(ownerId).all();
  return results.map(completar(hoy));
}

export async function leerFactura(db, ownerId, facturaId, hoy) {
  const fila = await db.prepare(`${SELECCION} AND f.factura_id = ?`).bind(ownerId, facturaId).first();
  if (!fila) throw new Aviso("factura_no_existe", 404);
  const leer = (sql) => db.prepare(sql).bind(ownerId, facturaId);
  const [partidas, pagos, recordatorios, estimado] = await db.batch([
    leer("SELECT * FROM partidas WHERE owner_id = ? AND factura_id = ? ORDER BY linea"),
    leer("SELECT * FROM pagos WHERE owner_id = ? AND factura_id = ? ORDER BY fecha, pago_id"),
    leer("SELECT * FROM recordatorios WHERE owner_id = ? AND factura_id = ? ORDER BY recordatorio_id DESC"),
    leer("SELECT estimado_id, numero, es_ejemplo FROM estimados WHERE owner_id = ? AND factura_id = ?"),
  ]);
  return { ...completar(hoy)(fila), partidas: partidas.results, pagos: pagos.results, recordatorios: recordatorios.results, estimado: estimado.results[0] };
}

// Accepts the codes people see: F-012, EJ-002 or B-7.
export async function buscarFactura(db, ownerId, codigo) {
  const partes = /^(F|EJ|B)-0*(\d{1,7})$/i.exec(String(codigo ?? "").trim());
  if (!partes) throw new Aviso("factura_no_existe", 404);
  const [, tipo, numero] = partes;
  const fila =
    tipo.toUpperCase() === "B"
      ? await db
          .prepare("SELECT factura_id FROM facturas WHERE owner_id = ? AND factura_id = ? AND numero IS NULL")
          .bind(ownerId, Number(numero))
          .first()
      : await db
          .prepare("SELECT factura_id FROM facturas WHERE owner_id = ? AND numero = ? AND es_ejemplo = ?")
          .bind(ownerId, Number(numero), tipo.toUpperCase() === "EJ" ? 1 : 0)
          .first();
  if (!fila) throw new Aviso("factura_no_existe", 404);
  return fila.factura_id;
}

export async function listarClientes(db, ownerId) {
  const { results } = await db.prepare("SELECT * FROM clientes WHERE owner_id = ? ORDER BY nombre").bind(ownerId).all();
  return results;
}

// Invoices and estimates ask for the same things. In an estimate "vence" is the last day the price holds.
export function revisarDocumento(datos) {
  const cliente = limpiar(datos.cliente, 80);
  if (!cliente) throw new Aviso("falta_cliente");
  if (!esFecha(datos.emision) || !esFecha(datos.vence)) throw new Aviso("fecha_invalida");
  if (datos.vence < datos.emision) throw new Aviso("vence_antes");
  const impuestoPb = aCentavos(datos.impuesto || "0");
  if (impuestoPb === null || impuestoPb > 3000) throw new Aviso("impuesto_invalido");
  const partidas = datos.partidas
    .filter((p) => String(p.descripcion ?? "").trim() || String(p.precio ?? "").trim())
    .map((p) => {
      const descripcion = limpiar(p.descripcion, 160);
      const cantidad = aCentavos(p.cantidad || "1");
      const precio = aCentavos(p.precio);
      if (!descripcion) throw new Aviso("falta_descripcion");
      if (!cantidad || cantidad > 1_000_000) throw new Aviso("cantidad_invalida");
      if (precio === null) throw new Aviso("monto_invalido");
      return { descripcion, cantidad, precio };
    });
  if (!partidas.length) throw new Aviso("falta_partida");
  if (partidas.length > 40) throw new Aviso("muchas_partidas");
  const cuentas = calcular(partidas, impuestoPb);
  if (cuentas.total <= 0 || cuentas.total > MAX_CENTAVOS) throw new Aviso("total_invalido");
  const deposito = aDeposito(datos.deposito, cuentas.total);
  if (deposito === null) throw new Aviso("deposito_invalido");
  const telefono = limpiar(datos.telefono, 30);
  const correo = limpiar(datos.correo, 120);
  if (telefono && !/^\+?[\d\s().-]{7,}$/.test(telefono)) throw new Aviso("telefono_invalido");
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Aviso("correo_invalido");
  return {
    cliente, clave: claveDe(cliente), idioma: datos.idioma === "en" ? "en" : datos.idioma === "es" ? "es" : null,
    telefono, correo, emision: datos.emision, vence: datos.vence, impuestoPb, deposito, nota: limpiar(datos.nota, 400), ...cuentas,
  };
}

// A known customer keeps their details unless the form brings new ones.
export const guardarCliente = (db, ownerId, d, ejemplo) =>
  db
    .prepare(
      `INSERT INTO clientes (owner_id, cliente_id, clave, nombre, idioma, telefono, correo, es_ejemplo)
       VALUES (?1, (SELECT COALESCE(MAX(cliente_id), 0) + 1 FROM clientes WHERE owner_id = ?1), ?2, ?3, COALESCE(?4, (SELECT idioma FROM negocio WHERE owner_id = ?1), 'es'), ?5, ?6, ?7)
       ON CONFLICT (owner_id, clave) DO UPDATE SET idioma = COALESCE(?4, idioma),
         telefono = CASE WHEN ?5 = '' THEN telefono ELSE ?5 END, correo = CASE WHEN ?6 = '' THEN correo ELSE ?6 END`,
    )
    .bind(ownerId, d.clave, d.cliente, d.idioma, d.telefono, d.correo, ejemplo);

export const lineasJson = (lineas) =>
  JSON.stringify(lineas.map((p, i) => ({ l: i + 1, d: p.descripcion, c: p.cantidad, p: p.precio, i: p.importe })));

const COLUMNAS_PARTIDA =
  "INSERT INTO partidas (owner_id, factura_id, linea, descripcion, cantidad_centesimas, precio_centavos, importe_centavos)";
export const DE_JSON = "j.value ->> '$.l', j.value ->> '$.d', j.value ->> '$.c', j.value ->> '$.p', j.value ->> '$.i' FROM json_each(?) j";

export async function crearBorrador(db, ownerId, datos, quien, { clave = null, ejemplo = 0 } = {}) {
  const d = revisarDocumento(datos);
  if (clave) {
    const previa = await db.prepare("SELECT factura_id FROM facturas WHERE owner_id = ? AND clave = ?").bind(ownerId, clave).first();
    if (previa) return previa.factura_id;
  }
  const resultados = await db.batch([
    guardarCliente(db, ownerId, d, ejemplo),
    db
      .prepare(
        `INSERT INTO facturas (owner_id, factura_id, cliente_id, emision, vence, impuesto_pb, subtotal_centavos, impuesto_centavos,
           total_centavos, deposito_centavos, nota, creado_por, creado, clave, es_ejemplo)
         SELECT ?1, (SELECT COALESCE(MAX(factura_id), 0) + 1 FROM facturas WHERE owner_id = ?1), c.cliente_id,
           ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, c.es_ejemplo
         FROM clientes c WHERE c.owner_id = ?1 AND c.clave = ?13
         RETURNING factura_id`,
      )
      .bind(ownerId, d.emision, d.vence, d.impuestoPb, d.subtotal, d.impuesto, d.total, d.deposito, d.nota, quien, new Date().toISOString(), clave, d.clave),
    db
      .prepare(`${COLUMNAS_PARTIDA} SELECT ?, (SELECT MAX(factura_id) FROM facturas WHERE owner_id = ?), ${DE_JSON}`)
      .bind(ownerId, ownerId, lineasJson(d.lineas)),
    anotar(db, ownerId, { quien, accion: "factura_creada", factura: ULTIMA, despues: String(d.total) }),
  ]);
  return resultados[1].results[0].factura_id;
}

// The version is the one the person or the agent was looking at. If the draft changed since, nothing is saved.
export async function editarBorrador(db, ownerId, facturaId, version, datos, quien, hoy) {
  const d = revisarDocumento(datos);
  const antes = await leerFactura(db, ownerId, facturaId, hoy);
  if (antes.estado !== "borrador") throw new Aviso("ya_aprobada", 409);
  const resultados = await db.batch([
    guardarCliente(db, ownerId, d, 0),
    db
      .prepare(
        `UPDATE facturas SET emision = ?, vence = ?, impuesto_pb = ?, subtotal_centavos = ?, impuesto_centavos = ?, total_centavos = ?,
           deposito_centavos = ?, nota = ?, version = version + 1,
           cliente_id = (SELECT cliente_id FROM clientes WHERE owner_id = facturas.owner_id AND clave = ?),
           es_ejemplo = (SELECT es_ejemplo FROM clientes WHERE owner_id = facturas.owner_id AND clave = ?)
         WHERE owner_id = ? AND factura_id = ? AND estado = 'borrador' AND version = ?`,
      )
      .bind(d.emision, d.vence, d.impuestoPb, d.subtotal, d.impuesto, d.total, d.deposito, d.nota, d.clave, d.clave, ownerId, facturaId, version),
    // Each step runs only if the one before it changed something, so a refused edit leaves the lines alone.
    db.prepare("DELETE FROM partidas WHERE owner_id = ? AND factura_id = ? AND changes() > 0").bind(ownerId, facturaId),
    db.prepare(`${COLUMNAS_PARTIDA} SELECT ?, ?, ${DE_JSON} WHERE changes() > 0`).bind(ownerId, facturaId, lineasJson(d.lineas)),
    anotar(db, ownerId, { quien, accion: "factura_editada", factura: facturaId, antes: String(antes.total_centavos), despues: String(d.total) }),
  ]);
  if (!cambio(resultados[1])) throw new Aviso("cambio_mientras", 409);
}

// Approving gives the invoice its number. Real and example invoices are counted apart.
export async function aprobarFactura(db, ownerId, facturaId, version) {
  const [aprobada] = await db.batch([
    db
      .prepare(
        `UPDATE facturas SET estado = 'aprobada', version = version + 1, numero = (
           SELECT MAX(COALESCE((SELECT MAX(o.numero) + 1 FROM facturas o WHERE o.owner_id = facturas.owner_id AND o.es_ejemplo = facturas.es_ejemplo), 1),
             CASE WHEN facturas.es_ejemplo = 1 THEN 1 ELSE n.primer_numero END)
           FROM negocio n WHERE n.owner_id = facturas.owner_id)
         WHERE owner_id = ? AND factura_id = ? AND estado = 'borrador' AND version = ?`,
      )
      .bind(ownerId, facturaId, version),
    anotar(db, ownerId, { quien: "persona", accion: "factura_aprobada", factura: facturaId, antes: "borrador", despues: "aprobada" }),
  ]);
  if (!cambio(aprobada)) throw new Aviso("cambio_mientras", 409);
}

export async function descartarFactura(db, ownerId, facturaId, version) {
  const [descartada] = await db.batch([
    db
      .prepare("UPDATE facturas SET estado = 'descartada', version = version + 1 WHERE owner_id = ? AND factura_id = ? AND estado = 'borrador' AND version = ?")
      .bind(ownerId, facturaId, version),
    anotar(db, ownerId, { quien: "persona", accion: "factura_descartada", factura: facturaId, antes: "borrador", despues: "descartada" }),
  ]);
  if (!cambio(descartada)) throw new Aviso("cambio_mientras", 409);
}

// A void invoice keeps its number, so the sequence has no unexplained gaps.
export async function anularFactura(db, ownerId, facturaId) {
  const [anulada] = await db.batch([
    db
      .prepare(
        `UPDATE facturas SET estado = 'anulada', version = version + 1
         WHERE owner_id = ?1 AND factura_id = ?2 AND estado = 'aprobada'
         AND NOT EXISTS (SELECT 1 FROM pagos WHERE owner_id = ?1 AND factura_id = ?2 AND estado = 'confirmado')`,
      )
      .bind(ownerId, facturaId),
    anotar(db, ownerId, { quien: "persona", accion: "factura_anulada", factura: facturaId, antes: "aprobada", despues: "anulada" }),
    db
      .prepare("UPDATE recordatorios SET estado = 'cancelado' WHERE owner_id = ? AND factura_id = ? AND estado IN ('pendiente', 'aprobado') AND changes() > 0")
      .bind(ownerId, facturaId),
    db
      .prepare(
        `UPDATE pagos SET estado = 'rechazado' WHERE owner_id = ?1 AND factura_id = ?2 AND estado = 'propuesto'
         AND (SELECT estado FROM facturas WHERE owner_id = ?1 AND factura_id = ?2) = 'anulada'`,
      )
      .bind(ownerId, facturaId),
  ]);
  if (!cambio(anulada)) throw new Aviso("no_se_anula", 409);
}
