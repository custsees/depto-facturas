// What was paid to each helper: a form to note a payment, and one card per person.
import { METODOS } from "../datos/ayudantes.js";
import { limite1099, umbralDe } from "../datos/impuestos.js";
import { dinero } from "../dinero.js";
import { TEXTOS, fecha, fechaCorta } from "../textos.js";
import { forma, h } from "./html.js";
import { pestanasFlujo } from "./impuestos.js";

export const nombresDeAyudantes = (ayudantes) => h`<datalist id="ayudantes">${ayudantes.map((a) => h`<option value="${a.nombre}">`)}</datalist>`;

function ayudante(a, { t, idioma, anio }) {
  const w = t.ayudante;
  const monto = (v) => dinero(v, idioma);
  return h`<li class="tarjeta pila"><div class="renglon"><strong>${a.nombre}</strong><strong class="num">${monto(a.total)}</strong></div>
${a.avisa && h`<p class="aviso mal">${w.avisa(monto(umbralDe(Number(anio))).replace(".00", ""), fecha(limite1099(anio), idioma))}</p>`}
<div class="fila"><span class="${a.w9 ? "suave" : "alerta"}">${a.w9 ? w.tieneW9 : w.faltaW9}</span>${forma("/ayudantes/w9", { ayudante: a.ayudante_id, tiene: a.w9 ? "" : "1", anio }, h`<button class="${a.w9 ? "texto" : "claro"}">${a.w9 ? w.noTengo : w.yaTengo}</button>`)}</div>
${a.pagos.length ? h`<details><summary>${w.verPagos(a.pagos.length)}</summary><ul class="lista">${a.pagos.map((p) => h`<li><div class="renglon"><strong class="num">${monto(p.importe_centavos)}</strong>${forma("/ayudantes/quitar", { cuenta: p.cuenta_id, vence: p.vence, anio }, h`<button class="texto">${t.quitar}</button>`)}<span class="suave">${fechaCorta(p.fecha, idioma)}${w.metodos[p.metodo] && ` · ${w.metodos[p.metodo]}`}${p.cuenta !== a.nombre && ` · ${p.cuenta}`}</span></div></li>`)}</ul></details>` : h`<p class="suave">${w.sinPagos}</p>`}</li>`;
}

export function paginaAyudantes({ idioma, ayudantes, cuentas, hoy, anio, anios, clave }) {
  const t = TEXTOS[idioma];
  const w = t.ayudante;
  const pagados = ayudantes.filter((a) => a.total > 0);
  const total = pagados.reduce((s, a) => s + a.total, 0);
  // In an earlier year, only the ones who were paid.
  const visibles = anio === hoy.slice(0, 4) ? ayudantes : pagados;
  const sinNombre = cuentas.filter((c) => !c.ayudante_id);
  return h`<div class="cabeza banda"><div><h1>${w.titulo}</h1><p>${pagados.length ? w.resumen(dinero(total, idioma), pagados.length, anio) : w.vacio}</p></div></div>
${pestanasFlujo("/ayudantes", t)}
<div class="dos"><section><div class="cabeza-corta"><h2>${w.anotar}</h2></div>${forma("/ayudantes/pagar", { clave }, h`<div class="pila"><label>${w.nombre}<input name="nombre" maxlength="80" required list="ayudantes" autocomplete="off"></label>${nombresDeAyudantes(ayudantes)}<div class="campos"><label>${t.monto}<input name="importe" inputmode="decimal" maxlength="14" required></label><label>${t.fecha}<input name="fecha" type="date" max="${hoy}" required value="${hoy}"></label></div><label>${w.como}<select name="metodo">${METODOS.map((x) => h`<option value="${x}">${w.metodos[x]}</option>`)}</select></label><button>${w.guardar}</button></div>`)}
<div class="cerrados">${sinNombre.length > 0 && h`<details><summary>${w.enlazar}</summary><div>${forma("/ayudantes/enlazar", {}, h`<div class="pila"><p class="suave">${w.enlazarTexto}</p><label>${w.cual}<select name="cuenta">${sinNombre.map((c) => h`<option value="${c.cuenta_id}">${c.nombre} · ${dinero(c.importe_centavos, idioma)}</option>`)}</select></label><label>${w.nombre}<input name="nombre" maxlength="80" required list="ayudantes" autocomplete="off"></label><button>${t.guardar}</button></div>`)}</div></details>`}
<details><summary>${w.queEs}</summary><div class="pila">${w.queEsTexto.map((x) => h`<p>${x}</p>`)}<p><a href="https://www.irs.gov/forms-pubs/about-form-w-9" target="_blank" rel="noopener noreferrer">${w.verW9}</a></p></div></details></div></section>
<section><div class="cabeza-corta"><h2>${w.menu}</h2>${anios.length > 1 && h`<nav class="periodo" aria-label="${w.anio}">${anios.slice(0, 3).map((x) => h`<a href="/ayudantes?anio=${x}"${x === anio && h([' aria-current="true"'])}>${x}</a>`)}</nav>`}</div>
${visibles.length ? h`<ul class="tarjetas">${visibles.map((a) => ayudante(a, { t, idioma, anio }))}</ul>` : h`<p class="suave">${w.sinPagos}</p>`}<p class="suave chica privado">${t.impuestos.nota}</p></section></div>`;
}
