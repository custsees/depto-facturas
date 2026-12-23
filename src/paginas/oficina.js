// The office: the five desks, the day at a glance, what waits for the person, and the box to ask Nora.
import { dinero } from "../dinero.js";
import { EN_INICIO, RAPIDAS } from "../nora.js";
import { AREA_DE } from "../oficina.js";
import { coloresPropios } from "../personalizar.js";
import { TEXTOS, fechaCorta, haceCuanto } from "../textos.js";
import { avisoVersion } from "./actualizar.js";
import { grafica } from "./flujo.js";
import { forma, h, oculto } from "./html.js";
import { pestanas } from "./trabajo.js";

const DIBUJOS = {
  facturas: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  cobros: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4",
  pagos: "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 10v4M18 10v4",
  cuentas: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 15l2 2 4-4",
  flujo: "M4 20V4M4 20h16M7 15l4-5 3 3 5-7",
  persona: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20c1-4 4-5 8-5s7 1 8 5",
  nora: "M12 3v3M6 6h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M9 11v2M15 11v2",
};
export const dibujo = (area) =>
  h`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DIBUJOS[area] ?? DIBUJOS.nora}"/></svg>`;

function decision(d, idioma, ruta) {
  const t = TEXTOS[idioma];
  const { f } = d;
  const area = AREA_DE[d.tipo];
  const quien = (d.p ?? d.r ?? f).creado_por;
  const enlace = d.tipo === "estimado" ? `/estimado/${f.estimado_id}` : `/factura/${f.factura_id}`;
  const total = d.tipo === "pago" ? d.p.importe_centavos : d.tipo === "recordatorio" ? f.saldo : f.total_centavos;
  const botones = {
    estimado: () => h`${forma("/estimado/aprobar", { estimado: f.estimado_id, version: f.version }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/estimado/descartar", { estimado: f.estimado_id, version: f.version, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
    factura: () => h`${forma("/factura/aprobar", { factura: f.factura_id, version: f.version, ruta }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/factura/descartar", { factura: f.factura_id, version: f.version, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
    recordatorio: () => h`${forma("/recordatorio/aprobar", { recordatorio: d.r.recordatorio_id, version: d.r.version, texto: d.r.texto }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}#recordatorio">${t.editar}</a>${forma("/recordatorio/rechazar", { recordatorio: d.r.recordatorio_id, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
    pago: () => h`${forma("/pago/confirmar", { pago: d.p.pago_id, ruta }, h`<button>${t.confirmar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/pago/quitar", { pago: d.p.pago_id, ruta }, h`<button class="texto">${t.rechazar}</button>`)}`,
  };
  return h`<li class="tarjeta de-${area}"><p class="marca-area">${dibujo(area)}${t.decisionTipos[d.tipo]}</p>
<div class="renglon"><strong>${f.cliente}</strong><strong class="num">${dinero(total, idioma)}</strong></div>
<p class="suave chica">${f.codigo} · ${t.preparo[quien]}${d.p && ` · ${fechaCorta(d.p.fecha, idioma)}${d.p.metodo && `, ${d.p.metodo}`}`}</p>
${d.r && h`<details class="mensaje"><summary>${t.textoRecordatorio}</summary><p class="cita">${d.r.texto}</p></details>`}<div class="fila">${botones[d.tipo]()}</div></li>`;
}

// The heading of a part of a page that belongs to an area.
export const rotulo = (area, texto) => h`<h2 class="rotulo de-${area}"><span class="icono">${dibujo(area)}</span>${texto}</h2>`;

// One answered, waiting or failed task, the same in the office and in the list of tasks.
export function tarea(x, idioma, { ruta }) {
  const t = TEXTOS[idioma];
  const enlaces = x.guardados.map((g) => h`<a class="boton claro" href="${g.estimado_id ? `/estimado/${g.estimado_id}` : `/factura/${g.factura_id}`}${g.que === "guardar_recordatorio" ? "#recordatorio" : ""}">${t.guardo[g.que] ?? t.ver}: ${t.ver.toLowerCase()}</a>`);
  const repetir = (texto, campos = {}) => forma("/tarea/repetir", { tarea: x.tarea_id, ruta, ...campos }, h`<button>${texto}</button>`);
  return h`<li class="tarea"><p class="pide">${x.texto}</p><div class="dice de-${x.area}">
${x.estado === "espera" && h`<p>${t.enEspera}</p><p class="frase"><code>${t.fraseChat}</code><button class="claro" type="button" data-copiar="${t.fraseChat}" data-listo="${t.copiado}">${t.copiar}</button></p><p><a href="/clave">${t.conectar}</a></p>`}
${x.estado === "trabajando" && h`<p class="puntos">${t.trabajando}</p>`}
${x.estado === "fallo" && h`<p class="alerta">${x.aviso}</p><div class="fila">${repetir(t.otraVez)}${["ia_clave", "ia_saldo", "ia_modelo"].includes(x.problema) && h`<a class="boton claro" href="/clave">${t.clave.ver}</a>`}</div>`}
${x.estado === "lista" && h`<p class="respuesta">${x.respuesta}</p>${enlaces.length > 0 && h`<div class="fila">${enlaces.slice(0, 4)}</div>`}${x.falta_permiso && h`<div class="fila">${repetir(t.permitir(t.permisos[x.falta_permiso][0]), { permitir: x.falta_permiso })}</div>`}`}
<p class="suave chica"><span class="sello">${dibujo(x.area)}${t.areas[x.area]?.quien ?? "Nora"}</span> ${x.estado === "lista" ? t.vias[x.via] : t.estadosTarea[x.estado]}</p></div></li>`;
}

const pregunta = (cual, t, campos) => forma("/preguntar", { rapida: cual, ...campos }, h`<button class="ficha" data-area="${RAPIDAS[cual]}">${t.rapidas[cual].pide}</button>`);

// What it was, who did it if it was the person, and when.
const hizo = (x, idioma, t) => `${x.que} (${x.equipo ? "" : `${t.por.persona.toLowerCase()}, `}${haceCuanto(x.cuando, idioma)})`;

function panelArea({ area, datos, estado, ultimo }, { idioma, t, pendientes, ruta }) {
  const a = t.areas[area];
  const suyas = pendientes.filter((d) => AREA_DE[d.tipo] === area);
  return h`<a class="volver" href="/" data-suave>← ${t.cerrarArea}${pendientes.length > 0 && ` (${t.paraTi(pendientes.length)})`}</a>
<div class="ficha-area de-${area}"><div class="renglon"><h2>${dibujo(area)}${a.nombre}</h2><span class="estado ${estado}">${t.estados[estado]}</span></div><p><strong>${a.quien}.</strong> ${a.hace}</p>
<dl class="datos">${datos.map(([nombre, valor]) => h`<div><dt>${nombre}</dt><dd class="num">${valor}</dd></div>`)}</dl></div>
<p class="suave chica">${ultimo && `${hizo(ultimo, idioma, t)}. `}<a href="/trabajo?quien=${area}">${t.trabajo.verDe(a.quien)}</a></p><div class="pila-botones">${t.accionesArea[area].map(([texto, href], i) => h`<a class="boton${i > 0 && " claro"}" href="${href}">${texto}</a>`)}</div>
<h3>${t.preguntaRapida}</h3><div class="fichas">${Object.keys(RAPIDAS).filter((r) => RAPIDAS[r] === area).map((r) => pregunta(r, t, { area, ruta }))}</div>
${suyas.length > 0 && h`<h3>${t.decision}</h3><ul class="tarjetas">${suyas.map((d) => decision(d, idioma, ruta))}</ul>`}`;
}

// Who does what, in the color of each area: its status in words and the last thing it did.
const equipo = (areas, idioma, t) =>
  h`<section class="equipo"><h2>${t.equipo}</h2><ul>${areas.map((x) => h`<li class="de-${x.area}"><a href="/?area=${x.area}" data-suave><span class="icono">${dibujo(x.area)}</span><span><strong>${t.areas[x.area].quien}</strong> <span class="suave">${t.areas[x.area].nombre}</span><span class="hizo">${x.ultimo ? hizo(x.ultimo, idioma, t) : t.areas[x.area].hace}</span></span><span class="estado ${x.estado}">${t.estados[x.estado]}</span></a></li>`)}</ul><p class="ver-trabajo"><a href="/trabajo">${t.trabajo.ver}</a></p></section>`;

const dia = (ronda, t) =>
  h`<section class="dia de-nora"><h2>${dibujo("nora")}${t.dia.titulo}</h2>${ronda.length ? h`<ul>${ronda.map((x) => h`<li class="de-${x.area}"><a href="/?area=${x.area}" data-suave><span class="icono">${dibujo(x.area)}</span><span>${x.texto}</span></a></li>`)}</ul>` : h`<p>${t.dia.nada}</p>`}</section>`;

// The money of every area at once. It opens from the boards of the 3D office, or from its button.
function pizarra(o, idioma, t) {
  const w = t.pizarra;
  const monto = (v) => dinero(v, idioma);
  const { p } = o;
  return h`<dialog class="pizarra" id="pizarra" aria-labelledby="pizarra-titulo"><div class="renglon"><h2 id="pizarra-titulo">${w.titulo}</h2><form method="dialog"><button class="claro">${t.cerrar}</button></form></div>
<dl class="cifras"><div><dt>${o.debe ? t.teDeben : t.nadaDeben}</dt><dd>${monto(o.debe)}</dd></div><div><dt>${t.hoyTienes}</dt><dd>${monto(p.saldo)}</dd></div><div class="entra"><dt>${w.entra}</dt><dd>+${monto(p.entra)}</dd></div><div class="sale"><dt>${w.sale}</dt><dd>−${monto(p.sale)}</dd></div></dl>
<div class="pizarra-partes"><section class="pizarra-areas"><h3>${w.areas}</h3><ul>${o.areas.map((x) => h`<li class="de-${x.area}"><a href="/?area=${x.area}" data-suave><span class="placa">${dibujo(x.area)}${t.areas[x.area].nombre}<span class="abre" aria-hidden="true">→</span></span><dl>${x.datos.map(([nombre, valor, alerta]) => h`<div><dt>${nombre}</dt><dd class="num${alerta && " alerta"}">${valor}</dd></div>`)}</dl></a></li>`)}</ul></section>
<section class="pizarra-dias"><h3>${w.dias}</h3>${grafica(p, idioma, t)}<p><a href="/flujo">${w.verFlujo}</a></p></section></div></dialog>`;
}

export function oficina({ idioma, o, tareas, area, abierta, clave, llega, novedad }) {
  const t = TEXTOS[idioma];
  const { areas, pendientes } = o;
  const mio = areas.find((x) => x.area === area);
  const ruta = area ? `/?area=${area}` : "/";
  const quien = area ? t.areas[area].quien : "Nora";
  const escena = {
    etiqueta: o.debe ? t.teDeben : t.nadaDeben, monto: dinero(o.debe, idioma), vencidas: o.vencidas, dias: o.p.dias.map((d) => d.saldo), entra: o.p.entra, sale: o.p.sale,
    areas: areas.map((x) => ({ area: x.area, estado: x.estado, paraTi: x.paraTi })), elegida: area, llega, colores: coloresPropios(),
  };
  const conversacion = abierta ? tareas.filter((x) => x.tarea_id <= abierta).slice(0, 4).reverse() : [];
  return h`<div class="edificio" data-oficina="${JSON.stringify(escena)}">
<section class="sala"><header class="cifra" id="cifra"><h1>${o.debe ? h`<span>${t.teDeben}</span> ${dinero(o.debe, idioma).replace(/\.00$/, "")}` : t.nadaDeben}</h1>
<p>${o.vencidas ? h`<a class="alerta" href="/?area=cobros" data-suave>${t.vencidoDe(dinero(o.vencido, idioma), o.vencidas)}</a>` : h`<span class="suave">${t.alDia}</span>`}</p><button class="claro ver-pizarra" type="button" data-pizarra="dinero" hidden>${t.pizarra.abrir}</button></header>
<div class="escena"><canvas role="img" aria-label="${t.oficina}" hidden></canvas>
<ul class="areas" id="areas">${areas.map((x) => h`<li class="de-${x.area}" data-area="${x.area}"><a href="/?area=${x.area}" data-suave${x.area === area && h([' aria-current="true"'])}><span class="placa">${dibujo(x.area)}${t.areas[x.area].nombre}</span>${x.paraTi > 0 && h`<b class="parati">${t.paraTi(x.paraTi)}</b>`}<span class="persona"><strong>${t.areas[x.area].quien}</strong>${!x.paraTi && h`<span class="estado ${x.estado}">${t.estados[x.estado]}</span>`}</span><span class="resumen${x.alerta && " alerta"}">${x.linea}</span></a></li>`)}</ul>
<div class="corrientes" id="corrientes">${[["entra", "+", o.p.entra], ["sale", "−", o.p.sale]].map(([sentido, signo, v]) => v > 0 && h`<button class="${sentido}" type="button" data-pizarra="dias" data-sentido="${sentido}" hidden aria-label="${signo}${dinero(v, idioma)} ${t.pizarra[sentido]}"><span>${t.pizarra.corto[sentido]}</span><strong class="num">${signo}${dinero(v, idioma).replace(/\.00$/, "")}</strong></button>`)}</div></div>
<div class="charla" id="charla">${conversacion.length > 0 && h`<div class="conversacion"><div class="charla-tope"><strong>${t.hablarCon(quien)}</strong><span class="fila"><a href="/tareas">${t.masTareas}</a><a href="${ruta}" data-suave>${t.cerrar}</a></span></div><ul data-charla aria-live="polite">${conversacion.map((x) => tarea(x, idioma, { ruta }))}</ul></div>`}
${!conversacion.length && !area && h`<div class="fichas">${EN_INICIO.map((r) => pregunta(r, t, { ruta }))}</div>`}
<form class="caja de-${area ?? "nora"}" method="post" action="/preguntar" data-pensando="${t.trabajando}">${oculto("clave", clave)}${oculto("ruta", ruta)}${oculto("area", area ?? "nora")}<label><span>${t.hablarCon(quien)}</span><textarea name="texto" rows="1" maxlength="600" required placeholder="${t.hablarEj}"></textarea></label><button>${t.enviar}</button></form>
<a class="afuera" href="/negocio#chatgpt">${t.desdeChatgpt}</a></div></section>
<aside class="lado" id="lado">${mio ? panelArea(mio, { idioma, t, pendientes, ruta }) : h`${dia(o.ronda, t)}<section><h2>${t.decision}${pendientes.length > 0 && h` <b class="cuenta">${pendientes.length}</b>`}</h2>${pendientes.length ? h`<ul class="tarjetas">${pendientes.map((d) => decision(d, idioma, ruta))}</ul>` : h`<p class="suave">${t.decisionVacio}</p>`}</section>${avisoVersion(novedad, idioma)}${equipo(areas, idioma, t)}`}</aside>${pizarra(o, idioma, t)}</div>`;
}

export function paginaTareas({ idioma, tareas }) {
  const t = TEXTOS[idioma];
  return h`<div class="cabeza banda"><div><h1>${t.tareas}</h1><p class="suave">${t.tareasTexto}</p></div><a class="boton" href="/">${t.irOficina}</a></div>
${pestanas("/tareas", t)}
${tareas.length ? h`<ul class="todas">${tareas.map((x) => h`${tarea(x, idioma, { ruta: "/tareas" })}${x.estado !== "trabajando" && h`<li class="quitar">${forma("/tarea/quitar", { tarea: x.tarea_id }, h`<button class="texto">${t.quitarTarea}</button>`)}</li>`}`)}</ul>` : h`<p class="suave" style="margin-top:2rem">${t.sinTareas}</p>`}`;
}
