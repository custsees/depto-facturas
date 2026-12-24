// One year of the business in one Excel file, for the accountant. It copies what was recorded and works out nothing
// about taxes.
import { listarAyudantes } from "./datos/ayudantes.js";
import { codigoDe, listarFacturas } from "./datos/facturas.js";
import { umbralDe, ventasDe } from "./datos/impuestos.js";
import { dinero } from "./dinero.js";
import { hacerExcel } from "./excel.js";
import { TEXTOS, fecha } from "./textos.js";

// The years with something recorded, newest first. This year is always there.
export async function aniosConDatos(db, ownerId, hoy) {
  const { results } = await db
    .prepare(
      `SELECT DISTINCT substr(dia, 1, 4) AS anio FROM (
         SELECT fecha AS dia FROM pagos WHERE owner_id = ?1 AND estado = 'confirmado' UNION ALL SELECT fecha FROM cuentas_pagadas WHERE owner_id = ?1
         UNION ALL SELECT emision FROM facturas WHERE owner_id = ?1 AND estado = 'aprobada' UNION ALL SELECT fecha FROM apartados WHERE owner_id = ?1 AND estado = 'bien')`,
    )
    .bind(ownerId)
    .all();
  return [...new Set([hoy.slice(0, 4), ...results.map((x) => x.anio)])].filter((x) => x <= hoy.slice(0, 4)).sort().reverse();
}

export async function juntarAnio(db, ownerId, anio, hoy) {
  const [pagos, gastos, apartados] = await db.batch([
    db
      .prepare(
        `SELECT p.fecha, p.importe_centavos, p.metodo, f.numero, f.factura_id, f.es_ejemplo, f.impuesto_centavos, f.total_centavos, c.nombre AS cliente
         FROM pagos p JOIN facturas f ON f.owner_id = p.owner_id AND f.factura_id = p.factura_id JOIN clientes c ON c.owner_id = f.owner_id AND c.cliente_id = f.cliente_id
         WHERE p.owner_id = ? AND p.estado = 'confirmado' AND substr(p.fecha, 1, 4) = ? ORDER BY p.fecha, p.pago_id`,
      )
      .bind(ownerId, anio),
    db
      .prepare(
        `SELECT p.fecha, p.importe_centavos, p.metodo, c.nombre, a.nombre AS ayudante FROM cuentas_pagadas p JOIN cuentas c ON c.owner_id = p.owner_id AND c.cuenta_id = p.cuenta_id
         LEFT JOIN ayudantes a ON a.owner_id = c.owner_id AND a.ayudante_id = c.ayudante_id WHERE p.owner_id = ? AND substr(p.fecha, 1, 4) = ? ORDER BY p.fecha, p.creado`,
      )
      .bind(ownerId, anio),
    db.prepare("SELECT * FROM apartados WHERE owner_id = ? AND estado = 'bien' AND substr(fecha, 1, 4) = ? ORDER BY fecha, apartado_id").bind(ownerId, anio),
  ]);
  const facturas = (await listarFacturas(db, ownerId, hoy)).filter((f) => f.estado === "aprobada" && f.emision.startsWith(anio)).sort((a, b) => a.numero - b.numero);
  const suma = (lista) => lista.reduce((s, x) => s + x.importe_centavos, 0);
  const deAyudantes = gastos.results.filter((g) => g.ayudante);
  return {
    anio, facturas, pagos: pagos.results.map((p) => ({ ...p, codigo: codigoDe(p), ventas: ventasDe(p) })), gastos: gastos.results, apartados: apartados.results,
    ayudantes: (await listarAyudantes(db, ownerId, anio)).filter((a) => a.total > 0),
    recibido: suma(pagos.results), ventas: pagos.results.reduce((s, p) => s + ventasDe(p), 0), gastado: suma(gastos.results), enAyudantes: suma(deAyudantes),
    apartado: suma(apartados.results.filter((x) => x.tipo === "apartado")), impuestos: suma(apartados.results.filter((x) => x.tipo === "pagado")),
  };
}

export function excelDelAnio(a, { idioma, negocio, hoy }) {
  const t = TEXTOS[idioma];
  const w = t.contador;
  const cuanto = (centavos, negrita) => ({ centavos, negrita });
  const dia = (x) => ({ fecha: x });
  const titulos = (lista) => lista.map((texto) => ({ texto }));
  const metodo = (x) => t.ayudante.metodos[x] ?? x;
  const total = (columnas, valor) => [{ texto: t.total }, ...Array(columnas - 2).fill(""), cuanto(valor, true)];
  const tabla = (nombre, anchos, encabezado, filas, pie) => ({ nombre, anchos, fijo: true, filas: [titulos(encabezado), ...filas, ...(filas.length ? pie : [])] });
  const resumen = [
    [{ texto: `${negocio.nombre} · ${a.anio}` }], [w.hecho(fecha(hoy, idioma))], ...(negocio.es_ejemplo ? [[{ texto: t.ejemploAviso }]] : []), [],
    [w.recibido, cuanto(a.recibido, true)], [w.ventas, cuanto(a.ventas)], [w.gastado, cuanto(a.gastado, true)], [w.enAyudantes, cuanto(a.enAyudantes)],
    [w.diferencia, cuanto(a.recibido - a.gastado, true)], [], [w.apartado, cuanto(a.apartado)], [w.impuestos, cuanto(a.impuestos)], [],
    ...w.notas(dinero(umbralDe(Number(a.anio)), idioma).replace(".00", ""), a.anio).map((texto) => [{ texto, nota: true }]),
  ];
  return hacerExcel([
    { nombre: w.hojas.resumen, anchos: [64, 16], filas: resumen },
    tabla(w.hojas.recibido, [12, 12, 30, 18, 16, 14], [t.fecha, t.factura, t.cliente, t.metodo, w.ventasCorto, t.monto],
      a.pagos.map((p) => [dia(p.fecha), p.codigo, p.cliente, p.metodo, cuanto(p.ventas), cuanto(p.importe_centavos)]), [total(6, a.recibido)]),
    tabla(w.hojas.facturas, [12, 12, 12, 30, 14, 14, 14, 14, 14], [t.factura, t.fecha, t.vence, t.cliente, t.subtotal, t.impuesto, t.total, t.pagado, t.saldo],
      a.facturas.map((f) => [f.codigo, dia(f.emision), dia(f.vence), f.cliente, ...[f.subtotal_centavos, f.impuesto_centavos, f.total_centavos, f.pagado, f.saldo].map((x) => cuanto(x))]), []),
    tabla(w.hojas.gastos, [12, 36, 26, 18, 14], [t.fecha, t.concepto, t.ayudante.uno, w.comoPago, t.monto],
      a.gastos.map((g) => [dia(g.fecha), g.nombre, g.ayudante ?? "", metodo(g.metodo), cuanto(g.importe_centavos)]), [total(5, a.gastado)]),
    tabla(w.hojas.ayudantes, [30, 10, 14, 20, 20, 8], [t.ayudante.uno, t.pagos, t.total, w.porOtro, w.sinOtro, "W-9"],
      a.ayudantes.map((x) => [x.nombre, x.pagos.length, cuanto(x.total, true), cuanto(x.total - x.cuenta), cuanto(x.cuenta), x.w9 ? w.si : w.no]), []),
    tabla(w.hojas.impuestos, [12, 26, 26, 14], [t.fecha, w.que, t.impuestos.aQuien, t.monto],
      a.apartados.map((x) => [dia(x.fecha), t.impuestos.tipos[x.tipo], x.nota, cuanto(x.importe_centavos)]), []),
  ]);
}
