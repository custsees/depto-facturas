// Who did what: a chart for each agent and, below, everything in sentences, by day.
import { codigoDe } from "../datos/facturas.js";
import { EQUIPO, PERIODOS, agrupar, sumarEquipo } from "../datos/trabajo.js";
import { dinero, sumarDias } from "../dinero.js";
import { TEXTOS, fechaCorta } from "../textos.js";
import { h } from "./html.js";
import { dibujo } from "./oficina.js";

// The two halves of the Tasks section.
export const pestanas = (aqui, t) =>
  h`<nav class="filtros" aria-label="${t.tareas}">${[["/tareas", t.trabajo.preguntas], ["/trabajo", t.trabajo.titulo]].map(([href, texto]) => h`<a href="${href}"${href === aqui && h([' aria-current="page"'])}>${texto}</a>`)}</nav>`;

const direccion = (quien, dias, ancla = "") => `/trabajo?dias=${dias}${quien ? `&quien=${quien}` : ""}${ancla}`;

function agente({ area, total, porDia, tipos }, { t, idioma, fechas, tope, dias }) {
  const w = t.trabajo;
  const { nombre, quien } = t.areas[area];
  const datos = fechas.map((dia, i) => [fechaCorta(dia, idioma), String(porDia[i])]);
  const resumen = tipos.map(([accion, n]) => `${n} ${(w.tipos[accion] ?? w.tipos.otro)[n === 1 ? 0 : 1]}`).join(" · ");
  return h`<li class="agente de-${area}"><div class="agente-tope"><span class="icono">${dibujo(area)}</span><h3><a href="${direccion(area, dias, "#registro")}">${quien}</a>${nombre !== quien && h`<span class="suave">${nombre}</span>`}</h3><strong class="num">${total}</strong></div>
<div class="plano barras" data-grafica="${JSON.stringify(datos)}" role="img" aria-label="${w.grafica(quien, total, dias)}">${porDia.map((n) => h`<i style="height:${n ? Math.max(6, (n / tope) * 100).toFixed(1) : 0}%"></i>`)}</div>
<div class="eje"><span>${fechaCorta(fechas[0], idioma)}</span><span>${w.hoy}</span></div><p class="suave chica">${resumen || w.nada}</p></li>`;
}

const esMonto = /^\d+$/;
// Status words are internal; the sentence already says what happened.
const cambios = (x, idioma) =>
  [x.antes, x.despues]
    .filter((v) => /\d/.test(v ?? ""))
    .map((v) => v.split(" · ").map((parte) => (esMonto.test(parte) ? dinero(Number(parte), idioma) : parte)).join(" · "))
    .join(" → ");

function detalle(x, { idioma, hora }) {
  const partes = [x.texto && h`“${x.texto}”`, x.factura_id && h`<a href="/factura/${x.factura_id}">${codigoDe(x)}</a>`, x.cliente, cambios(x, idioma)].filter(Boolean);
  return h`<p class="suave chica detalle">${partes.map((parte) => h`<span>${parte}</span>`)}<time datetime="${x.cuando}">${hora.format(new Date(x.cuando))}</time></p>`;
}

function renglon({ quien, accion, lista }, todo) {
  const { t } = todo;
  const tu = quien === "persona";
  const [el, ella, uno, varios] = t.trabajo.hizo[accion] ?? t.trabajo.hizo.otro;
  const frase = h`<strong>${tu ? t.por.persona : t.areas[quien].quien}</strong> ${tu ? ella : el} ${lista.length === 1 ? uno : varios.replace("#", lista.length)}`;
  const icono = h`<span class="icono">${dibujo(tu ? "persona" : quien)}</span>`;
  if (lista.length === 1) return h`<li class="acto de-${tu ? "negocio" : quien}">${icono}<div><p>${frase}</p>${detalle(lista[0], todo)}</div></li>`;
  return h`<li class="acto de-${tu ? "negocio" : quien}">${icono}<details><summary>${frase}</summary><div>${lista.map((x) => detalle(x, todo))}</div></details></li>`;
}

export function paginaTrabajo({ idioma, negocio, trabajo, quien }) {
  const t = TEXTOS[idioma];
  const w = t.trabajo;
  const { hoy, dias, fechas, hechos } = trabajo;
  const equipo = sumarEquipo(trabajo);
  const tope = Math.max(1, ...equipo.flatMap((x) => x.porDia));
  const tuyos = hechos.filter((x) => x.quien === "persona").length;
  const elegidos = quien ? hechos.filter((x) => x.quien === quien) : hechos;
  const todo = { t, idioma, hora: new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-US", { timeStyle: "short", timeZone: negocio.zona }) };
  const nombreDia = (dia) => (dia === hoy ? w.hoy : dia === sumarDias(hoy, -1) ? w.ayer : fechaCorta(dia, idioma));
  const opcion = (id, texto) => h`<a class="ficha boton de-${id === "persona" ? "negocio" : id || "negocio"}" href="${direccion(id, dias, "#registro")}"${id === quien && h([' aria-current="true"'])}>${id && h`<i class="punto"></i>`}${texto}</a>`;
  return h`<div class="cabeza banda"><div><h1>${w.titulo}</h1><p>${w.resumen(hechos.length - tuyos, tuyos, dias)}</p></div><a class="boton" href="/">${t.irOficina}</a></div>
${pestanas("/trabajo", t)}
<section><div class="cabeza-corta"><h2>${w.cadaAgente}</h2><nav class="periodo" aria-label="${w.periodo}">${PERIODOS.map((n) => h`<a href="${direccion(quien, n)}"${n === dias && h([' aria-current="true"'])}>${w.dias(n)}</a>`)}</nav></div>
<p class="suave">${w.escala}</p>
<ul class="agentes">${equipo.map((x) => agente(x, { t, idioma, fechas, tope, dias }))}</ul></section>
<section id="registro"><h2>${w.registro}</h2><nav class="fichas quienes" aria-label="${w.deQuien}">${opcion("", w.todos)}${opcion("persona", t.por.persona)}${EQUIPO.map((area) => opcion(area, t.areas[area].quien))}</nav>
${elegidos.length ? agrupar(elegidos).map(({ dia, grupos }) => h`<h3 class="dia-registro">${nombreDia(dia)}</h3><ul class="registro">${grupos.map((g) => renglon(g, todo))}</ul>`) : h`<p class="suave vacio">${w.sinNada}</p>`}
<p class="suave chica privado">${w.nota}</p></section>`;
}
