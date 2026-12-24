// One look at the whole office: what each desk has, what waits for the person and what to do today.
// The page and the assistants read it from here, so both always say the same.
import { leerActividad } from "./datos/comun.js";
import { DIAS_SIN_RESPUESTA, listarEstimados } from "./datos/estimados.js";
import { codigoDe, listarFacturas } from "./datos/facturas.js";
import { mirarImpuestos } from "./datos/impuestos.js";
import { listarCuentas, proyectar, saldoDeHoy } from "./datos/flujo.js";
import { sumarMes } from "./datos/pagos.js";
import { leerPropuestas } from "./datos/propuestas.js";
import { leerTareas } from "./datos/tareas.js";
import { dinero, sumarDias } from "./dinero.js";
import { TEXTOS, fechaCorta, haceCuanto } from "./textos.js";

export const AREAS = ["facturas", "cobros", "pagos", "cuentas", "flujo"];
export const AREA_DE = { factura: "facturas", estimado: "facturas", recordatorio: "cobros", pago: "pagos", cuenta: "cuentas" };
const RECIENTE = 5 * 60_000;

// The desk each recorded action belongs to. The rest is Nora's.
export const areaDeActo = (accion) => ({ ...AREA_DE, saldo: "flujo", ayudante: "cuentas", apartado: "pagos", servicio: "facturas" })[accion.split("_")[0]] ?? "nora";

// Everything that waits for the person: drafts of invoices and estimates, reminders, and proposed payments and bills.
// "conMensaje" has the invoices with a reminder already prepared or approved.
async function leerPendientes(db, ownerId, facturas, estimados) {
  const [recordatorios, pagos] = await db.batch([
    db.prepare("SELECT * FROM recordatorios WHERE owner_id = ? AND estado IN ('pendiente', 'aprobado') ORDER BY recordatorio_id").bind(ownerId),
    db.prepare("SELECT * FROM pagos WHERE owner_id = ? AND estado = 'propuesto' ORDER BY pago_id").bind(ownerId),
  ]);
  const de = (id) => facturas.find((f) => f.factura_id === id);
  return {
    conMensaje: new Set(recordatorios.results.map((r) => r.factura_id)),
    pendientes: [
      ...pagos.results.map((p) => ({ tipo: "pago", f: de(p.factura_id), p })),
      ...recordatorios.results.filter((r) => r.estado === "pendiente").map((r) => ({ tipo: "recordatorio", f: de(r.factura_id), r })),
      ...facturas.filter((f) => f.estado === "borrador").map((f) => ({ tipo: "factura", f })),
      ...estimados.filter((e) => e.estado === "borrador").map((f) => ({ tipo: "estimado", f })),
      ...(await leerPropuestas(db, ownerId)).map((c) => ({ tipo: "cuenta", c })),
    ],
  };
}

// The last thing each desk did, from its tasks and the activity record.
function ultimosTrabajos(actividad, tareas, t) {
  const trabajos = [
    ...tareas.filter((x) => x.estado === "lista" && x.terminado).map((x) => ({ area: x.area, equipo: true, cuando: x.terminado, que: t.contesto(x.texto) })),
    ...actividad.map((a) => ({
      area: areaDeActo(a.accion), equipo: a.quien === "asistente", cuando: a.cuando,
      que: `${t.actos[a.accion] ?? a.accion}${a.factura_id ? ` · ${codigoDe(a)}` : ""}`,
    })),
  ];
  return trabajos.sort((a, b) => b.cuando.localeCompare(a.cuando));
}

export async function mirarOficina(db, ownerId, negocio, hoy) {
  const { idioma } = negocio;
  const t = TEXTOS[idioma];
  const facturas = await listarFacturas(db, ownerId, hoy);
  const estimados = await listarEstimados(db, ownerId, hoy);
  const cuentas = await listarCuentas(db, ownerId);
  const tareas = await leerTareas(db, ownerId, 40);
  const { pendientes, conMensaje } = await leerPendientes(db, ownerId, facturas, estimados);
  const trabajos = ultimosTrabajos(await leerActividad(db, ownerId), tareas, t);
  const mes = await sumarMes(db, ownerId, hoy.slice(0, 7));
  const p = proyectar({ hoy, saldo: await saldoDeHoy(db, ownerId, negocio), facturas, cuentas });

  const monto = (v) => dinero(v, idioma);
  const corto = (v) => monto(v).replace(/\.00$/, "");
  const dia = (v) => fechaCorta(v, idioma);
  const suma = (l) => l.reduce((s, f) => s + f.saldo, 0);
  const abiertas = facturas.filter((f) => f.estado === "aprobada" && f.saldo > 0);
  const vencidas = abiertas.filter((f) => f.vence < hoy);
  const borradores = pendientes.filter((d) => AREA_DE[d.tipo] === "facturas");
  const esperan = estimados.filter((e) => e.estado === "aprobado");
  const aceptados = estimados.filter((e) => e.situacion === "aceptado");
  const sinDeposito = abiertas.filter((f) => f.falta_deposito > 0);
  const sumar = (l, campo) => monto(l.reduce((s, x) => s + x[campo], 0));
  const pagar = (dias) => p.eventos.filter((e) => e.tipo === "sale" && e.fecha < sumarDias(hoy, dias));
  const total = (eventos) => eventos.reduce((s, e) => s + e.importe, 0);
  const falta = p.minimo.saldo < 0;
  const n = t.datosArea;
  const linea = {
    facturas: [t.lineas.facturas(abiertas.length, borradores.length)],
    cobros: [t.lineas.cobros(vencidas.length, corto(suma(vencidas))), vencidas.length > 0],
    pagos: [t.lineas.pagos(corto(mes.recibido))],
    cuentas: [t.lineas.cuentas(cuentas[0], cuentas[0] && dia(cuentas[0].vence), cuentas[0] && corto(cuentas[0].importe_centavos)), cuentas[0]?.vence < hoy],
    flujo: [t.lineas.flujo(falta, corto(Math.abs(p.minimo.saldo)), dia(p.minimo.fecha)), falta],
  };
  const datos = {
    facturas: [[n.borradores, borradores.length], [n.porCobrar, abiertas.length], [n.estimados, esperan.length]],
    cobros: [[n.porCobrar, monto(suma(abiertas))], [n.vencido, monto(suma(vencidas)), vencidas.length > 0]],
    pagos: [[n.recibido, monto(mes.recibido)], [n.porConfirmar, pendientes.filter((d) => d.tipo === "pago").length]],
    cuentas: [[n.semana, monto(total(pagar(7)))], [n.mes, monto(p.sale)]],
    flujo: [[n.hoy, monto(p.saldo)], [n.bajo, monto(p.minimo.saldo), falta]],
  };
  const areas = AREAS.map((area) => {
    const paraTi = pendientes.filter((d) => AREA_DE[d.tipo] === area).length;
    const [dice, alerta = false] = linea[area];
    // A desk "worked recently" only if the records say so.
    const trabajo = trabajos.some((x) => x.area === area && x.equipo && Date.now() - Date.parse(x.cuando) < RECIENTE);
    return {
      area, paraTi, linea: dice, alerta, datos: datos[area], ultimo: trabajos.find((x) => x.area === area),
      estado: paraTi ? "espera" : alerta ? "atencion" : trabajo ? "trabajo" : "libre",
    };
  });

  // The day at a glance: at most one line per desk, and only if there is something to do.
  const r = t.dia;
  const { falta: porApartar } = await mirarImpuestos(db, ownerId);
  const pronto = pagar(3);
  const sinMensaje = vencidas.filter((f) => !conMensaje.has(f.factura_id));
  const vencenHoy = abiertas.filter((f) => f.vence === hoy);
  const callados = esperan.filter((e) => e.emision <= sumarDias(hoy, -DIAS_SIN_RESPUESTA));
  const deFacturas =
    (vencenHoy.length && r.facturas(vencenHoy.length, monto(suma(vencenHoy)))) ||
    (aceptados.length && r.aceptados(aceptados.length, sumar(aceptados, "total_centavos"))) ||
    (callados.length && r.sinRespuesta(callados.length, sumar(callados, "total_centavos")));
  const ronda = [
    pronto.length > 0 && { area: "cuentas", texto: r.cuentas(pronto.length, pronto[0].nombre, monto(total(pronto)), pronto.some((e) => e.atrasada)) },
    sinMensaje.length > 0 && { area: "cobros", texto: r.cobros(sinMensaje.length, monto(suma(sinMensaje))) },
    sinDeposito.length > 0 ? { area: "pagos", texto: r.pagos(sinDeposito.length, sumar(sinDeposito, "falta_deposito")) }
      : porApartar > 0 && { area: "pagos", texto: r.apartar(monto(porApartar)) },
    deFacturas && { area: "facturas", texto: deFacturas },
    falta && { area: "flujo", texto: r.flujo(monto(-p.minimo.saldo), dia(p.minimo.fecha)) },
  ].filter(Boolean);

  return { areas, p, pendientes, ronda, tareas, trabajos, debe: suma(abiertas), vencido: suma(vencidas), vencidas: vencidas.length };
}

// The same look in words, for the assistants.
export function contarOficina(o, idioma) {
  const t = TEXTOS[idioma];
  const nombre = (area) => t.areas[area].nombre;
  const trabajo = (x) => ({ area: nombre(x.area), que: x.que, quien: x.equipo ? "el equipo" : "la persona", cuando: haceCuanto(x.cuando, idioma) });
  return {
    por_cobrar: dinero(o.debe, idioma), vencido: dinero(o.vencido, idioma),
    para_hoy: o.ronda.length ? o.ronda.map((x) => `${nombre(x.area)}: ${x.texto}`) : [t.dia.nada],
    areas: o.areas.map((x) => ({
      area: nombre(x.area), responsable: t.areas[x.area].quien, estado: t.estados[x.estado], ahora: x.linea,
      numeros: Object.fromEntries(x.datos), esperan_decision: x.paraTi, ...(x.ultimo && { ultimo_trabajo: trabajo(x.ultimo) }),
    })),
    esperan_decision: o.pendientes.map((d) => `${t.decisionTipos[d.tipo]}: ${d.c ? `${d.c.nombre}, ${dinero(d.c.importe_centavos, idioma)}` : `${d.f.codigo}, ${d.f.cliente}`}`),
    ultimos_trabajos: o.trabajos.slice(0, 8).map(trabajo),
    tareas_en_espera: o.tareas.filter((x) => x.estado === "espera").length,
  };
}
