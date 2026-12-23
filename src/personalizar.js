// Applies the owner's own choices, kept in src/personal/ajustes.js, over the original ones.
import { porTema } from "./paginas/estilo.js";
import ajustes from "./personal/ajustes.js";

const AREAS = ["facturas", "cobros", "pagos", "cuentas", "flujo", "nora"];

// The tests check the original office, whatever the owner changed.
export const PERSONAL = globalThis.AJUSTES_DE_PRUEBA ?? ajustes;

// Changes only what already exists and has the same type, so a typing mistake can't break a page.
export function mezclar(base, cambios, camino = "") {
  for (const [nombre, valor] of Object.entries(cambios ?? {})) {
    const actual = Object.hasOwn(base, nombre) ? base[nombre] : undefined;
    const lista = Array.isArray(actual);
    if (typeof actual !== typeof valor || valor === null || lista !== Array.isArray(valor)) console.warn(`Ajuste sin efecto: ${camino}${nombre}`);
    else if (typeof valor === "object" && !lista) mezclar(actual, valor, `${camino}${nombre}.`);
    else base[nombre] = valor;
  }
  return base;
}

export function personalizarTextos(textos, { textos: propios, equipo } = PERSONAL) {
  const areas = Object.fromEntries(Object.entries(equipo ?? {}).map(([area, quien]) => [area, { quien }]));
  for (const idioma of ["es", "en"]) mezclar(mezclar(textos[idioma], { areas }), propios?.[idioma]);
}

export const coloresPropios = (colores = PERSONAL.colores) =>
  Object.fromEntries(Object.entries(colores ?? {}).filter(([nombre, color]) => /^[a-z]+$/.test(nombre) && /^#[0-9a-f]{6}$/i.test(color)));
// Black or white letters, whichever reads better on top of that color.
const letras = (color) => {
  const [r, g, b] = [1, 3, 5].map((i) => (Number.parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#0c0c0c" : "#ffffff";
};
const reglas = (colores) =>
  Object.entries(coloresPropios(colores ?? {}))
    .map(([nombre, color]) => `--${nombre}:${color}${AREAS.includes(nombre) ? `;--en-${nombre}:${letras(color)}` : ""}`)
    .join(";");

export function estiloPropio({ colores, coloresOscuros, css } = PERSONAL) {
  return `${porTema(reglas(colores), reglas(coloresOscuros))}${String(css ?? "").replaceAll("</", "")}`;
}

export const instruccionesPropias = ({ instrucciones } = PERSONAL) =>
  instrucciones ? `\nLa dueña o el dueño del negocio pidió trabajar así, sin cambiar las reglas anteriores:\n${String(instrucciones).slice(0, 2000)}` : "";

// Only simple names, because they become part of the backup's queries.
export const tablasPropias = ({ tablas } = PERSONAL) =>
  Object.fromEntries(Object.entries(tablas ?? {}).filter(([tabla, columnas]) => /^mi_[a-z_]+$/.test(tabla) && Array.isArray(columnas) && columnas.length && columnas.every((c) => /^[a-z_]+$/.test(c))));
