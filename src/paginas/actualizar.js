// What a new version brings, and the three things the owner can do with it.
import { CUALES } from "../datos/actualizaciones.js";
import { TEXTOS, fecha } from "../textos.js";
import { forma, h } from "./html.js";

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

export function paginaActualizar({ idioma, a }) {
  const t = TEXTOS[idioma].version;
  const frase = t.frase(a.ultima);
  return h`<div class="cabeza banda"><div><h1>${a.ultima ? t.titulo(a.ultima) : t.alDia}</h1><p class="suave">${a.ultima ? t.tienes(a.actual) : t.tienesUltima(a.actual)}</p></div></div>
${a.ultima ? h`<div class="dos"><section class="pila"><h2>${t.queTrae}</h2>
${a.nuevas.map((x) => h`<article class="tarjeta"><div class="renglon"><strong>${x[idioma].titulo}</strong><span class="ficha-tipo ${x.tipo}">${t.tipos[x.tipo]}</span></div><p class="suave chica">${x.version} · ${fecha(x.fecha, idioma)}</p><ul class="pasos-lista">${x[idioma].cambios.map((c) => h`<li>${c}</li>`)}</ul>${fotos(x, idioma)}<p class="suave chica">${t.datos[x.datos]}</p></article>`)}</section>
<div><section class="pila"><h2>${t.instalar}</h2><ol class="pasos-lista amplia"><li><p>${t.paso1}</p><p><a class="boton claro" href="/copia" download>${TEXTOS[idioma].descargar}</a></p></li><li><p>${t.paso2}</p><p class="frase"><code>${frase}</code><button class="claro" type="button" data-copiar="${frase}" data-listo="${TEXTOS[idioma].copiado}">${TEXTOS[idioma].copiar}</button></p></li><li><p>${t.paso3}</p></li></ol></section>
<section class="pila"><h2>${t.otra}</h2>${a.saltada || a.despues ? h`<p>${a.saltada ? t.laSaltaste : t.loDejaste}</p><div class="fila">${decidir("avisar", t.avisarOtra, "claro")}</div>` : h`<p class="suave">${t.otraTexto}</p><div class="fila">${decidir("despues", t.despues, "claro")}${decidir("saltar", t.saltar, "claro", { version: a.ultima })}</div>`}</section></div></div>` : ""}
<section class="pila"><h2>${t.avisos}</h2><p class="suave">${t.avisosTexto}</p><div class="fila">${forma("/actualizar/buscar", {}, h`<button class="claro">${t.buscar}</button>`)}${a.avisar ? decidir("callar", t.callar, "texto") : decidir("avisar", t.encender, "texto")}</div></section>`;
}
