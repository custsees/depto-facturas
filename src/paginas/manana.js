// The morning message: when it comes, two steps to get it, and what it looks like. The rest waits closed at the bottom.
import { DIAS_DE, HORAS } from "../datos/manana.js";
import { TEXTOS, horaCorta } from "../textos.js";
import { forma, h } from "./html.js";
import { abrirChat, copiable, copiarPedido, paso } from "./pasos.js";

const opciones = (lista, elegida, texto) => lista.map((x) => h`<option value="${x}"${x === elegida && h([" selected"])}>${texto(x)}</option>`);
const renglones = (textos) => textos.map((x) => h`<li>${x}</li>`);

export function paginaManana({ idioma, negocio, m, va, mensaje }) {
  const t = TEXTOS[idioma];
  const w = t.manana;
  const cuando = { hora: horaCorta(m.hora, idioma), dias: w.dias[m.dias], zona: negocio.zona };
  const llegada = m.ultimo && new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-US", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: negocio.zona }).format(new Date(m.ultimo));
  const horario = forma("/manana/guardar", {}, h`<div class="campos"><label>${w.hora}<select name="hora">${opciones(HORAS, m.hora, (x) => horaCorta(x, idioma))}</select></label><label>${w.queDias}<select name="dias">${opciones(Object.keys(DIAS_DE), m.dias, (x) => w.dias[x])}</select></label></div><button>${t.guardar}</button>`);
  const poner = h`<div class="tarjeta horario"><p><strong>${w.llega(cuando)}</strong></p><details><summary>${w.cambiar}</summary>${horario}</details></div>
<ol class="guia-clave">${paso(1, w.pasos[0], copiarPedido(w.frase(cuando), t))}${paso(2, w.pasos[1], abrirChat(t))}</ol>`;
  // Once it comes, the steps are only for changing it.
  const listo = va === "hoy" || va === "antes";
  return h`<div class="cabeza banda"><div><h1>${w.titulo}</h1><p class="suave">${w.texto}</p></div></div>
${va !== "nunca" && h`<p class="aviso${va === "falta" && " mal"}" role="status">${w.va[va](llegada)}</p>`}
<div class="dos"><section>${listo ? h`<details class="mas"><summary>${w.otraVez}</summary>${poner}</details>` : poner}</section>
<section class="pila"><h2>${w.asiSeVe}</h2><div class="tarjeta carta"><p class="respuesta">${mensaje}</p></div></section></div>
<details class="mas"><summary>${w.noLlega}</summary><div class="pila"><ol class="pasos-lista">${renglones(w.revisa)}</ol><p>${w.prueba}</p>${copiable(w.fraseProbar, t)}</div></details>
<details class="mas seguido"><summary>${t.version.masOpciones}</summary><div class="pila"><ul class="pasos-lista puntos-lista">${renglones(w.notas)}</ul><p>${w.desdeSitio}</p><ol class="pasos-lista">${renglones(w.enSitio(cuando))}</ol>${copiable(w.instruccion, t)}</div></details>`;
}
