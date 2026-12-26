// What the business sells and the messages it sends. The first time, a trade to choose and its prices to check.
import { MAX_MENSAJE, llenarMensaje } from "../datos/servicios.js";
import { OFICIOS, PAQUETES } from "../paquetes.js";
import { TEXTOS } from "../textos.js";
import { enlaceWhatsapp } from "./facturas.js";
import { forma, h, oculto } from "./html.js";

const pestanas = (aqui, t) =>
  h`<nav class="periodo mitades" aria-label="${t.servicio.titulo}">${[["/servicios", t.servicio.menu], ["/mensajes", t.servicio.mensajes]].map(([href, texto]) => h`<a href="${href}"${href === aqui && h([' aria-current="page"'])}>${texto}</a>`)}</nav>`;
const dolares = (centavos) => (centavos / 100).toFixed(2).replace(/\.00$/, "");
export const icono = (oficio, lado = 34) => h`<svg viewBox="0 0 24 24" width="${lado}" height="${lado}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PAQUETES[oficio].icono}"/></svg>`;

export function elegirOficio({ idioma, nuevo }) {
  const w = TEXTOS[idioma].servicio;
  return h`<div class="cabeza banda"><div><h1>${w.elige}</h1><p>${w.eligeTexto}</p></div></div>
<ul class="oficios">${OFICIOS.map((x) => h`<li><a class="tarjeta" href="/servicios?oficio=${x}${nuevo && "&nuevo=1"}">${icono(x)}<strong>${w.oficios[x]}</strong></a></li>`)}</ul>
<p class="fila">${nuevo && h`<a class="boton claro" href="/">${w.ahoraNo}</a>`}<a href="/servicios?ver=lista">${w.propio}</a></p>`;
}

export function revisarPaquete({ idioma, oficio, nuevo }) {
  const t = TEXTOS[idioma];
  const w = t.servicio;
  const { servicios, mensajes } = PAQUETES[oficio];
  return h`<div class="cabeza banda"><div><p class="suave">${w.oficios[oficio]}</p><h1>${w.revisa}</h1><p>${w.revisaTexto}</p></div></div>
<div class="corta">${forma("/servicios/paquete", { oficio, nuevo: nuevo ? "1" : "" }, h`<ul class="lista precios">${servicios.map(([es, en, precio], n) => h`<li><label class="opcion"><input type="checkbox" name="lleva" value="${n}" checked><span>${idioma === "en" ? en : es}</span></label><label class="cuanto"><span class="oculto">${w.precio}: ${idioma === "en" ? en : es}</span><span aria-hidden="true">$</span><input name="precio${n}" inputmode="decimal" maxlength="12" required value="${precio}"></label></li>`)}</ul>
<p class="suave">${w.tambien(mensajes.length)}${oficio === "guarderia" && ` ${w.ninos}`}</p><div class="fila"><button>${w.usar}</button><a href="/servicios?ver=oficios${nuevo && "&nuevo=1"}">${t.volver}</a></div>`)}</div>`;
}

export function listaServicios({ idioma, servicios }) {
  const t = TEXTOS[idioma];
  const w = t.servicio;
  const otro = idioma === "en" ? "es" : "en";
  const nombre = (s, lengua, texto, falta) => h`<label>${texto}<input name="${lengua}" maxlength="160" value="${s[lengua] ?? ""}"${falta && h([" required"])}></label>`;
  const precio = (s) => h`<label>${w.precio}<input name="precio" inputmode="decimal" maxlength="12" required value="${s.precio_centavos === undefined ? "" : dolares(s.precio_centavos)}"></label>`;
  return h`<div class="cabeza banda"><h1>${w.titulo}</h1></div>${pestanas("/servicios", t)}
<div class="corta">${servicios.length ? forma("/servicios/guardar", {}, h`<ul class="lista servicios">${servicios.map((s) => h`<li>${oculto("servicio", s.servicio_id)}<div class="un-servicio">${nombre(s, idioma, w.nombre, true)}${precio(s)}</div><details><summary>${w.enOtro}</summary><div>${nombre(s, otro, w.enOtro)}<button class="texto" name="quitar" value="${s.servicio_id}" formaction="/servicios/quitar" formnovalidate aria-label="${w.quitarEste(s[idioma])}">${w.quitar}</button></div></details></li>`)}</ul><button>${w.guardar}</button>`) : h`<p class="suave vacio">${w.vacio}</p>`}
<details class="cerrados"${!servicios.length && h([" open"])}><summary>${w.agregar}</summary><div>${forma("/servicios/agregar", {}, h`<div class="pila"><div class="un-servicio">${nombre({}, idioma, w.nombre, true)}${precio({})}</div>${nombre({}, otro, w.enOtro)}<button>${t.guardar}</button></div>`)}</div></details>
<p><a href="/servicios?ver=oficios">${w.otroOficio}</a></p></div>`;
}

export function paginaMensajes({ idioma, negocio, mensajes, clientes, para }) {
  const t = TEXTOS[idioma];
  const w = t.mensaje;
  const cliente = clientes.find((c) => c.cliente_id === para);
  const lengua = cliente?.idioma ?? idioma;
  const uno = (m) => {
    const texto = llenarMensaje(m[lengua], { cliente: cliente?.nombre, negocio: negocio.nombre });
    const campo = (x, titulo) => h`<label>${titulo}<textarea name="${x}" maxlength="${MAX_MENSAJE}" required>${m[x]}</textarea></label>`;
    return h`<li class="tarjeta pila"><h2>${m[`titulo_${idioma}`]}</h2><p class="cita" lang="${lengua}">${texto}</p>
<div class="fila"><a class="boton" target="_blank" rel="noreferrer" href="${enlaceWhatsapp(cliente?.telefono ?? "", texto)}">${t.porWhatsapp}</a><button class="claro" type="button" data-copiar="${texto}" data-listo="${t.copiado}">${t.copiar}</button></div>
<details><summary>${w.cambiar}</summary><div>${forma("/mensajes/guardar", { mensaje: m.mensaje_id, para: para || "" }, h`<div class="pila"><p class="suave">${w.huecos}</p>${campo("es", w.enEs)}${campo("en", w.enEn)}<button>${t.guardar}</button></div>`)}</div></details></li>`;
  };
  return h`<div class="cabeza banda"><div><h1>${w.titulo}</h1><p>${mensajes.length ? w.texto : w.vacio}</p></div>${!mensajes.length && h`<a class="boton" href="/servicios?ver=oficios">${t.servicio.elige}</a>`}</div>${pestanas("/mensajes", t)}
${mensajes.length > 0 && h`<form method="get" action="/mensajes" class="para"><label>${w.para}<select name="para" data-mandar><option value="">${w.cualquiera}</option>${clientes.map((c) => h`<option value="${c.cliente_id}"${c.cliente_id === para && h([" selected"])}>${c.nombre}</option>`)}</select></label><button class="claro">${w.elegir}</button></form><ul class="mensajes">${mensajes.map(uno)}</ul>`}`;
}

// The owner's services above the lines of an invoice or an estimate. Tapping one fills a line.
export function serviciosParaElegir({ t, idioma, servicios }) {
  const w = t.servicio;
  if (!servicios.length) return h`<p class="suave chica">${w.elegirOficio} <a href="/servicios">${w.elige}</a></p>`;
  return h`<div data-servicios hidden><p class="suave">${w.toca}</p><div class="fichas">${servicios.map((s) => h`<button class="ficha" type="button" data-es="${s.es}" data-en="${s.en}" data-precio="${dolares(s.precio_centavos)}">${s[idioma]} <span class="num">$${dolares(s.precio_centavos)}</span></button>`)}</div></div><p class="chica"><a href="/servicios?ver=lista">${w.tuyos}</a></p>`;
}
