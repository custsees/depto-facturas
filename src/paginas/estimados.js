// Estimates: the list, one estimate with the customer's answer, and the sheet they receive.
import { codigoDe } from "../datos/facturas.js";
import { dinero } from "../dinero.js";
import { TEXTOS, fecha, fechaCorta, mensajeEstimado } from "../textos.js";
import { enviarDocumento, hoja, mitades, tabla } from "./facturas.js";
import { forma, h } from "./html.js";
import { rotulo } from "./oficina.js";

const DE_SITUACION = { borrador: "facturas", aprobado: "cuentas", vencido: "cobros", aceptado: "pagos", facturado: "pagos" };
const ABIERTOS = ["borrador", "aprobado", "vencido", "aceptado"];
const FILTROS = {
  abiertos: (e) => ABIERTOS.includes(e.situacion),
  esperan: (e) => e.estado === "aprobado",
  aceptados: (e) => e.situacion === "aceptado",
  todos: () => true,
};

export function listaEstimados({ idioma, estimados, ver }) {
  const t = TEXTOS[idioma];
  const w = t.estimado;
  const filtro = Object.hasOwn(FILTROS, ver ?? "") ? ver : "abiertos";
  const filas = estimados.filter(FILTROS[filtro]);
  const situacion = (e) => h`<span class="situacion${DE_SITUACION[e.situacion] && ` de-${DE_SITUACION[e.situacion]}`}">${w.situaciones[e.situacion]}</span>`;
  return h`<div class="cabeza banda"><h1>${w.titulo}</h1><a class="boton" href="/estimados/nuevo">${w.nuevo}</a></div>
${mitades("/estimados", t)}<nav class="filtros" aria-label="${w.titulo}">${Object.keys(FILTROS).map((id) => h`<a href="/estimados?ver=${id}"${id === filtro && h([' aria-current="true"'])}>${w.filtros[id]} ${estimados.filter(FILTROS[id]).length}</a>`)}</nav>
${filas.length ? h`<ul class="lista">${filas.map((e) => h`<li><a class="renglon" href="/estimado/${e.estimado_id}"><strong>${e.cliente}</strong><strong class="num">${dinero(e.total_centavos, idioma)}</strong><span class="suave">${e.codigo} · ${e.situacion === "vencido" ? w.vencio : w.hasta} ${fechaCorta(e.vence, idioma)}</span><span class="suave">${situacion(e)}</span></a></li>`)}</ul>` : h`<p class="suave" style="margin-top:1.5rem">${w.vacio}</p>`}`;
}

// What to do next, depending on what the customer said.
function siguiente(e, { t, negocio }) {
  const w = t.estimado;
  const boton = (accion, texto, { clase = "", ...mas } = {}) => forma(`/estimado/${accion}`, { estimado: e.estimado_id, version: e.version, ...mas }, h`<button${clase && h` class="${clase}"`}>${texto}</button>`);
  const cambiar = h`<a class="boton claro" href="/estimado/${e.estimado_id}/editar">${t.editar}</a>`;
  const parte = (titulo, cuerpo) => h`<section id="respuesta" class="pila">${rotulo("facturas", titulo)}${cuerpo}</section>`;
  const nota = h`<p class="suave">${w.siNota(negocio.dias_pago)}</p>`;
  if (e.estado === "aprobado") {
    return h`${parte(w.respuesta, h`<p>${w.respuestaTexto}</p><div class="pila-botones">${boton("facturar", w.si, { aprobar: "1" })}${boton("aceptar", w.siLuego, { clase: "claro" })}${boton("rechazar", w.no, { clase: "claro" })}</div>${nota}`)}
<section class="pila"><h2>${w.cambios}</h2><p class="suave">${w.cambiosTexto}</p>${cambiar}</section>`;
  }
  if (e.situacion === "aceptado") {
    const otra = e.estado === "facturado";
    return parte(w.aceptado, h`${otra && h`<p>${w.otraFactura}</p>`}<div class="pila-botones">${boton("facturar", w.facturar, { aprobar: "1" })}${boton("facturar", w.cambiarAntes, { clase: "claro" })}${!otra && boton("rechazar", w.no, { clase: "texto" })}</div>${nota}`);
  }
  if (e.estado === "facturado") return parte(w.facturado, h`<a class="boton" href="/factura/${e.factura_id}">${w.verFactura(codigoDe({ factura_id: e.factura_id, numero: e.factura_numero, es_ejemplo: e.es_ejemplo }))}</a>`);
  if (e.estado === "rechazado") return parte(w.rechazado, h`<p class="suave">${w.rechazadoTexto}</p>${cambiar}`);
  return "";
}

export function detalleEstimado({ idioma, negocio, e }) {
  const t = TEXTOS[idioma];
  const w = t.estimado;
  const vencido = e.situacion === "vencido";
  const imprimir = `/estimado/${e.estimado_id}/imprimir`;
  const paso = (accion, texto, clase) => forma(`/estimado/${accion}`, { estimado: e.estimado_id, version: e.version }, h`<button${clase && h` class="${clase}"`}>${texto}</button>`);
  const proximo = siguiente(e, { t, negocio });
  return h`<div class="cabeza banda"><div><p class="suave">${e.codigo} · ${w.situaciones[e.situacion]}</p><h1>${e.cliente}</h1><p class="${vencido ? "alerta" : "suave"}">${vencido ? w.vencio : w.hasta} ${fecha(e.vence, idioma)}</p></div>${sePuedeVer(e) && h`<a class="boton claro" href="${imprimir}">${t.imprimir}</a>`}</div>
<div class="dos"><div><section>${tabla(e, idioma, t)}${e.nota && h`<p class="cita">${e.nota}</p>`}
${e.estado === "borrador" && h`<div class="pila" style="margin-top:1.5rem"><p class="suave">${w.aprobarNota}</p><div class="fila">${paso("aprobar", w.aprobar)}<a class="boton claro" href="/estimado/${e.estimado_id}/editar">${t.editar}</a>${paso("descartar", t.descartar, "texto")}</div></div>`}</section>
${e.estado === "aprobado" && enviarDocumento({ d: e, titulo: w.enviar, texto: mensajeEstimado(e, negocio), asunto: `${TEXTOS[e.cliente_idioma].estimado.uno} ${e.codigo} · ${negocio.nombre}`, imprimir, t })}</div>
${proximo && h`<div>${proximo}</div>`}</div>`;
}

// A draft has not been approved, so there is nothing to hand to the customer yet.
export const sePuedeVer = (e) => ["aprobado", "aceptado", "facturado"].includes(e.estado);

export function estimadoImpreso({ negocio, logo, e, idioma }) {
  const { estimado: w } = TEXTOS[e.cliente_idioma];
  return hoja({
    idioma, negocio, logo, d: e, volver: `/estimado/${e.estimado_id}`, titulo: `${w.uno} ${e.codigo}`, vence: w.hasta, para: w.para,
    pagar: e.estado === "facturado" ? 0 : e.deposito_centavos, pie: h`<p class="firma"><span>${w.firma}</span><span>${w.firmaFecha}</span></p>`,
  });
}
