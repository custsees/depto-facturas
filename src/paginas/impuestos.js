// The tax folder: how much to set aside and one button, then the file for the accountant. The rest waits closed.
import { codigoDe } from "../datos/facturas.js";
import { proximasFechas } from "../datos/impuestos.js";
import { dinero } from "../dinero.js";
import { TEXTOS, fecha, fechaCorta } from "../textos.js";
import { forma, h } from "./html.js";

// The three parts of the money section.
export const pestanasFlujo = (aqui, t) =>
  h`<nav class="periodo mitades" aria-label="${t.menu.flujo}">${[["/flujo", t.menu.flujo], ["/impuestos", t.impuestos.menu], ["/ayudantes", t.ayudante.menu]].map(([href, texto]) => h`<a href="${href}"${href === aqui && h([' aria-current="page"'])}>${texto}</a>`)}</nav>`;

const campoMonto = (t, valor = "") => h`<label>${t.monto}<input name="importe" inputmode="decimal" maxlength="14" required value="${valor}"></label>`;

function elegirParte({ t, hoy, parte }) {
  const w = t.impuestos;
  return forma("/impuestos/regla", {}, h`<div class="pila"><p class="suave">${w.cuantoAyuda}</p><div class="campos"><label>${w.parte}<input name="porcentaje" inputmode="decimal" maxlength="5" required placeholder="${w.parteEj}" value="${parte ? parte / 100 : ""}"></label><label>${w.desde}<select name="desde"><option value="hoy">${w.desdeHoy}</option><option value="anio">${w.desdeAnio(hoy.slice(0, 4))}</option></select></label></div><button>${parte ? t.guardar : w.empezar}</button></div>`);
}

function contador({ t, idioma, anio, anios }) {
  const w = t.contador;
  const otro = idioma === "en" ? "es" : "en";
  const enlace = (x, lengua, clase, texto) => h`<a class="boton${clase}" href="/impuestos/archivo?anio=${x}&lang=${lengua}" download>${texto}</a>`;
  const otros = anios.filter((x) => x !== anio);
  return h`<section class="tarjeta pila bloque"><h2>${w.titulo}</h2><p>${w.texto(anio)}</p><div class="fila">${enlace(anio, idioma, "", w.bajar)}${enlace(anio, otro, " claro", w.enOtro)}</div><p class="suave chica">${w.privado}</p>
${otros.length > 0 && h`<details><summary>${w.otroAnio}</summary><div class="fila">${otros.map((x) => enlace(x, idioma, " claro", x))}</div></details>`}</section>`;
}

export function paginaImpuestos({ idioma, i, hoy, anios, clave }) {
  const t = TEXTOS[idioma];
  const w = t.impuestos;
  const monto = (v) => dinero(v, idioma);
  const { parte, pagos, registro, pozo, falta } = i;
  const empezo = parte > 0 || pozo > 0 || registro.length > 0;
  const [titulo, texto] = falta ? [w.aparta(monto(falta)), w.apartaTexto] : empezo ? [w.alDia, pozo ? w.tienes(monto(pozo)) : w.nada] : [w.titulo, w.texto];
  const pendientes = pagos.slice(0, 12);
  return h`<div class="cabeza banda"><div><h1>${titulo}</h1><p>${texto}</p></div>${falta > 0 && forma("/impuestos/apartar", { importe: (falta / 100).toFixed(2), clave }, h`<button class="boton">${w.ya}</button>`)}</div>
${pestanasFlujo("/impuestos", t)}
<div class="corta bloques">${!parte && h`<section class="tarjeta pila bloque"><h2>${w.cuanto}</h2>${elegirParte({ t, hoy, parte })}</section>`}
${falta > 0 && pozo > 0 && h`<p>${w.tienes(monto(pozo))}</p>`}
${contador({ t, idioma, anio: anios[0], anios })}
${empezo && h`<div class="cerrados">${pendientes.length > 0 && h`<details><summary>${w.deDonde}</summary><div class="pila">${parte > 0 && h`<p class="suave">${w.regla(parte / 100)}</p>`}<ul class="lista">${pendientes.map((p) => h`<li><a class="renglon" href="/factura/${p.factura_id}"><strong>${w.dePago(p.cliente, codigoDe(p))}</strong><strong class="num">${monto(p.parte)}</strong><span class="suave">${w.tePago(monto(p.importe_centavos))}${p.ventas > 0 && `, ${w.conVentas(monto(p.ventas))}`}</span><span class="suave">${fechaCorta(p.fecha, idioma)}</span></a></li>`)}</ul></div></details>`}
<details><summary>${w.otra}</summary><div>${forma("/impuestos/apartar", { clave: `${clave}-otra` }, h`<div class="pila">${campoMonto(t)}<button>${t.guardar}</button></div>`)}</div></details>
<details><summary>${w.pague}</summary><div>${forma("/impuestos/pagar", { clave: `${clave}-pago` }, h`<div class="pila"><p class="suave">${w.pagueTexto}</p><div class="campos">${campoMonto(t)}<label>${t.fecha}<input name="fecha" type="date" max="${hoy}" required value="${hoy}"></label><label>${w.aQuien}<input name="nota" maxlength="60" placeholder="${w.aQuienEj}"></label></div><button>${t.guardar}</button></div>`)}</div></details>
${registro.length > 0 && h`<details><summary>${w.anotado}</summary><ul class="lista">${registro.slice(0, 40).map((x) => h`<li><div class="renglon"><strong>${w.tipos[x.tipo]}${x.nota && ` · ${x.nota}`}</strong><strong class="num">${monto(x.importe_centavos)}</strong><span class="suave">${fechaCorta(x.fecha, idioma)}</span>${forma("/impuestos/quitar", { apartado: x.apartado_id }, h`<button class="texto">${w.quitar}</button>`)}</div></li>`)}</ul></details>`}
${parte > 0 && h`<details><summary>${w.cambiar(parte / 100)}</summary><div>${elegirParte({ t, hoy, parte })}${forma("/impuestos/regla", { porcentaje: "0", desde: "hoy" }, h`<button class="texto">${w.dejar}</button>`)}</div></details>`}</div>`}
${proximasFechas(hoy).length > 0 && h`<details class="cerrados"><summary>${w.fechas}</summary><div class="pila"><p>${w.fechasTexto}</p><ul class="pasos-lista puntos-lista">${proximasFechas(hoy).map((x) => h`<li>${fecha(x, idioma)}</li>`)}</ul><p><a href="https://www.irs.gov/faqs/estimated-tax" target="_blank" rel="noopener noreferrer">${w.fuente}</a></p></div></details>`}
<p class="suave chica">${w.nota}</p></div>`;
}
