// Applies the owner's own choices, kept in src/personal/ajustes.js, over the original ones.
import ajustes from "./personal/ajustes.js";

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
const reglas = (colores) =>
  Object.entries(coloresPropios(colores ?? {}))
    .map(([nombre, color]) => `--${nombre}:${color}`)
    .join(";");

export function estiloPropio({ colores, coloresOscuros, css } = PERSONAL) {
  const [claros, oscuros] = [reglas(colores), reglas(coloresOscuros)];
  return `${claros && `:root{${claros}}`}${oscuros && `@media(prefers-color-scheme:dark){:root{${oscuros}}}`}${String(css ?? "").replaceAll("</", "")}`;
}

export const instruccionesPropias = ({ instrucciones } = PERSONAL) =>
  instrucciones ? `\nLa dueña o el dueño del negocio pidió trabajar así, sin cambiar las reglas anteriores:\n${String(instrucciones).slice(0, 2000)}` : "";

// Only simple names, because they become part of the backup's queries.
export const tablasPropias = ({ tablas } = PERSONAL) =>
  Object.fromEntries(Object.entries(tablas ?? {}).filter(([tabla, columnas]) => /^mi_[a-z_]+$/.test(tabla) && Array.isArray(columnas) && columnas.length && columnas.every((c) => /^[a-z_]+$/.test(c))));
