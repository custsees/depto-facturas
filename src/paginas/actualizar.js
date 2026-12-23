// Every version of the office: what it is missing and how that would improve it, what it already has and how to
// use it, and the three things the owner can do with a new one.
import { CUALES } from "../datos/actualizaciones.js";
import { TEXTOS, fecha } from "../textos.js";
import { forma, h } from "./html.js";

export const VER = ["todas", "faltan", "tengo"];

const decidir = (que, texto, clase, campos = {}) => forma("/actualizar/decidir", { que, ...campos }, h`<button class="${clase}">${texto}</button>`);

// The card in the office. It never covers the work: it goes after what needs the person.
export function avisoVersion(a, idioma) {
  if (!a?.mostrar) return "";
  const t = TEXTOS[idioma].version;
  const [nueva] = a.nuevas;
  return h`<section class="tarjeta version"><p class="marca-area">${t.hayNueva}</p><p><strong>${nueva[idioma].titulo}</strong></p>
<div class="fila"><a class="boton claro" href="/actualizar">${t.verQueTrae}</a>${decidir("despues", t.luego, "texto", { ruta: "/" })}</div></section>`;
}

// What it looked like and what it will look like, when the version has pictures.
const fotos = (x, idioma) => {
  const hay = CUALES.filter((cual) => x[idioma][cual]);
  return hay.length ? h`<div class="fotos">${hay.map((cual) => h`<figure><img src="/actualizar/foto?version=${x.version}&cual=${cual}" alt="${x[idioma][cual]}" width="960" height="600" loading="lazy"><figcaption><strong>${TEXTOS[idioma].version.foto[cual]}</strong> ${x[idioma][cual]}</figcaption></figure>`)}</div>` : "";
};

const dia = (cuando, idioma) => fecha(cuando.slice(0, 10), idioma);
const cuantas = (lista, idioma) => lista.reduce((n, x) => n + (x[idioma].funciones?.length ?? 0), 0);

// A version from a list without its features still says what it changed.
function funciones(x, idioma, t) {
  const suyas = x[idioma].funciones;
  if (!suyas?.length) return h`<ul class="pasos-lista">${x[idioma].cambios.map((c) => h`<li>${c}</li>`)}</ul>`;
  return h`<ul class="funciones">${suyas.map((f) => h`<li><div><strong>${f.nombre}</strong><p>${f.mejora}</p><p class="suave chica">${x.tiene ? t.comoSeUsa : t.comoSeUsara} ${f.uso}</p></div>${x.tiene && f.ruta && h`<a class="boton claro" href="${f.ruta}" aria-label="${t.abrir}: ${f.nombre}">${t.abrir}</a>`}</li>`)}</ul>`;
}

const faltante = (x, idioma, t) =>
  h`<article class="tarjeta"><div class="renglon"><h3>${x[idioma].titulo}</h3><span class="ficha-tipo ${x.estado}">${t.estados[x.estado]}</span></div><p class="suave chica">${x.version} · ${fecha(x.fecha, idioma)} · ${t.tipos[x.tipo]}</p>${funciones(x, idioma, t)}${fotos(x, idioma)}<p class="suave chica">${t.datos[x.datos]}</p></article>`;

const instalada = (x, idioma, t, abierta) =>
  h`<details class="tarjeta tengo"${abierta && h([" open"])}><summary><strong>${x[idioma].titulo}</strong><span class="suave chica">${x.version} · ${t.cuantas(cuantas([x], idioma))} · ${x.desde ? t.desde(dia(x.desde, idioma)) : t.incluida}${x.saltadaEl && ` · ${t.saltaste(dia(x.saltadaEl, idioma))}`}</span></summary><div>${funciones(x, idioma, t)}${fotos(x, idioma)}</div></details>`;

function instalar(a, idioma, t) {
  const frase = t.frase(a.ultima);
  return h`<div><section class="pila"><h2>${t.instalar}</h2>${a.nuevas.length > 1 && h`<p>${t.unaBasta(a.ultima)}</p>`}<ol class="pasos-lista amplia"><li><p>${t.paso1}</p><p><a class="boton claro" href="/copia" download>${TEXTOS[idioma].descargar}</a></p></li><li><p>${t.paso2}</p><p class="frase"><code>${frase}</code><button class="claro" type="button" data-copiar="${frase}" data-listo="${TEXTOS[idioma].copiado}">${TEXTOS[idioma].copiar}</button></p></li><li><p>${t.paso3}</p></li></ol></section>
<section class="pila"><h2>${t.otra}</h2>${a.saltada || a.despues ? h`<p>${a.saltada ? t.laSaltaste : t.loDejaste}</p><div class="fila">${decidir("avisar", t.avisarOtra, "claro")}</div>` : h`<p class="suave">${t.otraTexto}</p><div class="fila">${decidir("despues", t.despues, "claro")}${decidir("saltar", t.saltar, "claro", { version: a.ultima })}</div>`}</section></div>`;
}

export function paginaActualizar({ idioma, a, ver }) {
  const t = TEXTOS[idioma].version;
  const [faltan, tengo] = [a.historia.filter((x) => !x.tiene), a.historia.filter((x) => x.tiene)];
  const n = { faltan: cuantas(faltan, idioma), tengo: cuantas(tengo, idioma) };
  const elegido = VER.includes(ver) ? ver : "todas";
  const total = { todas: n.faltan + n.tengo, ...n };
  const titulo = n.faltan ? t.teFaltan(n.faltan) : a.ultima ? t.titulo(a.ultima) : t.alDia;
  return h`<div class="cabeza banda"><div><h1>${titulo}</h1><p class="suave">${t.tienes(a.actual)} ${n.tengo > 0 && t.conFunciones(n.tengo)}</p></div>${forma("/actualizar/buscar", {}, h`<button class="boton">${t.buscar}</button>`)}</div>
${total.todas > 0 && h`<nav class="filtros" aria-label="${t.filtrar}">${VER.map((v) => h`<a href="/actualizar${v !== "todas" && `?ver=${v}`}"${v === elegido && h([' aria-current="page"'])}>${t.filtros[v]} (${total[v]})</a>`)}</nav>`}
${elegido !== "tengo" && (faltan.length ? h`<div class="dos"><section class="pila"><h2>${t.loQueFalta}</h2><p class="suave">${t.nadaCambia}</p>${faltan.map((x) => faltante(x, idioma, t))}</section>${instalar(a, idioma, t)}</div>` : h`<section class="pila"><h2>${t.loQueFalta}</h2><p>${tengo.length ? t.nadaFalta : t.sinLista}</p></section>`)}
${elegido !== "faltan" && tengo.length > 0 && h`<section class="pila corta-lista"><h2>${t.loQueTengo}</h2><p class="suave">${t.tocaVersion}</p>${tengo.map((x, i) => instalada(x, idioma, t, i === 0 || elegido === "tengo"))}</section>`}
<section class="pila"><h2>${t.avisos}</h2><p class="suave">${t.avisosTexto}</p><div class="fila">${a.avisar ? decidir("callar", t.callar, "claro") : decidir("avisar", t.encender, "claro")}</div></section>`;
}
