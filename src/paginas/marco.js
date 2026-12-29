import { estiloPropio } from "../personalizar.js";
import { AVISOS, HECHO, TEXTOS } from "../textos.js";
import { VERSION } from "../version.js";
import { ESTILO } from "./estilo.js";
import { forma, h } from "./html.js";

const ICONO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23ff7a1a'/%3E%3Cpath d='M10 7h12v18l-3-2-3 2-3-2-3 2z' fill='%23fffdf6'/%3E%3Cpath d='M13 12h6M13 16h6' stroke='%23ff7a1a' stroke-width='2'/%3E%3C/svg%3E";

// Each section and the area that gives it its color.
const SECCIONES = [["inicio", "/", "nora"], ["tareas", "/tareas", "nora"], ["facturas", "/facturas", "facturas"], ["flujo", "/flujo", "flujo"], ["negocio", "/negocio", "negocio"]];
const DIBUJO_TEMA = {
  claro: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19",
  oscuro: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5",
};

// The shared frame of every page. "aqui" is the open section, "ruta" the address to
// return to, and "tema" the look the person chose: night unless they picked day.
export function marco({ negocio, idioma, tema, titulo, aqui = "", ruta = "/", llena = false, hecho, problema, cuerpo }) {
  const t = TEXTOS[idioma];
  const area = SECCIONES.find(([id]) => id === aqui)?.[2] ?? "nora";
  const luz = tema || "oscuro";
  const estilo = h([ESTILO + estiloPropio()]);
  return `<!doctype html>${h`<html lang="${idioma}" data-tema="${luz}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titulo}</title><link rel="icon" href="${ICONO}"><style>${estilo}</style><link rel="stylesheet" href="/letra.css?v=${VERSION}"><link rel="stylesheet" href="/ciudad.css?v=${VERSION}"><script type="module" src="/app.js?v=${VERSION}"></script></head>
<body${llena && h([' class="llena"'])}><a class="saltar" href="#contenido">${t.saltar}</a>
<header class="tope"><div class="ancho"><strong>${negocio ? negocio.nombre : t.departamento}</strong>
${negocio && h`<nav>${SECCIONES.map(([id, href, de]) => h`<a class="de-${de}" href="${href}"${id === aqui && h([' aria-current="page"'])}>${t.menu[id]}</a>`)}</nav>`}
<div class="ajustes">${forma("/tema", { ruta, idioma }, h`<span class="temas" role="group" aria-label="${t.tema}">${Object.keys(DIBUJO_TEMA).map((x) => h`<button name="tema" value="${x}" aria-pressed="${String(x === luz)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DIBUJO_TEMA[x]}"/></svg><span>${t.temas[x]}</span></button>`)}</span>`)}
${forma("/idioma", { idioma: idioma === "en" ? "es" : "en", ruta }, h`<button lang="${idioma === "en" ? "es" : "en"}">${t.otroIdioma}</button>`)}</div></div></header>
${negocio?.es_ejemplo ? h`<div class="ejemplo"><div class="ancho"><span>${t.ejemploAviso}</span><a href="/empezar">${t.empezarReal}</a></div></div>` : ""}
<main class="ancho de-${area}" id="contenido">
${problema && h`<p class="aviso mal" role="alert">${AVISOS[idioma][problema] ?? AVISOS[idioma].error}</p>`}
${HECHO[idioma][hecho] && h`<p class="aviso" role="status">${HECHO[idioma][hecho]}</p>`}
${cuerpo}</main></body></html>`}`;
}
