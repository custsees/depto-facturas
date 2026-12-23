// What's new for the office, in one answer: yes or no. If yes, what it brings and one button to get it.
// Version numbers and settings wait at the bottom, for whoever looks for them.
import { CUALES } from "../datos/actualizaciones.js";
import { AREAS } from "../oficina.js";
import { TEXTOS, fecha } from "../textos.js";
import { forma, h } from "./html.js";
import { dibujo } from "./oficina.js";

const GRUPOS = ["nora", ...AREAS, "negocio"];

const decidir = (que, texto, clase, campos = {}) => forma("/actualizar/decidir", { que, ...campos }, h`<button class="${clase}">${texto}</button>`);

// The card in the office. It never covers the work: it goes after what needs the person.
export function avisoVersion(a, idioma) {
  if (!a?.mostrar) return "";
  const t = TEXTOS[idioma].version;
  const [nueva] = a.nuevas;
  return h`<section class="tarjeta version"><p class="marca-area">${t.hayNueva}</p><p><strong>${nueva[idioma].titulo}</strong></p>
<div class="fila"><a class="boton claro" href="/actualizar">${t.verQueTrae}</a>${decidir("despues", t.luego, "texto", { ruta: "/" })}</div></section>`;
}

// A version from a list without its features still says what it changed.
const queHace = (x, idioma) => x[idioma].funciones ?? [{ nombre: x[idioma].titulo, mejora: x[idioma].cambios.join(" "), uso: "", ruta: "", area: "negocio" }];
const cosas = (lista, idioma) => lista.flatMap((x) => queHace(x, idioma));

const mejoras = (lista) => h`<ul class="mejoras">${lista.map((f) => h`<li><strong>${f.nombre}</strong>${f.mejora && h`<p>${f.mejora}</p>`}</li>`)}</ul>`;

// What it will look like, from the newest version that has pictures.
function fotos(faltan, idioma, t) {
  const x = faltan.find((v) => CUALES.some((cual) => v[idioma][cual]));
  if (!x) return "";
  return h`<details><summary>${t.verFotos}</summary><div class="fotos">${CUALES.filter((cual) => x[idioma][cual]).map((cual) => h`<figure><img src="/actualizar/foto?version=${x.version}&cual=${cual}" alt="${x[idioma][cual]}" width="960" height="600" loading="lazy"><figcaption><strong>${t.foto[cual]}</strong> ${x[idioma][cual]}</figcaption></figure>`)}</div></details>`;
}

function loNuevo(a, faltan, idioma, t) {
  const [nuevas, saltadas] = [faltan.filter((x) => x.estado !== "saltada"), faltan.filter((x) => x.estado === "saltada")];
  return h`<section class="tarjeta novedad">${nuevas.length > 0 && mejoras(cosas(nuevas, idioma))}
${saltadas.length > 0 && h`${nuevas.length > 0 && h`<h2>${t.dijisteNo}</h2>`}${mejoras(cosas(saltadas, idioma))}`}
${fotos(faltan, idioma, t)}
<div class="fila"><a class="boton" href="/actualizar?ver=poner">${t.loQuiero}</a>${!a.saltada && !a.despues && h`${decidir("despues", t.luego, "claro")}${decidir("saltar", t.noGracias, "texto", { version: a.ultima })}`}</div>
<p class="suave">${a.saltada ? t.quedoNo : a.despues ? t.quedoLuego : t.nadaCambia}</p></section>`;
}

// What the office already does, by area, closed and starting with the basics, so the page stays short.
function yaHace(tengo, idioma, t) {
  const todas = cosas(tengo.toReversed(), idioma);
  const nombre = { ...Object.fromEntries(AREAS.map((x) => [x, TEXTOS[idioma].areas[x].nombre])), ...t.grupos };
  const grupos = GRUPOS.map((area) => [area, todas.filter((f) => (GRUPOS.includes(f.area) ? f.area : "negocio") === area)]).filter(([, lista]) => lista.length);
  return h`<section class="pila corta-lista"><h2>${t.yaHace(todas.length)}</h2><p class="suave">${t.tocaParte}</p>${grupos.map(([area, lista]) => h`<details class="tarjeta parte de-${area}"><summary><span class="icono">${dibujo(area)}</span><strong>${nombre[area]}</strong></summary><ul>${lista.map((f) => h`<li>${f.ruta ? h`<a href="${f.ruta}"><strong>${f.nombre}</strong></a>` : h`<strong>${f.nombre}</strong>`}<p class="suave">${f.uso}</p></li>`)}</ul></details>`)}</section>`;
}

const dia = (cuando, idioma) => fecha(cuando.slice(0, 10), idioma);

const buscar = (t, clase) => forma("/actualizar/buscar", {}, h`<button class="${clase}">${t.buscar}</button>`);

function masOpciones(a, hayAlgo, idioma, t) {
  const estado = (x) => (x.tiene ? (x.desde ? t.desde(dia(x.desde, idioma)) : t.laTienes) : t.estados[x.estado]);
  return h`<details class="mas"><summary>${t.masOpciones}</summary><div class="pila"><p>${t.tienes(a.actual)}</p>${a.historia.length > 0 && h`<ul class="historial">${a.historia.map((x) => h`<li><span>${x.version}</span><span>${estado(x)}${x.tiene && x.saltadaEl && ` ${t.saltaste(dia(x.saltadaEl, idioma))}`}</span></li>`)}</ul>`}
<p class="suave">${t.avisosTexto}</p><div class="fila">${hayAlgo && buscar(t, "claro")}${a.avisar ? decidir("callar", t.callar, "claro") : decidir("avisar", t.encender, "claro")}</div></div></details>`;
}

// Three steps on a page of their own, each with one button.
function poner(a, idioma, t) {
  const c = TEXTOS[idioma];
  const frase = t.frase(a.ultima);
  const paso = (n, titulo, texto, boton) => h`<li class="tarjeta paso-clave"><b class="numero" aria-hidden="true">${n}</b><div class="pila"><h2>${titulo}</h2><p>${texto}</p>${boton}</div></li>`;
  return h`<p class="volver-atras"><a href="/actualizar">← ${t.volver}</a></p><div class="cabeza banda"><div><h1>${t.ponerlo}</h1><p class="suave">${t.ponerloTexto}</p></div></div>
<ol class="guia-clave corta-clave">${paso(1, ...t.pasos[0], h`<p><a class="boton" href="/copia" download>${c.descargar}</a></p>`)}
${paso(2, ...t.pasos[1], h`<p><button type="button" data-copiar="${frase}" data-listo="${c.copiado}">${t.copiarMensaje}</button></p><details><summary>${t.verMensaje}</summary><p class="frase"><code>${frase}</code></p></details>`)}
${paso(3, ...t.pasos[2], h`<p><a class="boton" href="https://chatgpt.com" target="_blank" rel="noopener noreferrer">${t.abrirChat}</a></p>`)}</ol>
<p class="corta-clave">${t.tranquilo}</p>`;
}

export function paginaActualizar({ idioma, a, ver }) {
  const t = TEXTOS[idioma].version;
  if (ver === "poner" && a.ultima) return poner(a, idioma, t);
  const [faltan, tengo] = [a.historia.filter((x) => !x.tiene), a.historia.filter((x) => x.tiene)];
  const n = cosas(faltan, idioma).length;
  const texto = n ? (a.nuevas.some((x) => x.tipo === "importante") ? t.importante : "") : tengo.length ? t.nadaFalta : t.sinLista;
  return h`<div class="cabeza banda"><div><h1>${n ? (a.saltada ? t.puedesAgregar(n) : t.hayCosas(n)) : tengo.length ? t.alDia : t.seccion}</h1>${texto && h`<p class="suave">${texto}</p>`}</div>${!n && buscar(t, "boton")}</div>
${n > 0 && loNuevo(a, faltan, idioma, t)}
${tengo.length > 0 && yaHace(tengo, idioma, t)}
${masOpciones(a, n > 0, idioma, t)}`;
}
