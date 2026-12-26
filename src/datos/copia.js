// A full copy of one owner's records, and the way back into an empty department.
import { calcular } from "../dinero.js";
import { tablasPropias } from "../personalizar.js";
import { Aviso } from "./comun.js";
import { esLogo } from "./marca.js";
import { revisarEnlace } from "./negocio.js";
import { esFuente } from "./tareas.js";

const FORMATO = "depto-facturas";
const COLUMNAS = {
  ...tablasPropias(),
  negocio: ["nombre", "idioma", "zona", "dias_pago", "formas_pago", "impuesto_pb", "primer_numero", "saldo_centavos", "saldo_fecha", "saldo_en", "permiso", "es_ejemplo", "enlace_pago", "oficio"],
  clientes: ["cliente_id", "clave", "nombre", "idioma", "telefono", "correo", "es_ejemplo"],
  facturas: ["factura_id", "numero", "cliente_id", "emision", "vence", "impuesto_pb", "subtotal_centavos", "impuesto_centavos", "total_centavos", "nota", "estado", "version", "creado_por", "creado", "clave", "es_ejemplo", "deposito_centavos"],
  partidas: ["factura_id", "linea", "descripcion", "cantidad_centesimas", "precio_centavos", "importe_centavos"],
  pagos: ["pago_id", "factura_id", "fecha", "importe_centavos", "metodo", "estado", "creado_por", "creado", "clave"],
  recordatorios: ["recordatorio_id", "factura_id", "texto", "estado", "version", "creado_por", "creado"],
  cuentas: ["cuenta_id", "nombre", "vence", "dia", "importe_centavos", "repite", "estado", "clave", "es_ejemplo", "ayudante_id"],
  cuentas_pagadas: ["cuenta_id", "vence", "fecha", "importe_centavos", "creado", "metodo"],
  actividad: ["actividad_id", "cuando", "quien", "accion", "factura_id", "antes", "despues", "es_ejemplo"],
  tareas: ["tarea_id", "area", "texto", "estado", "via", "respuesta", "problema", "falta_permiso", "guardados", "creado", "terminado", "clave", "es_ejemplo", "medio", "fuentes"],
  estimados: ["estimado_id", "numero", "cliente_id", "emision", "vence", "impuesto_pb", "subtotal_centavos", "impuesto_centavos", "total_centavos", "deposito_centavos", "nota", "estado", "version", "factura_id", "creado_por", "creado", "clave", "es_ejemplo"],
  partidas_estimado: ["estimado_id", "linea", "descripcion", "cantidad_centesimas", "precio_centavos", "importe_centavos"],
  logos: ["tipo", "datos"],
  cuentas_propuestas: ["propuesta_id", "nombre", "importe_centavos", "vence", "repite", "pagada", "estado", "creado_por", "creado", "es_ejemplo", "ayudante"],
  reglas_apartado: ["desde", "porcentaje_pb", "es_ejemplo"],
  apartados: ["apartado_id", "tipo", "fecha", "importe_centavos", "nota", "estado", "creado", "clave", "es_ejemplo"],
  ayudantes: ["ayudante_id", "clave", "nombre", "w9", "es_ejemplo"],
  servicios: ["servicio_id", "clave", "es", "en", "precio_centavos", "es_ejemplo"],
  mensajes: ["mensaje_id", "clave", "titulo_es", "titulo_en", "es", "en", "es_ejemplo"],
  ideas: ["idea_id", "tipo", "de", "antes", "fecha", "cuando", "estado", "es_ejemplo"],
};
// Copies made before a table or a column existed don't have it.
const TABLAS_NUEVAS = [
  "tareas", "estimados", "partidas_estimado", "logos", "cuentas_propuestas", "reglas_apartado", "apartados", "ayudantes", "servicios", "mensajes", "ideas", ...Object.keys(tablasPropias()),
];
const COLUMNAS_NUEVAS = {
  negocio: { enlace_pago: "", oficio: "" }, facturas: { deposito_centavos: 0 }, tareas: { medio: "", fuentes: "[]" },
  cuentas: { ayudante_id: null }, cuentas_pagadas: { metodo: "" }, cuentas_propuestas: { ayudante: "" },
};
const TABLAS = Object.keys(COLUMNAS);
export const MAX_COPIA = 20_000_000;

export async function exportar(db, ownerId) {
  const resultados = await db.batch(
    TABLAS.map((tabla) => db.prepare(`SELECT ${COLUMNAS[tabla].join(", ")} FROM ${tabla} WHERE owner_id = ?`).bind(ownerId)),
  );
  const tablas = Object.fromEntries(TABLAS.map((tabla, i) => [tabla, resultados[i].results]));
  return { formato: FORMATO, version: 1, creado: new Date().toISOString(), tablas };
}

function revisar(copia) {
  const malo = () => new Aviso("copia_invalida");
  if (copia?.formato !== FORMATO || copia.version !== 1 || typeof copia.tablas !== "object" || !copia.tablas) throw malo();
  for (const tabla of TABLAS_NUEVAS) copia.tablas[tabla] ??= [];
  for (const tabla of TABLAS) {
    const filas = copia.tablas[tabla];
    if (!Array.isArray(filas)) throw malo();
    if (COLUMNAS_NUEVAS[tabla]) copia.tablas[tabla] = filas.map((fila) => ({ ...COLUMNAS_NUEVAS[tabla], ...fila }));
    for (const fila of copia.tablas[tabla]) {
      if (!fila || COLUMNAS[tabla].some((c) => !["string", "number"].includes(typeof fila[c]) && fila[c] !== null)) throw malo();
      for (const [c, valor] of Object.entries(fila)) if (/_centavos$|_id$/.test(c) && valor !== null && !Number.isInteger(valor)) throw malo();
    }
  }
  const { negocio, facturas, partidas, pagos, estimados, partidas_estimado: partidasEstimado, logos } = copia.tablas;
  if (negocio.length !== 1 || logos.length > 1 || !logos.every(esLogo)) throw malo();
  try {
    if (revisarEnlace(negocio[0].enlace_pago) !== negocio[0].enlace_pago) throw malo();
  } catch {
    throw malo();
  }
  for (const { guardados, fuentes } of copia.tablas.tareas) {
    try {
      if (!JSON.parse(guardados).every((g) => Number.isInteger(g.factura_id ?? g.estimado_id)) || !JSON.parse(fuentes).every(esFuente)) throw malo();
    } catch {
      throw malo();
    }
  }
  for (const { de, tipo } of copia.tablas.ideas) {
    try {
      if (typeof tipo !== "string" || !JSON.parse(de).every(Number.isInteger)) throw malo();
    } catch {
      throw malo();
    }
  }
  // The file could have been edited by hand, so the totals must still add up.
  const suma = (d, partidas) => calcular(partidas.map((p) => ({ cantidad: p.cantidad_centesimas, precio: p.precio_centavos })), d.impuesto_pb).total === d.total_centavos;
  const conDeposito = (d) => d.deposito_centavos >= 0 && d.deposito_centavos <= d.total_centavos;
  for (const e of estimados) if (!conDeposito(e) || !suma(e, partidasEstimado.filter((p) => p.estimado_id === e.estimado_id))) throw malo();
  for (const f of facturas) {
    const pagado = pagos.filter((p) => p.factura_id === f.factura_id && p.estado === "confirmado").reduce((s, p) => s + p.importe_centavos, 0);
    if (!conDeposito(f) || !suma(f, partidas.filter((p) => p.factura_id === f.factura_id)) || pagado > f.total_centavos) throw malo();
  }
}

export async function restaurar(db, ownerId, texto) {
  let copia;
  try {
    copia = JSON.parse(texto);
  } catch {
    throw new Aviso("copia_invalida");
  }
  revisar(copia);
  if (await db.prepare("SELECT 1 FROM negocio WHERE owner_id = ?").bind(ownerId).first()) throw new Aviso("copia_no_vacio", 409);
  const consultas = [];
  for (const tabla of TABLAS) {
    const columnas = COLUMNAS[tabla];
    const insertar = `INSERT INTO ${tabla} (owner_id, ${columnas.join(", ")}) SELECT ?, ${columnas.map((c) => `j.value ->> '$.${c}'`).join(", ")} FROM json_each(?) j`;
    for (let i = 0; i < copia.tablas[tabla].length; i += 500) {
      consultas.push(db.prepare(insertar).bind(ownerId, JSON.stringify(copia.tablas[tabla].slice(i, i + 500))));
    }
  }
  try {
    await db.batch(consultas);
  } catch (error) {
    if (/constraint/i.test(String(error?.message))) throw new Aviso("copia_invalida");
    throw error;
  }
}
