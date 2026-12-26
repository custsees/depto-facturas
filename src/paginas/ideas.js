// Nora's ideas: one from the owner's numbers and one for their trade, with one button each, and a box to ask for more.
// What the owner is already doing appears with its messages ready and what changed since they started.
import { enIdioma } from "../consejos.js";
import { llenarMensaje } from "../datos/servicios.js";
import { dinero } from "../dinero.js";
import { OFICIOS } from "../paquetes.js";
import { TEXTOS } from "../textos.js";
import { MENSAJES } from "../textosIdeas.js";
import { botonesDeEnvio, enlaceWhatsapp } from "./facturas.js";
import { forma, h, oculto } from "./html.js";
import { rotulo, tarea } from "./oficina.js";
import { copiable } from "./pasos.js";
import { icono } from "./servicios.js";

const AREA = { facturar: "facturas", cobrar: "cobros", seguimiento: "facturas", volver: "cobros", repetir: "facturas", precio: "facturas", deposito: "pagos", depende: "pagos" };

const decidir = (tipo, w) =>
  h`<div class="fila">${forma("/ideas/empezar", { tipo }, h`<button>${w.hacer}</button>`)}${forma("/ideas/no", { tipo }, h`<button class="texto">${w.noSirve}</button>`)}</div>`;

const cuerpoIdea = (x, w) => {
  const i = w.tipos[x.tipo];
  return h`<p>${i.vi(x)}</p><p><strong>${w.haz}.</strong> ${i.haz(x)}</p>${decidir(x.tipo, w)}`;
};
const cuerpoConsejo = ({ tipo, consejo }, idioma, w) => h`<p>${enIdioma(consejo, idioma).texto}</p>${decidir(tipo, w)}`;

// The first one open and the rest closed, so there is one thing to decide.
const unaYMas = (lista, { titulo, cuerpo, mas }) =>
  h`<article class="tarjeta idea"><h3>${titulo(lista[0])}</h3>${cuerpo(lista[0])}</article>
${lista.length > 1 && h`<details class="mas-ideas"><summary>${mas(lista.length - 1)}</summary><div class="pila">${lista.slice(1).map((x) => h`<article class="tarjeta idea"><h3>${titulo(x)}</h3>${cuerpo(x)}</article>`)}</div></details>`}`;

const mensaje = (texto, botones, lengua) => h`<p class="cita" lang="${lengua}">${texto}</p><div class="fila">${botones}</div>`;

// What Nora left ready: a message for each customer, or the page where the next step is.
function preparado(x, { idioma, negocio, t }) {
  const w = t.idea;
  const enlace = (href, texto, clase = "") => h`<a class="boton${clase}" href="${href}">${texto}</a>`;
  if (x.consejo) {
    const texto = enIdioma(x.consejo, idioma).mensaje;
    if (!texto) return "";
    const listo = llenarMensaje(texto, { negocio: negocio.nombre });
    return h`<details><summary>${w.mensajeListo}</summary><div>${mensaje(listo, h`<a class="boton" target="_blank" rel="noreferrer" href="${enlaceWhatsapp("", listo)}">${t.porWhatsapp}</a><button class="claro" type="button" data-copiar="${listo}" data-listo="${t.copiado}">${t.copiar}</button>`, idioma)}<p class="suave chica">${w.eligeEnWhatsapp}</p></div></details>`;
  }
  const unico = { precio: "/facturas/nueva", deposito: "/estimados/nuevo", depende: "/mensajes" }[x.tipo];
  if (unico) return h`<div class="fila">${enlace(unico, w.acciones[x.tipo], " claro")}</div>`;
  return h`<ul class="lista preparado">${x.personas.map((p) => {
    const nombre = p.cliente ?? p.nombre;
    const monto = x.tipo === "cobrar" ? p.saldo : p.total_centavos;
    const cabeza = h`<strong>${nombre}</strong>${monto > 0 && h` <span class="num">${dinero(monto, idioma)}</span>`}`;
    if (p.listo) return h`<li class="renglon"><span>${cabeza}</span><span class="estado">${w.listo}</span></li>`;
    if (x.tipo === "facturar" || x.tipo === "cobrar") return h`<li class="renglon"><span>${cabeza}</span>${enlace(x.tipo === "cobrar" ? `/factura/${p.factura_id}#recordatorio` : `/estimado/${p.estimado_id}`, w.acciones[x.tipo], " claro")}</li>`;
    const lengua = p.cliente_idioma ?? p.idioma;
    const texto = MENSAJES[x.tipo](p, negocio);
    return h`<li><details${x.personas.length === 1 && h([" open"])}><summary>${w.mensajePara(nombre)}</summary><div>${mensaje(texto, h`${botonesDeEnvio(p, texto, negocio.nombre, TEXTOS[idioma])}${x.tipo === "seguimiento" && h`<a href="/estimado/${p.estimado_id}">${w.acciones.seguimiento}</a>`}`, lengua)}</div></details></li>`;
  })}</ul>`;
}

function enCurso(x, { idioma, negocio, t, abierta }) {
  const w = t.idea;
  const titulo = x.consejo ? enIdioma(x.consejo, idioma).titulo : w.tipos[x.tipo].titulo;
  const va = x.consejo ? x.va && w.vaConsejo(x.va) : w.tipos[x.tipo].va(x.va);
  return h`<li class="tarjeta idea" id="idea-${x.idea_id}"><h3>${titulo}</h3><p class="suave chica">${w.empezo(x.dias)}</p><p class="${va ? "va" : "suave"}">${va || w.sinCambio}</p>
<details${x.idea_id === abierta && h([" open"])} class="pasos-idea"><summary>${w.preparado}</summary><div class="pila">${x.consejo && h`<p>${enIdioma(x.consejo, idioma).texto}</p>`}${preparado(x, { idioma, negocio, t })}</div></details>
<div class="fila">${forma("/ideas/terminar", { idea: x.idea_id }, h`<button class="claro">${w.termine}</button><button class="texto" name="que" value="no">${w.dejar}</button>`)}</div></li>`;
}

const elegir = (w, t) =>
  h`<p>${w.oficio.texto}</p>${forma("/ideas/oficio", {}, h`<div class="fichas elegir">${OFICIOS.map((x) => h`<button class="ficha" name="oficio" value="${x}">${icono(x, 22)}${t.servicio.oficios[x]}</button>`)}</div>`)}
<details><summary>${w.oficio.otro}</summary><div>${forma("/ideas/oficio", {}, h`<div class="pila"><label>${w.oficio.elige}<input name="oficio" maxlength="40" required placeholder="${w.oficio.otroEj}"></label><button>${w.oficio.guardar}</button></div>`)}</div></details>`;

function consejos({ oficio, consejos: lista }, idioma, t) {
  const w = t.idea;
  if (!oficio) return h`<section class="pila" id="oficio">${rotulo("nora", w.oficio.elige)}${elegir(w, t)}</section>`;
  const conocido = OFICIOS.includes(oficio);
  return h`<section class="pila" id="oficio">${rotulo("nora", `${w.oficio.titulo}: ${conocido ? t.servicio.oficios[oficio].toLowerCase() : oficio}`)}
${!conocido && h`<p class="suave">${w.oficio.generales}</p>`}
${lista.length ? unaYMas(lista, { titulo: (x) => enIdioma(x.consejo, idioma).titulo, cuerpo: (x) => cuerpoConsejo(x, idioma, w), mas: w.oficio.mas }) : h`<p class="suave">${w.oficio.nada}</p>`}
<details><summary>${w.oficio.cambiar}</summary><div class="pila">${elegir(w, t)}</div></details></section>`;
}

function preguntar({ oficio, conClave, abierta, clave }, idioma, t) {
  const w = t.idea.pregunta;
  const ejemplos = [w.ejemplos[oficio] ?? w.ejemplo, ...w.otras];
  const ruta = "/ideas";
  const caja = h`${forma("/preguntar", { ruta, clave, area: "nora" }, h`<div class="pila"><label>${w.campo}<textarea class="corto" name="texto" rows="2" maxlength="600" required placeholder="${ejemplos[0]}"></textarea></label><button data-espera="${w.pensando}">${t.enviar}</button></div>`)}
<div class="fichas">${ejemplos.map((texto) => forma("/preguntar", { ruta, area: "nora", texto }, h`<button class="ficha" data-espera="${w.pensando}">${texto}</button>`))}</div><p class="suave chica">${w.privado}</p>`;
  return h`<section class="pila" id="preguntar">${rotulo("nora", w.titulo)}${abierta && h`<ul class="respuesta-idea">${tarea(abierta, idioma, { ruta })}</ul>`}
${conClave ? h`<p>${w.texto}</p>${caja}` : h`<p>${w.sinClave}</p>${copiable(w.frase(ejemplos[0]), t)}<p class="suave chica">${w.conClave} <a href="/clave">${t.conectar}</a></p>`}</section>`;
}

export function paginaIdeas({ idioma, negocio, v, conClave, abierta, recien, clave }) {
  const t = TEXTOS[idioma];
  const w = t.idea;
  return h`<div class="cabeza banda"><div><h1>${w.titulo}</h1><p>${w.texto}</p></div></div>
<div class="ideas-partes"><section class="pila" id="numeros">${rotulo(v.vistas.length ? AREA[v.vistas[0].tipo] : "flujo", w.numeros)}
${v.vistas.length ? unaYMas(v.vistas, { titulo: (x) => w.tipos[x.tipo].titulo, cuerpo: (x) => cuerpoIdea(x, w), mas: w.mas }) : h`<p>${v.sinDatos ? w.sinDatos : w.nada}</p>`}</section>
${consejos(v, idioma, t)}</div>
${v.enCurso.length > 0 && h`<section class="pila">${rotulo("nora", w.haciendo)}<ul class="ideas-curso">${v.enCurso.map((x) => enCurso(x, { idioma, negocio, t, abierta: recien }))}</ul><p class="suave chica">${w.dicen}</p></section>`}
${preguntar({ oficio: v.oficio, conClave, abierta, clave }, idioma, t)}
<p class="suave chica pie-ideas">${w.noEs}</p>`;
}
