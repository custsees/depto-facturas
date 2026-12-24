import { PERMISOS, ZONAS } from "../datos/negocio.js";
import { TEXTOS } from "../textos.js";
import { VERSION } from "../version.js";
import { resumenClave } from "./clave.js";
import { forma, h, oculto } from "./html.js";

const RECOMENDADO = {
  es: { nombre: "Mi negocio", zona: "America/Chicago", dias_pago: "15", formas_pago: "Zelle, efectivo o cheque", impuesto: "0", primer_numero: "1", saldo: "0", permiso: "lectura" },
  en: { nombre: "My business", zona: "America/Chicago", dias_pago: "15", formas_pago: "Zelle, cash or check", impuesto: "0", primer_numero: "1", saldo: "0", permiso: "lectura" },
};

function campo(id, valor, t, detectar) {
  const [pregunta, ayuda] = t.campos[id];
  const texto = h`${pregunta}<small>${ayuda}</small>`;
  if (id === "permiso") {
    return h`<fieldset><legend class="etiqueta">${texto}</legend>${PERMISOS.map((p) => h`<label class="opcion"><input type="radio" name="permiso" value="${p}"${p === valor && h([" checked"])}><span>${t.permisos[p][0]}<span>${t.permisos[p][1]}</span></span></label>`)}</fieldset>`;
  }
  if (id === "zona") {
    const zonas = ZONAS.includes(valor) ? ZONAS : [...ZONAS, valor];
    return h`<label>${texto}<select name="zona"${detectar && h([" data-detectar"])}>${zonas.map((z) => h`<option value="${z}"${z === valor && h([" selected"])}>${t.zonas[ZONAS.indexOf(z)] ?? z}</option>`)}</select></label>`;
  }
  const extra = { nombre: h` maxlength="80" autocomplete="organization"`, formas_pago: h` maxlength="200"`, dias_pago: h` inputmode="numeric" maxlength="3"`, primer_numero: h` inputmode="numeric" maxlength="6"` }[id] ?? h` inputmode="decimal" maxlength="14"`;
  return h`<label>${texto}<input name="${id}" value="${valor}"${id !== "formas_pago" && h([" required"])}${extra}></label>`;
}

// Nora's eight questions. With JavaScript they appear one at a time; without it, as a single form.
export function bienvenida({ idioma, negocio, datos }) {
  const t = TEXTOS[idioma];
  const recomendado = RECOMENDADO[idioma];
  const valores = datos ?? { ...recomendado, nombre: "" };
  const ids = Object.keys(recomendado);
  return h`<div class="nora"><h1>${t.hola}</h1><p class="corta" style="margin-top:.75rem">${negocio ? t.bienvenidaReal : t.bienvenida}</p>
<form method="post" action="/negocio/guardar" data-pasos="${JSON.stringify(ids.map((_, i) => t.pregunta(i + 1, ids.length)))}">${oculto("idioma", idioma)}
${ids.map((id) => h`<div class="paso" data-paso data-recomendado="${recomendado[id]}">${campo(id, valores[id] ?? "", t, !datos)}</div>`)}
<div class="pasos-pie"><p class="suave" data-cuenta aria-live="polite" hidden></p><div class="fila"><button type="button" class="claro" data-antes hidden>${t.anterior}</button><button type="button" data-despues hidden>${t.siguiente}</button><button data-fin>${t.terminar}</button><button type="button" class="texto" data-nose hidden>${t.noSe}</button></div></div></form>
${!negocio && h`<section class="corta pila">${forma("/ejemplos", { idioma }, h`<input type="hidden" name="zona" value="America/Chicago" data-zona><button class="claro">${t.probar}</button>`)}<details><summary>${t.restaurarInicio}</summary><div>${restaurar(t)}</div></details></section>`}</div>`;
}

const restaurar = (t) =>
  h`<form method="post" action="/restaurar" enctype="multipart/form-data" class="pila"><p class="suave">${t.restaurarTexto}</p><label>${t.archivo}<input type="file" name="archivo" accept="application/json,.json" required></label><button class="claro">${t.restaurar}</button></form>`;

// What the owner's customers see: the logo and the button to pay. "enlace" is what the person typed, if it was wrong.
function marca({ t, negocio, logo, enlace }) {
  const w = t.marca;
  return h`<section class="pila" id="marca"><h2>${w.titulo}</h2><p class="suave">${w.texto}</p>
${logo && h`<p><img class="logo" src="${logo}" alt="${w.logoActual}"></p>`}
<form method="post" action="/marca/logo" enctype="multipart/form-data" class="pila"><label>${w.logo}<small>${w.logoAyuda}</small><input type="file" name="logo" accept="image/*" required data-logo></label><button class="claro">${w.guardarLogo}</button></form>
${logo && forma("/marca/logo/quitar", {}, h`<button class="texto">${w.quitarLogo}</button>`)}
${forma("/marca/enlace", {}, h`<div class="pila"><label>${w.enlace}<small>${w.enlaceAyuda}</small><input name="enlace" inputmode="url" maxlength="200" autocomplete="off" placeholder="https://paypal.me/" value="${enlace ?? negocio.enlace_pago}"></label><button>${w.guardarEnlace}</button></div>`)}
${negocio.enlace_pago && h`<p><a href="${negocio.enlace_pago}" target="_blank" rel="noreferrer">${w.probarEnlace}</a></p><p class="suave">${w.pago}</p>`}
<details><summary>${w.como}</summary><div class="pila"><ul class="pasos-lista">${w.pasos.map(([nombre, texto]) => h`<li><strong>${nombre}.</strong> ${texto}</li>`)}</ul><p class="suave">${w.costo}</p></div></details>
<p class="suave">${w.seguro}</p></section>`;
}

export function miNegocio({ idioma, negocio, clave, logo, datos, enlace }) {
  const t = TEXTOS[idioma];
  const valores = datos ?? { ...negocio, impuesto: String(negocio.impuesto_pb / 100) };
  const ids = ["nombre", "zona", "dias_pago", "formas_pago", "impuesto", "primer_numero", "permiso"];
  return h`<div class="cabeza banda"><h1>${t.miNegocio}</h1></div><div class="dos"><div><section class="pila"><h2>${t.datos}</h2>
${negocio.es_ejemplo ? h`<p>${t.ejemploAviso}</p><div class="fila"><a class="boton" href="/empezar">${t.empezarReal}</a>${forma("/ejemplos/quitar", {}, h`<button class="claro">${t.quitarEjemplos}</button>`)}</div>${forma("/permiso", {}, h`<div class="pila">${campo("permiso", negocio.permiso, t)}<button>${t.guardar}</button></div>`)}` : forma("/negocio/guardar", { idioma }, h`<div class="pila" style="display:grid;gap:1rem">${ids.map((id) => campo(id, valores[id], t))}<div><button>${t.guardar}</button></div></div>`)}</section>
${marca({ t, negocio, logo, enlace })}</div>
<div><section class="pila" id="equipo"><h2>${t.equipoIA}</h2>${resumenClave(clave, idioma)}<p class="suave">${t.iaPrivado}</p></section>
<section class="pila" id="chatgpt"><h2>${t.chatgpt.titulo}</h2><p>${t.chatgpt.texto}</p><ul class="frases">${t.chatgpt.frases.map((frase) => h`<li class="frase"><code>${frase}</code><button class="claro" type="button" data-copiar="${frase}" data-listo="${t.copiado}">${t.copiar}</button></li>`)}</ul><p class="suave">${t.chatgpt.nota}</p></section>
<section class="pila"><h2>${t.servicio.titulo}</h2><p class="suave">${t.servicio.corto}</p><a class="boton claro" href="/servicios">${t.servicio.ver}</a></section>
<section class="pila"><h2>${t.manana.titulo}</h2><p class="suave">${t.manana.texto}</p><a class="boton claro" href="/manana">${t.manana.ver}</a></section>
<section class="pila"><h2>${t.copia}</h2><p class="suave">${t.copiaTexto}</p><a class="boton claro" href="/copia" download>${t.descargar}</a></section>
<section class="pila"><h2>${t.version.seccion}</h2><p class="suave">${t.version.tienes(VERSION)}</p><a class="boton claro" href="/actualizar">${t.version.ver}</a></section>
<section class="pila"><h2>${t.noPoner}</h2><p class="suave">${t.noPonerTexto}</p></section>
<section class="pila"><h2>${t.trabajo.titulo}</h2><p class="suave">${t.trabajo.corto}</p><a class="boton claro" href="/trabajo">${t.trabajo.ver}</a></section></div></div>`;
}
