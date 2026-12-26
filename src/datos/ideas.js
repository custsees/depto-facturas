// Ideas for the owner's business, found in their own records. Each rule says what it saw and which records it came
// from, so the page can prepare the next step and show later what happened with those same records.
import { CONSEJOS, consejosDe } from "../consejos.js";
import { diasEntre, hoyEn, sumarDias } from "../dinero.js";
import { recordatorio } from "../textos.js";
import { Aviso, anotar, cambio, claveDe, limpiar } from "./comun.js";
import { listarEstimados } from "./estimados.js";
import { leerFactura, listarClientes, listarFacturas } from "./facturas.js";
import { guardarRecordatorio } from "./recordatorios.js";
import { listarServicios } from "./servicios.js";

export const MAX_IDEAS = 3;
const MAX_PERSONAS = 5;
const SIN_RESPUESTA = 5;
const SIN_VOLVER = 60;
const GRANDE = 50_000;
// An idea the owner finished or didn't want stays away for a month, and a customer isn't suggested twice in a season.
const DESCANSO = 30;
const DESCANSO_PERSONA = 90;

const suma = (lista, campo) => lista.reduce((total, x) => total + x[campo], 0);
const aprobada = (f) => f.estado === "aprobada";

// --- The owner's trade ---

export const OTRO = 40;
export async function guardarOficio(db, ownerId, negocio, valor) {
  const oficio = limpiar(valor, OTRO);
  if (!oficio) throw new Aviso("oficio_invalido");
  await db.batch([
    db.prepare("UPDATE negocio SET oficio = ?1 WHERE owner_id = ?2 AND oficio != ?1").bind(oficio, ownerId),
    anotar(db, ownerId, { quien: "persona", accion: "idea_oficio", despues: oficio, ejemplo: negocio.es_ejemplo }),
  ]);
}

// An office that used a starter pack before this existed already said its trade: the messages carry its name.
export async function oficioDe(db, ownerId, negocio) {
  if (negocio.oficio) return negocio.oficio;
  const { results } = await db.prepare("SELECT clave FROM mensajes WHERE owner_id = ? ORDER BY mensaje_id").bind(ownerId).all();
  return results.map((m) => m.clave.split("-")[0]).find((x) => Object.hasOwn(CONSEJOS, x)) ?? "";
}

// --- Everything the rules look at ---

async function reunir(db, ownerId, hoy) {
  const [facturas, estimados, clientes, servicios] = await Promise.all([
    listarFacturas(db, ownerId, hoy), listarEstimados(db, ownerId, hoy), listarClientes(db, ownerId), listarServicios(db, ownerId),
  ]);
  const [partidas, pagos, recordatorios] = await db.batch([
    db.prepare("SELECT factura_id, descripcion, cantidad_centesimas, precio_centavos, importe_centavos FROM partidas WHERE owner_id = ?").bind(ownerId),
    db.prepare("SELECT factura_id, fecha, creado, importe_centavos FROM pagos WHERE owner_id = ? AND estado = 'confirmado'").bind(ownerId),
    db.prepare("SELECT factura_id FROM recordatorios WHERE owner_id = ? AND estado IN ('pendiente', 'aprobado')").bind(ownerId),
  ]);
  return { hoy, facturas, estimados, clientes, servicios, partidas: partidas.results, pagos: pagos.results, conMensaje: new Set(recordatorios.results.map((r) => r.factura_id)) };
}

// The price of a service on the invoices of the last 90 days, when it was sold more than once.
function precioReal(d, servicio, desde) {
  const claves = new Set([claveDe(servicio.es), claveDe(servicio.en)]);
  const recientes = new Set(d.facturas.filter((f) => aprobada(f) && f.emision >= desde).map((f) => f.factura_id));
  const ventas = d.partidas.filter((p) => recientes.has(p.factura_id) && claves.has(claveDe(p.descripcion)));
  const cantidad = suma(ventas, "cantidad_centesimas");
  return { veces: ventas.length, precio: cantidad ? Math.round((suma(ventas, "importe_centavos") * 100) / cantidad) : 0, cantidad };
}

const trabajosGrandes = (d, desde) => d.facturas.filter((f) => aprobada(f) && f.total_centavos >= GRANDE && f.emision >= desde);

// How much came from each customer, the largest first.
function porCliente(d, desde) {
  const de = new Map(d.facturas.map((f) => [f.factura_id, f.cliente_id]));
  const total = new Map();
  for (const p of d.pagos) if (p.fecha >= desde) total.set(de.get(p.factura_id), (total.get(de.get(p.factura_id)) ?? 0) + p.importe_centavos);
  return [...total].map(([cliente_id, monto]) => ({ cliente_id, monto })).sort((a, b) => b.monto - a.monto);
}

const nombreDe = (d, id) => d.clientes.find((c) => c.cliente_id === id)?.nombre ?? "";

// Each rule returns what it saw, or nothing. "de" has the ids of the records it is about, and "antes" the number to
// compare with later. They go from the closest money to the farthest.
const REGLAS = {
  facturar(d) {
    const listos = d.estimados.filter((e) => e.situacion === "aceptado");
    return listos.length && { de: listos.map((e) => e.estimado_id), n: listos.length, monto: suma(listos, "total_centavos"), nombre: listos[0].cliente };
  },
  cobrar(d) {
    const vencidas = d.facturas.filter((f) => aprobada(f) && f.saldo > 0 && f.vence < d.hoy && !d.conMensaje.has(f.factura_id));
    return vencidas.length && { de: vencidas.map((f) => f.factura_id), n: vencidas.length, monto: suma(vencidas, "saldo"), nombre: vencidas[0].cliente, antes: suma(vencidas, "saldo") };
  },
  seguimiento(d) {
    const callados = d.estimados.filter((e) => e.situacion === "aprobado" && e.emision <= sumarDias(d.hoy, -SIN_RESPUESTA)).slice(0, MAX_PERSONAS);
    return callados.length && { de: callados.map((e) => e.estimado_id), n: callados.length, monto: suma(callados, "total_centavos"), nombre: callados[0].cliente };
  },
  // Customers who already paid once, owe nothing, have nothing open and haven't bought in two months.
  volver(d, usados) {
    const lista = d.clientes
      .filter((c) => !usados.has(c.cliente_id))
      .map((c) => {
        const suyas = d.facturas.filter((f) => aprobada(f) && f.cliente_id === c.cliente_id);
        const abierto = suyas.some((f) => f.saldo > 0) || d.facturas.some((f) => f.estado === "borrador" && f.cliente_id === c.cliente_id)
          || d.estimados.some((e) => e.cliente_id === c.cliente_id && ["borrador", "aprobado", "aceptado"].includes(e.situacion));
        return { ...c, ultima: suyas.map((f) => f.emision).sort().at(-1), compro: suma(suyas, "total_centavos"), abierto };
      })
      .filter((c) => c.ultima && !c.abierto && c.ultima <= sumarDias(d.hoy, -SIN_VOLVER))
      .sort((a, b) => b.compro - a.compro)
      .slice(0, MAX_PERSONAS);
    return lista.length && { de: lista.map((c) => c.cliente_id), n: lista.length, monto: suma(lista, "compro"), nombre: lista[0].nombre, dias: Math.min(...lista.map((c) => diasEntre(c.ultima, d.hoy))) };
  },
  // Someone who came back three times in four months could be a fixed visit.
  repetir(d, usados) {
    const desde = sumarDias(d.hoy, -120);
    const [uno] = d.clientes
      .filter((c) => !usados.has(c.cliente_id))
      .map((c) => ({ ...c, dias: new Set(d.facturas.filter((f) => aprobada(f) && f.cliente_id === c.cliente_id && f.emision >= desde).map((f) => f.emision)).size }))
      .filter((c) => c.dias >= 3)
      .sort((a, b) => b.dias - a.dias);
    return uno && { de: [uno.cliente_id], n: uno.dias, nombre: uno.nombre };
  },
  precio(d) {
    const desde = sumarDias(d.hoy, -90);
    const [uno] = d.servicios
      .map((s) => ({ s, ...precioReal(d, s, desde) }))
      .filter((x) => x.veces >= 2 && x.precio < x.s.precio_centavos * 0.95)
      .map((x) => ({ ...x, falta: Math.round(((x.s.precio_centavos - x.precio) * x.cantidad) / 100) }))
      .sort((a, b) => b.falta - a.falta);
    return uno && { de: [uno.s.servicio_id], n: uno.veces, monto: uno.falta, cobras: uno.precio, lista: uno.s.precio_centavos, nombre: { es: uno.s.es, en: uno.s.en }, antes: uno.precio };
  },
  deposito(d) {
    const grandes = trabajosGrandes(d, sumarDias(d.hoy, -90));
    const sin = grandes.filter((f) => !f.deposito_centavos);
    return sin.length >= 2 && { de: [], n: sin.length, monto: suma(sin, "total_centavos"), grande: GRANDE };
  },
  depende(d) {
    const lista = porCliente(d, sumarDias(d.hoy, -90));
    const parte = lista.length >= 3 ? Math.round((lista[0].monto * 100) / suma(lista, "monto")) : 0;
    return parte >= 50 && { de: [lista[0].cliente_id], n: parte, nombre: nombreDe(d, lista[0].cliente_id), antes: parte };
  },
};
export const TIPOS = Object.keys(REGLAS);

// Only of the same kind as the business, real or example, in case an earlier version left some behind.
const leerIdeas = async (db, ownerId, negocio) =>
  (await db.prepare("SELECT * FROM ideas WHERE owner_id = ? AND es_ejemplo = ? ORDER BY idea_id DESC").bind(ownerId, negocio.es_ejemplo).all()).results.map((x) => ({ ...x, de: JSON.parse(x.de) }));

function buscar(d, ideas) {
  const descansan = new Set(ideas.filter((x) => x.estado === "haciendo" || x.fecha > sumarDias(d.hoy, -DESCANSO)).map((x) => x.tipo));
  const vistas = [];
  for (const [tipo, regla] of Object.entries(REGLAS)) {
    if (descansan.has(tipo)) continue;
    const usados = new Set(ideas.filter((x) => x.tipo === tipo && x.fecha > sumarDias(d.hoy, -DESCANSO_PERSONA)).flatMap((x) => x.de));
    const vio = regla(d, usados);
    if (vio) vistas.push({ tipo, antes: 0, ...vio });
  }
  return { vistas, descansan };
}

// --- What happened since the owner started an idea, with the same records ---

const RESULTADOS = {
  facturar(d, x) {
    const facturas = d.estimados.filter((e) => x.de.includes(e.estimado_id) && e.situacion === "facturado").map((e) => d.facturas.find((f) => f.factura_id === e.factura_id)).filter(Boolean);
    return { n: facturas.length, de: x.de.length, monto: suma(facturas, "pagado") };
  },
  // The payments written down since then, on those invoices.
  cobrar: (d, x) => ({ monto: Math.min(x.antes, suma(d.pagos.filter((p) => x.de.includes(p.factura_id) && p.creado >= x.cuando), "importe_centavos")), antes: x.antes }),
  seguimiento(d, x) {
    const suyos = d.estimados.filter((e) => x.de.includes(e.estimado_id));
    const si = suyos.filter((e) => ["aceptado", "facturado"].includes(e.situacion));
    return { n: si.length, de: x.de.length, monto: suma(si, "total_centavos"), no: suyos.filter((e) => e.estado === "rechazado").length };
  },
  volver(d, x) {
    const nuevas = d.facturas.filter((f) => aprobada(f) && x.de.includes(f.cliente_id) && f.emision >= x.fecha);
    return { n: new Set(nuevas.map((f) => f.cliente_id)).size, de: x.de.length, monto: suma(nuevas, "total_centavos") };
  },
  repetir(d, x) {
    const nuevas = d.facturas.filter((f) => aprobada(f) && x.de.includes(f.cliente_id) && f.emision >= x.fecha);
    return { n: nuevas.length, de: 1, monto: suma(nuevas, "total_centavos"), nombre: nombreDe(d, x.de[0]) };
  },
  precio(d, x) {
    const s = d.servicios.find((y) => y.servicio_id === x.de[0]);
    const { veces, precio } = s ? precioReal(d, s, x.fecha) : { veces: 0, precio: 0 };
    return { n: veces, monto: precio, antes: x.antes };
  },
  deposito(d, x) {
    const grandes = [...trabajosGrandes(d, x.fecha), ...d.estimados.filter((e) => ["aprobado", "aceptado"].includes(e.situacion) && e.emision >= x.fecha && e.total_centavos >= GRANDE)];
    return { n: grandes.filter((f) => f.deposito_centavos > 0).length, de: grandes.length };
  },
  depende(d, x) {
    const lista = porCliente(d, x.fecha);
    const total = suma(lista, "monto");
    return { n: total ? Math.round(((lista.find((c) => c.cliente_id === x.de[0])?.monto ?? 0) * 100) / total) : null, antes: x.antes, nombre: nombreDe(d, x.de[0]) };
  },
};

// A tip isn't about certain records, so it compares all the invoices since then with the same number of days before.
// With less than a week there is nothing to compare.
function resultadoDeConsejo(d, x) {
  const dias = diasEntre(x.fecha, d.hoy);
  if (dias < 7) return null;
  const contar = (desde, hasta) => {
    const lista = d.facturas.filter((f) => aprobada(f) && f.emision >= desde && f.emision < hasta);
    return { n: lista.length, monto: suma(lista, "total_centavos") };
  };
  return { dias, ahora: contar(x.fecha, d.hoy), antes: contar(sumarDias(x.fecha, -dias), x.fecha) };
}

// The records an idea is about, with what the page needs to prepare each step.
function personas(d, x) {
  if (["volver", "repetir"].includes(x.tipo)) return d.clientes.filter((c) => x.de.includes(c.cliente_id)).map((c) => ({ ...c, listo: d.facturas.some((f) => aprobada(f) && f.cliente_id === c.cliente_id && f.emision >= x.fecha) }));
  if (["facturar", "seguimiento"].includes(x.tipo)) return d.estimados.filter((e) => x.de.includes(e.estimado_id)).map((e) => ({ ...e, listo: x.tipo === "facturar" ? e.situacion === "facturado" : e.estado !== "aprobado" }));
  if (x.tipo === "cobrar") return d.facturas.filter((f) => x.de.includes(f.factura_id)).map((f) => ({ ...f, listo: f.saldo <= 0 }));
  return [];
}

// --- The page and the assistants read everything from here ---

export async function mirarIdeas(db, ownerId, negocio, hoy = hoyEn(negocio.zona)) {
  const [d, ideas, oficio] = [await reunir(db, ownerId, hoy), await leerIdeas(db, ownerId, negocio), await oficioDe(db, ownerId, negocio)];
  const { vistas, descansan } = buscar(d, ideas);
  const enCurso = ideas.filter((x) => x.estado === "haciendo").map((x) => {
    const consejo = consejoDe(x.tipo);
    return { ...x, dias: diasEntre(x.fecha, hoy), consejo, va: consejo ? resultadoDeConsejo(d, x) : RESULTADOS[x.tipo]?.(d, x), personas: personas(d, x) };
    // A version that came later could have left a kind of idea that this one doesn't know.
  }).filter((x) => x.consejo || RESULTADOS[x.tipo]);
  return {
    oficio, vistas: vistas.slice(0, MAX_IDEAS), quedan: Math.max(0, vistas.length - MAX_IDEAS), enCurso, 
    consejos: consejosDe(oficio, hoy).filter((c) => !descansan.has(c.tipo)), sinDatos: !d.facturas.some(aprobada),
  };
}

const CONSEJO = /^consejo:([a-z]+)-(\d{1,2})$/;
export function consejoDe(tipo) {
  const [, oficio, n] = CONSEJO.exec(tipo) ?? [];
  return Object.hasOwn(CONSEJOS, oficio ?? "") ? CONSEJOS[oficio][Number(n)] : undefined;
}

const escribir = (db, ownerId, negocio, { tipo, de = [], antes = 0, estado }, hoy, cuando) =>
  db
    .prepare(
      `INSERT INTO ideas (owner_id, idea_id, tipo, de, antes, fecha, cuando, estado, es_ejemplo)
       VALUES (?1, (SELECT COALESCE(MAX(idea_id), 0) + 1 FROM ideas WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT DO NOTHING`,
    )
    .bind(ownerId, tipo, JSON.stringify(de), antes, hoy, cuando, estado, negocio.es_ejemplo);

// The site looks again at the records instead of trusting the form, so an idea never starts with old ones.
async function elegida(db, ownerId, negocio, tipo, hoy) {
  if (consejoDe(tipo)) return { tipo };
  const vista = buscar(await reunir(db, ownerId, hoy), await leerIdeas(db, ownerId, negocio)).vistas.find((x) => x.tipo === tipo);
  if (!vista) throw new Aviso("idea_cambio", 409);
  return vista;
}

export async function empezarIdea(db, ownerId, negocio, tipo, hoy = hoyEn(negocio.zona)) {
  const enCurso = async () => (await db.prepare("SELECT idea_id FROM ideas WHERE owner_id = ? AND tipo = ? AND estado = 'haciendo'").bind(ownerId, tipo).first())?.idea_id;
  // A second tap opens the one already under way.
  const ya = await enCurso();
  if (ya) return ya;
  const idea = await elegida(db, ownerId, negocio, tipo, hoy);
  await db.batch([
    escribir(db, ownerId, negocio, { ...idea, estado: "haciendo" }, hoy, new Date().toISOString()),
    anotar(db, ownerId, { quien: "persona", accion: "idea_empezada", despues: tipo, ejemplo: negocio.es_ejemplo }),
  ]);
  // The reminders are prepared right away, and each one still waits for the owner's approval.
  if (tipo === "cobrar") for (const id of idea.de) await guardarRecordatorio(db, ownerId, id, recordatorio(await leerFactura(db, ownerId, id, hoy), negocio, hoy), "persona");
  return enCurso();
}

export async function descartarIdea(db, ownerId, negocio, tipo, hoy = hoyEn(negocio.zona)) {
  if (!TIPOS.includes(tipo) && !consejoDe(tipo)) throw new Aviso("idea_cambio", 409);
  await escribir(db, ownerId, negocio, { tipo, estado: "no" }, hoy, new Date().toISOString()).run();
}

// "que" is "hecha" when the owner finished it, or "no" when they changed their mind.
export async function terminarIdea(db, ownerId, negocio, id, que, hoy = hoyEn(negocio.zona)) {
  const [movida] = await db.batch([
    db.prepare("UPDATE ideas SET estado = ?1, fecha = CASE WHEN ?1 = 'no' THEN ?2 ELSE fecha END WHERE owner_id = ?3 AND idea_id = ?4 AND estado = 'haciendo'").bind(que === "no" ? "no" : "hecha", hoy, ownerId, id),
    ...(que === "no" ? [] : [anotar(db, ownerId, { quien: "persona", accion: "idea_hecha", ejemplo: negocio.es_ejemplo })]),
  ]);
  if (!cambio(movida)) throw new Aviso("idea_cambio", 409);
}
