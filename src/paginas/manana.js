// The morning message: what it says today, when the owner wants it, and how to leave it running in ChatGPT.
import { DIAS_DE, HORAS } from "../datos/manana.js";
import { TEXTOS, horaCorta } from "../textos.js";
import { forma, h } from "./html.js";

const copiable = (texto, t) => h`<div class="frase copiable"><code>${texto}</code><button class="claro" type="button" data-copiar="${texto}" data-listo="${t.copiado}">${t.copiar}</button></div>`;
const paso = (n, titulo, cuerpo) => h`<li class="tarjeta paso-clave"><b class="numero" aria-hidden="true">${n}</b><div class="pila"><h3>${titulo}</h3>${cuerpo}</div></li>`;
const opciones = (lista, elegida, texto) => lista.map((x) => h`<option value="${x}"${x === elegida && h([" selected"])}>${texto(x)}</option>`);

export function paginaManana({ idioma, negocio, m, va, mensaje }) {
  const t = TEXTOS[idioma];
  const w = t.manana;
  const cuando = { hora: horaCorta(m.hora, idioma), dias: w.dias[m.dias], zona: negocio.zona };
  const llegada = m.ultimo && new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-US", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: negocio.zona }).format(new Date(m.ultimo));
  return h`<div class="cabeza banda"><div><h1>${w.titulo}</h1><p class="suave">${w.texto}</p></div></div>
<p class="aviso${va === "falta" && " mal"}" role="status">${w.va[va](llegada, cuando.hora)}</p>
<div class="dos"><section class="pila"><h2>${w.como}</h2><ol class="guia-clave">
${paso(1, w.pasos[0], forma("/manana/guardar", {}, h`<div class="campos"><label>${w.hora}<select name="hora">${opciones(HORAS, m.hora, (x) => horaCorta(x, idioma))}</select></label><label>${w.queDias}<select name="dias">${opciones(Object.keys(DIAS_DE), m.dias, (x) => w.dias[x])}</select></label></div><button>${t.guardar}</button>`))}
${paso(2, w.pasos[1], h`<p>${w.enChat}</p>${copiable(w.frase(cuando), t)}<p class="suave chica">${w.confirma}</p><details><summary>${w.desdeSitio}</summary><div class="pila"><ol class="pasos-lista">${w.enSitio(cuando).map((x) => h`<li>${x}</li>`)}</ol>${copiable(w.instruccion, t)}</div></details>`)}
${paso(3, w.pasos[2], h`<p>${w.prueba}</p>${copiable(w.fraseProbar, t)}`)}
${paso(4, w.pasos[3], h`<p>${w.aviso}</p>`)}</ol></section>
<div><section class="pila"><h2>${w.deHoy}</h2><div class="tarjeta carta"><p class="respuesta">${mensaje}</p></div><p class="suave chica">${w.siempre}</p></section>
<section class="pila"><h2>${w.saber}</h2><ul class="pasos-lista puntos-lista">${w.notas.map((x) => h`<li>${x}</li>`)}</ul></section></div></div>`;
}
