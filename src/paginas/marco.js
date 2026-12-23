import { estiloPropio } from "../personalizar.js";
import { AVISOS, HECHO, TEXTOS } from "../textos.js";
import { VERSION } from "../version.js";
import { ESTILO } from "./estilo.js";
import { forma, h } from "./html.js";

const ICONO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23e4572e'/%3E%3Cpath d='M10 7h12v18l-3-2-3 2-3-2-3 2z' fill='%23fffdf6'/%3E%3Cpath d='M13 12h6M13 16h6' stroke='%23e4572e' stroke-width='2'/%3E%3C/svg%3E";

// The shared frame of every page. "aqui" is the open section and "ruta" the address to return to.
export function marco({ negocio, idioma, titulo, aqui = "", ruta = "/", llena = false, hecho, problema, cuerpo }) {
  const t = TEXTOS[idioma];
  const enlaces = [["inicio", "/"], ["tareas", "/tareas"], ["facturas", "/facturas"], ["flujo", "/flujo"], ["negocio", "/negocio"]];
  const estilo = h([ESTILO + estiloPropio()]);
  return `<!doctype html>${h`<html lang="${idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titulo}</title><link rel="icon" href="${ICONO}"><style>${estilo}</style><link rel="stylesheet" href="/letra.css?v=${VERSION}"><script type="module" src="/app.js?v=${VERSION}"></script></head>
<body${llena && h([' class="llena"'])}><a class="saltar" href="#contenido">${t.saltar}</a>
<header class="tope"><div class="ancho"><strong>${negocio ? negocio.nombre : t.departamento}</strong>
${negocio && h`<nav>${enlaces.map(([id, href]) => h`<a href="${href}"${id === aqui && h([' aria-current="page"'])}>${t.menu[id]}</a>`)}</nav>`}
${forma("/idioma", { idioma: idioma === "en" ? "es" : "en", ruta }, h`<button lang="${idioma === "en" ? "es" : "en"}">${t.otroIdioma}</button>`)}</div></header>
${negocio?.es_ejemplo ? h`<div class="ejemplo"><div class="ancho"><span>${t.ejemploAviso}</span><a href="/empezar">${t.empezarReal}</a></div></div>` : ""}
<main class="ancho" id="contenido">
${problema && h`<p class="aviso mal" role="alert">${AVISOS[idioma][problema] ?? AVISOS[idioma].error}</p>`}
${HECHO[idioma][hecho] && h`<p class="aviso" role="status">${HECHO[idioma][hecho]}</p>`}
${cuerpo}</main></body></html>`}`;
}
