// The office: the five desks, what waits for the person, and the box to ask Nora.
import { dinero, sumarDias } from "../dinero.js";
import { AREAS, EN_INICIO, RAPIDAS } from "../nora.js";
import { coloresPropios } from "../personalizar.js";
import { TEXTOS, fechaCorta } from "../textos.js";
import { avisoVersion } from "./actualizar.js";
import { forma, h, oculto } from "./html.js";

const AREA_DE = { factura: "facturas", recordatorio: "cobros", pago: "pagos" };
const DIBUJOS = {
  facturas: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  cobros: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4",
  pagos: "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 10v4M18 10v4",
  cuentas: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 15l2 2 4-4",
  flujo: "M4 20V4M4 20h16M7 15l4-5 3 3 5-7",
  nora: "M12 3v3M6 6h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M9 11v2M15 11v2",
};
export const dibujo = (area) =>
  h`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DIBUJOS[area] ?? DIBUJOS.nora}"/></svg>`;

// Everything that waits for the person: drafts, reminders and proposed payments.
export function decisiones({ facturas, recordatorios, pagos }) {
  const de = (id) => facturas.find((f) => f.factura_id === id);
  return [
    ...pagos.map((p) => ({ tipo: "pago", f: de(p.factura_id), p })),
    ...recordatorios.map((r) => ({ tipo: "recordatorio", f: de(r.factura_id), r })),
    ...facturas.filter((f) => f.estado === "borrador").map((f) => ({ tipo: "factura", f })),
  ];
}

function decision(d, idioma, ruta) {
  const t = TEXTOS[idioma];
  const { f } = d;
  const area = AREA_DE[d.tipo];
  const quien = (d.p ?? d.r ?? f).creado_por;
  const enlace = `/factura/${f.factura_id}`;
  const total = d.tipo === "pago" ? d.p.importe_centavos : d.tipo === "factura" ? f.total_centavos : f.saldo;
  const botones = {
    factura: () => h`${forma("/factura/aprobar", { factura: f.factura_id, version: f.version, ruta }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/factura/descartar", { factura: f.factura_id, version: f.version, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
    recordatorio: () => h`${forma("/recordatorio/aprobar", { recordatorio: d.r.recordatorio_id, version: d.r.version, texto: d.r.texto }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}#recordatorio">${t.editar}</a>${forma("/recordatorio/rechazar", { recordatorio: d.r.recordatorio_id, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
    pago: () => h`${forma("/pago/confirmar", { pago: d.p.pago_id, ruta }, h`<button>${t.confirmar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/pago/quitar", { pago: d.p.pago_id, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
  };
  return h`<li class="tarjeta de-${area}"><p class="marca-area">${dibujo(area)}${t.decisionTipos[d.tipo]}</p>
<div class="renglon"><strong>${f.cliente}</strong><strong class="num">${dinero(total, idioma)}</strong></div>
<p class="suave chica">${f.codigo} · ${t.preparo[quien]}${d.p && ` · ${fechaCorta(d.p.fecha, idioma)}${d.p.metodo && `, ${d.p.metodo}`}`}</p>
${d.r && h`<details class="mensaje"><summary>${t.textoRecordatorio}</summary><p class="cita">${d.r.texto}</p></details>`}<div class="fila">${botones[d.tipo]()}</div></li>`;
}

// One answered, waiting or failed task, the same in the office and in the list of tasks.
export function tarea(x, idioma, { ruta, conArea = false } = {}) {
  const t = TEXTOS[idioma];
  const enlaces = x.guardados.map((g) => h`<a class="boton claro" href="/factura/${g.factura_id}${g.que === "guardar_recordatorio" ? "#recordatorio" : ""}">${t.guardo[g.que] ?? t.ver}: ${t.ver.toLowerCase()}</a>`);
  const repetir = (texto, campos = {}) => forma("/tarea/repetir", { tarea: x.tarea_id, ruta, ...campos }, h`<button>${texto}</button>`);
  return h`<li class="tarea"><p class="pide">${x.texto}</p><div class="dice de-${x.area}">
${x.estado === "espera" && h`<p>${t.enEspera}</p><p class="frase"><code>${t.fraseChat}</code><button class="claro" type="button" data-copiar="${t.fraseChat}" data-listo="${t.copiado}">${t.copiar}</button></p><p><a href="/negocio#equipo">${t.conectar}</a></p>`}
${x.estado === "trabajando" && h`<p class="puntos">${t.trabajando}</p>`}
${x.estado === "fallo" && h`<p class="alerta">${x.aviso}</p><div class="fila">${repetir(t.otraVez)}</div>`}
${x.estado === "lista" && h`<p class="respuesta">${x.respuesta}</p>${enlaces.length > 0 && h`<div class="fila">${enlaces.slice(0, 4)}</div>`}${x.falta_permiso && h`<div class="fila">${repetir(t.permitir(t.permisos[x.falta_permiso][0]), { permitir: x.falta_permiso })}</div>`}`}
<p class="suave chica">${(conArea || x.area !== "nora") && h`${t.areas[x.area]?.nombre ?? "Nora"} · `}${x.estado === "lista" ? t.vias[x.via] : t.estadosTarea[x.estado]}</p></div></li>`;
}

const pregunta = (cual, t, campos) => forma("/preguntar", { rapida: cual, ...campos }, h`<button class="ficha">${t.rapidas[cual].pide}</button>`);

function panelArea(area, { idioma, t, datos, pendientes, estado, ruta }) {
  const a = t.areas[area];
  const suyas = pendientes.filter((d) => AREA_DE[d.tipo] === area);
  return h`<a class="volver" href="/" data-suave>← ${t.cerrarArea}${pendientes.length > 0 && ` (${pendientes.length})`}</a>
<div class="ficha-area de-${area}"><span class="icono">${dibujo(area)}</span><div><h2>${a.nombre}</h2><p class="suave">${a.quien} · ${t.estados[estado]}</p></div></div>
<p>${a.hace}</p>
<dl class="datos">${datos.map(([nombre, valor, malo]) => h`<div><dt>${nombre}</dt><dd class="num${malo && " alerta"}">${valor}</dd></div>`)}</dl>
<div class="pila-botones">${t.accionesArea[area].map(([texto, href], i) => h`<a class="boton${i > 0 && " claro"}" href="${href}">${texto}</a>`)}</div>
<h3>${t.preguntaRapida}</h3><div class="fichas">${Object.keys(RAPIDAS).filter((r) => RAPIDAS[r] === area).map((r) => pregunta(r, t, { area, ruta }))}</div>
${suyas.length > 0 && h`<h3>${t.decision}</h3><ul class="tarjetas">${suyas.map((d) => decision(d, idioma, ruta))}</ul>`}`;
}

// What each desk shows. Every number and every status comes from the records.
function escritorios({ idioma, t, hoy, facturas, pendientes, mes, p, cuentas, trabajo }) {
  const monto = (v) => dinero(v, idioma);
  const corto = (v) => monto(v).replace(/\.00$/, "");
  const dia = (v) => fechaCorta(v, idioma);
  const suma = (l) => l.reduce((s, f) => s + f.saldo, 0);
  const abiertas = facturas.filter((f) => f.estado === "aprobada" && f.saldo > 0);
  const vencidas = abiertas.filter((f) => f.vence < hoy);
  const borradores = facturas.filter((f) => f.estado === "borrador");
  const semana = p.eventos.filter((e) => e.tipo === "sale" && e.fecha <= sumarDias(hoy, 6)).reduce((s, e) => s + e.importe, 0);
  const falta = p.minimo.saldo < 0;
  const bajo = corto(Math.abs(p.minimo.saldo));
  const n = t.datosArea;
  const linea = {
    facturas: [t.lineas.facturas(abiertas.length, borradores.length)],
    cobros: [t.lineas.cobros(vencidas.length, corto(suma(vencidas))), vencidas.length > 0],
    pagos: [t.lineas.pagos(corto(mes.recibido))],
    cuentas: [t.lineas.cuentas(cuentas[0], cuentas[0] && dia(cuentas[0].vence), cuentas[0] && corto(cuentas[0].importe_centavos)), cuentas[0]?.vence < hoy],
    flujo: [t.lineas.flujo(falta, bajo, dia(p.minimo.fecha)), falta],
  };
  const datos = {
    facturas: [[n.borradores, borradores.length], [n.porCobrar, abiertas.length]],
    cobros: [[n.porCobrar, monto(suma(abiertas))], [n.vencido, monto(suma(vencidas)), vencidas.length > 0]],
    pagos: [[n.recibido, monto(mes.recibido)], [n.porConfirmar, pendientes.filter((d) => d.tipo === "pago").length]],
    cuentas: [[n.semana, monto(semana)], [n.mes, monto(p.sale)]],
    flujo: [[n.hoy, monto(p.saldo)], [n.bajo, monto(p.minimo.saldo), falta]],
  };
  const lista = AREAS.map((area) => {
    const paraTi = pendientes.filter((d) => AREA_DE[d.tipo] === area).length;
    return { area, paraTi, estado: paraTi ? "espera" : linea[area][1] ? "atencion" : trabajo.has(area) ? "trabajo" : "libre", linea: linea[area][0], alerta: Boolean(linea[area][1]), datos: datos[area] };
  });
  return { lista, debe: suma(abiertas), vencido: suma(vencidas), vencidas: vencidas.length };
}

export function oficina({ idioma, hoy, facturas, pendientes, mes, p, cuentas, tareas, trabajo, area, abierta, clave, llega, novedad }) {
  const t = TEXTOS[idioma];
  const e = escritorios({ idioma, t, hoy, facturas, pendientes, mes, p, cuentas, trabajo });
  const mio = e.lista.find((x) => x.area === area);
  const ruta = area ? `/?area=${area}` : "/";
  const quien = area ? t.areas[area].quien : "Nora";
  const escena = {
    etiqueta: e.debe ? t.teDeben : t.nadaDeben, monto: dinero(e.debe, idioma), vencidas: e.vencidas, dias: p.dias.map((d) => d.saldo),
    areas: e.lista.map((x) => ({ area: x.area, estado: x.estado, paraTi: x.paraTi })), elegida: area, llega, colores: coloresPropios(),
  };
  const conversacion = abierta ? tareas.filter((x) => x.tarea_id <= abierta).slice(0, 4).reverse() : [];
  return h`<div class="edificio" data-oficina="${JSON.stringify(escena)}">
<section class="sala"><header class="cifra" id="cifra"><h1>${e.debe ? h`<span>${t.teDeben}</span> ${dinero(e.debe, idioma).replace(/\.00$/, "")}` : t.nadaDeben}</h1>
<p>${e.vencidas ? h`<a class="alerta" href="/?area=cobros" data-suave>${t.vencidoDe(dinero(e.vencido, idioma), e.vencidas)}</a>` : h`<span class="suave">${t.alDia}</span>`}</p></header>
<div class="escena"><canvas role="img" aria-label="${t.oficina}" hidden></canvas>
<ul class="areas" id="areas">${e.lista.map((x) => h`<li class="de-${x.area}" data-area="${x.area}"><a href="/?area=${x.area}" data-suave${x.area === area && h([' aria-current="true"'])}><span class="placa">${dibujo(x.area)}${t.areas[x.area].nombre}</span>${x.paraTi > 0 && h`<b class="parati">${t.paraTi(x.paraTi)}</b>`}<span class="persona"><strong>${t.areas[x.area].quien}</strong>${!x.paraTi && h`<span class="estado ${x.estado}">${t.estados[x.estado]}</span>`}</span><span class="resumen${x.alerta && " alerta"}">${x.linea}</span></a></li>`)}</ul></div>
<div class="charla" id="charla">${conversacion.length > 0 && h`<div class="conversacion"><div class="charla-tope"><strong>${t.hablarCon(quien)}</strong><span class="fila"><a href="/tareas">${t.masTareas}</a><a href="${ruta}" data-suave>${t.cerrar}</a></span></div><ul data-charla aria-live="polite">${conversacion.map((x) => tarea(x, idioma, { ruta }))}</ul></div>`}
${!conversacion.length && !area && h`<div class="fichas">${EN_INICIO.map((r) => pregunta(r, t, { ruta }))}</div>`}
<form class="caja" method="post" action="/preguntar" data-pensando="${t.trabajando}">${oculto("clave", clave)}${oculto("ruta", ruta)}${oculto("area", area ?? "nora")}<label><span>${t.hablarCon(quien)}</span><textarea name="texto" rows="1" maxlength="600" required placeholder="${t.hablarEj}"></textarea></label><button>${t.enviar}</button></form></div></section>
<aside class="lado" id="lado">${mio ? panelArea(area, { idioma, t, datos: mio.datos, pendientes, estado: mio.estado, ruta }) : h`<h2>${t.decision}${pendientes.length > 0 && h` <b class="cuenta">${pendientes.length}</b>`}</h2>${pendientes.length ? h`<ul class="tarjetas">${pendientes.map((d) => decision(d, idioma, ruta))}</ul>` : h`<p class="suave">${t.decisionVacio}</p>`}${avisoVersion(novedad, idioma)}`}</aside></div>`;
}

export function paginaTareas({ idioma, tareas }) {
  const t = TEXTOS[idioma];
  return h`<div class="cabeza"><div><h1>${t.tareas}</h1><p class="suave">${t.tareasTexto}</p></div><a class="boton" href="/">${t.irOficina}</a></div>
${tareas.length ? h`<ul class="todas">${tareas.map((x) => h`${tarea(x, idioma, { ruta: "/tareas", conArea: true })}${x.estado !== "trabajando" && h`<li class="quitar">${forma("/tarea/quitar", { tarea: x.tarea_id }, h`<button class="texto">${t.quitarTarea}</button>`)}</li>`}`)}</ul>` : h`<p class="suave" style="margin-top:2rem">${t.sinTareas}</p>`}`;
}
