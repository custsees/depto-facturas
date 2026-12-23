import { dinero, sumarDias } from "../dinero.js";
import { TEXTOS, fecha, fechaCorta } from "../textos.js";
import { forma, h } from "./html.js";
import { rotulo } from "./oficina.js";

// Each status takes the color of the area that works on it.
const DE_SITUACION = { borrador: "facturas", vencida: "cobros", pagada: "pagos", parcial: "pagos" };
const situacion = (f, t) => h`<span class="situacion${DE_SITUACION[f.situacion] && ` de-${DE_SITUACION[f.situacion]}`}">${t.situaciones[f.situacion]}</span>`;

const FILTROS = {
  abiertas: (f) => f.estado === "aprobada" && f.saldo > 0,
  vencidas: (f) => f.situacion === "vencida",
  borradores: (f) => f.estado === "borrador",
  pagadas: (f) => f.situacion === "pagada",
  todas: () => true,
};

export function lista({ idioma, facturas, ver, para }) {
  const t = TEXTOS[idioma];
  const filtro = para ? "abiertas" : FILTROS[ver] ? ver : "abiertas";
  const filas = facturas.filter(FILTROS[filtro]);
  const titulo = { pago: t.acciones.pago, recordatorio: t.acciones.recordar }[para] ?? t.facturas;
  const destino = { pago: "#pago", recordatorio: "#recordatorio" }[para] ?? "";
  return h`<div class="cabeza banda"><h1>${titulo}</h1><a class="boton" href="/facturas/nueva">${t.nuevaFactura}</a></div>
${!para && h`<nav class="filtros" aria-label="${t.facturas}">${Object.keys(FILTROS).map((id) => h`<a href="/facturas?ver=${id}"${id === filtro && h([' aria-current="true"'])}>${t.filtros[id]} ${facturas.filter(FILTROS[id]).length}</a>`)}</nav>`}
${filas.length ? h`<ul class="lista">${filas.map((f) => h`<li><a class="renglon" href="/factura/${f.factura_id}${destino}"><strong>${f.cliente}</strong><strong class="num">${dinero(f.estado === "aprobada" && f.saldo > 0 ? f.saldo : f.total_centavos, idioma)}</strong><span class="suave">${f.codigo} · ${f.situacion === "vencida" ? t.vencio : t.vence} ${fechaCorta(f.vence, idioma)}</span><span class="suave">${situacion(f, t)}${f.pagado > 0 && f.saldo > 0 && ` ${t.de} ${dinero(f.total_centavos, idioma)}`}</span></a></li>`)}</ul>` : h`<p class="suave" style="margin-top:1.5rem">${t.listaVacia}</p>`}`;
}

const linea = (p, i, t) =>
  h`<div class="linea" data-linea><label>${t.descripcion}<input name="descripcion" maxlength="160" value="${p.descripcion}"${i === 0 && h([" required"])}></label><label>${t.cantidad}<input name="cantidad" inputmode="decimal" maxlength="12" value="${p.cantidad}"></label><label>${t.precio}<input name="precio" inputmode="decimal" maxlength="14" placeholder="0.00" value="${p.precio}"${i === 0 && h([" required"])}></label></div>`;

// "datos" holds what the person already typed, so a mistake never makes them start again.
export function formulario({ idioma, negocio, hoy, clientes, datos, factura, clave }) {
  const t = TEXTOS[idioma];
  const d = datos ?? {
    cliente: "", idioma: "", telefono: "", correo: "", emision: hoy, vence: sumarDias(hoy, negocio.dias_pago),
    impuesto: String(negocio.impuesto_pb / 100), nota: "", partidas: [],
  };
  const vacia = { descripcion: "", cantidad: "1", precio: "" };
  const partidas = [...d.partidas, ...Array(Math.max(factura ? 0 : 2 - d.partidas.length, d.partidas.length ? 0 : 1)).fill(vacia)];
  const opcion = (valor, texto) => h`<option value="${valor}"${d.idioma === valor && h([" selected"])}>${texto}</option>`;
  const cuerpo = h`<div class="campos"><label>${t.cliente}<small>${t.clienteAyuda}</small><input name="cliente" list="clientes" maxlength="80" autocomplete="off" required value="${d.cliente}"></label><datalist id="clientes">${clientes.map((c) => h`<option value="${c.nombre}">`)}</datalist>
<label>${t.idiomaCliente}<select name="idioma">${opcion("", t.igual)}${opcion("es", t.idiomas.es)}${opcion("en", t.idiomas.en)}</select></label></div>
<div class="campos"><label>${t.telefono}<input name="telefono" type="tel" maxlength="30" value="${d.telefono}"></label><label>${t.correo}<input name="correo" type="email" maxlength="120" value="${d.correo}"></label></div>
<div class="campos"><label>${t.emision}<input name="emision" type="date" required value="${d.emision}"></label><label>${t.vencimiento}<input name="vence" type="date" required value="${d.vence}"></label><label>${t.impuestoPct}<input name="impuesto" inputmode="decimal" maxlength="6" value="${d.impuesto}"></label></div>
<fieldset data-lineas><legend class="etiqueta">${t.trabajos}</legend>${partidas.map((p, i) => linea(p, i, t))}<button class="texto" type="button" data-agregar hidden>${t.agregarLinea}</button></fieldset>
<p class="num" data-total="${idioma}" aria-live="polite" hidden>${t.totalAhora}: <strong></strong></p>
<label>${t.nota}<input name="nota" maxlength="400" value="${d.nota}"></label><div class="fila"><button>${t.guardarBorrador}</button><a href="${factura ? `/factura/${factura.factura_id}` : "/facturas"}">${t.volver}</a></div>`;
  const campos = factura ? { factura: factura.factura_id, version: factura.version } : { clave };
  return h`<div class="cabeza banda"><h1>${factura ? t.editarFactura : t.nuevaFactura}</h1></div><div class="corta formulario" style="max-width:46rem;margin-top:1.5rem">${forma(factura ? "/factura/editar" : "/facturas/nueva", campos, h`<div class="pila" style="display:grid;gap:.75rem">${cuerpo}</div>`)}</div>`;
}

export const datosDe = (f) => ({
  cliente: f.cliente, idioma: "", telefono: f.telefono, correo: f.correo, emision: f.emision, vence: f.vence,
  impuesto: String(f.impuesto_pb / 100), nota: f.nota,
  partidas: f.partidas.map((p) => ({ descripcion: p.descripcion, cantidad: String(p.cantidad_centesimas / 100), precio: (p.precio_centavos / 100).toFixed(2) })),
});

const tabla = (f, idioma, t) =>
  h`<table><thead><tr><th>${t.descripcion}</th><th class="n">${t.cantidad}</th><th class="n">${t.precio}</th><th class="n">${t.total}</th></tr></thead><tbody>${f.partidas.map((p) => h`<tr><td>${p.descripcion}</td><td class="n">${p.cantidad_centesimas / 100}</td><td class="n">${dinero(p.precio_centavos, idioma)}</td><td class="n">${dinero(p.importe_centavos, idioma)}</td></tr>`)}</tbody></table>
<div class="totales">${f.impuesto_centavos > 0 && h`<div><span>${t.subtotal}</span><span>${dinero(f.subtotal_centavos, idioma)}</span></div><div><span>${t.impuesto} ${f.impuesto_pb / 100}%</span><span>${dinero(f.impuesto_centavos, idioma)}</span></div>`}<div${f.pagado === 0 && h([' class="grande"'])}><span>${t.total}</span><span>${dinero(f.total_centavos, idioma)}</span></div>${f.pagado > 0 && h`<div><span>${t.pagado}</span><span>${dinero(f.pagado, idioma)}</span></div><div class="grande"><span>${t.saldo}</span><span>${dinero(f.saldo, idioma)}</span></div>`}</div>`;

// wa.me needs the country code. Ten digits means a U.S. number.
export const enlaceWhatsapp = (telefono, texto) => {
  const digitos = telefono.replace(/\D/g, "");
  return `https://wa.me/${digitos.length === 10 ? `1${digitos}` : digitos}?text=${encodeURIComponent(texto)}`;
};

function recordatorios(f, idioma, t, negocio) {
  const espera = f.recordatorios.find((r) => r.estado === "pendiente");
  const listo = f.recordatorios.find((r) => r.estado === "aprobado");
  const otros = f.recordatorios.filter((r) => r !== espera && r !== listo);
  const asunto = encodeURIComponent(`${TEXTOS[f.cliente_idioma].factura} ${f.codigo} · ${negocio.nombre}`);
  const copia = t.pedidoCopia(f, dinero(f.saldo, idioma));
  return h`<section id="recordatorio" class="pila">${rotulo("cobros", t.recordatorio)}
${listo && h`<p class="cita">${listo.texto}</p><p>${t.listoEnviar}</p><div class="fila">${f.telefono && h`<a class="boton" target="_blank" rel="noreferrer" href="${enlaceWhatsapp(f.telefono, listo.texto)}">${t.porWhatsapp}</a>`}${f.correo && h`<a class="boton" href="mailto:${encodeURIComponent(f.correo).replace("%40", "@")}?subject=${asunto}&body=${encodeURIComponent(listo.texto)}">${t.porCorreo}</a>`}<button class="claro" type="button" data-copiar="${listo.texto}" data-listo="${t.copiado}">${t.copiar}</button>${forma("/recordatorio/enviado", { recordatorio: listo.recordatorio_id }, h`<button class="claro">${t.yaEnvie}</button>`)}</div>`}
${espera && h`${forma("/recordatorio/aprobar", { recordatorio: espera.recordatorio_id, version: espera.version }, h`<label>${t.textoRecordatorio}<small>${t.preparo[espera.creado_por]}</small><textarea name="texto" maxlength="900" required>${espera.texto}</textarea></label><div class="fila" style="margin-top:.75rem"><button>${t.aprobarTexto}</button><button class="texto" formaction="/recordatorio/rechazar" formnovalidate>${t.rechazar}</button></div>`)}`}
${!espera && !listo && f.saldo > 0 && h`<p class="suave">${t.sinRecordatorio}</p>${forma("/recordatorio/preparar", { factura: f.factura_id }, h`<button>${t.prepararRecordatorio}</button>`)}`}
${f.saldo > 0 && h`<details><summary>${t.copiarChatgpt}</summary><div class="pila"><p class="suave">${t.copiarChatgptNota}</p><p class="cita">${copia}</p><button class="claro" type="button" data-copiar="${copia}" data-listo="${t.copiado}">${t.copiar}</button></div></details>`}
${otros.length > 0 && h`<details><summary>${t.enviados}</summary><ul class="lista">${otros.map((r) => h`<li><strong>${t.estadosRecordatorio[r.estado]}</strong><p class="cita">${r.texto}</p></li>`)}</ul></details>`}</section>`;
}

export function detalle({ idioma, negocio, hoy, f, clave }) {
  const t = TEXTOS[idioma];
  const borrador = f.estado === "borrador";
  const aprobada = f.estado === "aprobada";
  const confirmados = f.pagos.some((p) => p.estado === "confirmado");
  const pagos = h`<section id="pago" class="pila">${rotulo("pagos", t.pagos)}${f.pagos.length ? h`<ul class="lista">${f.pagos.map((p) => h`<li><div class="renglon"><strong class="num">${dinero(p.importe_centavos, idioma)}</strong><span class="suave">${t.estadosPago[p.estado]}</span><span class="suave">${fechaCorta(p.fecha, idioma)}${p.metodo && ` · ${p.metodo}`}</span></div>
${p.estado === "propuesto" && h`<div class="fila" style="margin-top:.6rem">${forma("/pago/confirmar", { pago: p.pago_id }, h`<button>${t.confirmar}</button>`)}${forma("/pago/quitar", { pago: p.pago_id }, h`<button class="texto">${t.rechazar}</button>`)}</div>`}
${p.estado === "confirmado" && h`<details><summary>${t.anularPago}</summary><div>${forma("/pago/quitar", { pago: p.pago_id }, h`<button class="claro">${t.anularPago}</button>`)}</div></details>`}</li>`)}</ul>` : h`<p class="suave">${t.sinPagos}</p>`}
${f.saldo > 0 && h`<h3>${t.anotarPago}</h3>${forma("/pago/registrar", { factura: f.factura_id, clave }, h`<div class="campos"><label>${t.monto}<input name="importe" inputmode="decimal" maxlength="14" required value="${(f.saldo / 100).toFixed(2)}"></label><label>${t.fecha}<input name="fecha" type="date" max="${hoy}" required value="${hoy}"></label><label>${t.metodo}<input name="metodo" maxlength="40" placeholder="${t.metodoEj}"></label></div><button style="margin-top:.75rem">${t.guardarPago}</button>`)}`}</section>`;
  return h`<div class="cabeza banda"><div><p class="suave">${f.codigo} · ${t.situaciones[f.situacion]}</p><h1>${f.cliente}</h1><p class="${f.situacion === "vencida" ? "alerta" : "suave"}">${f.situacion === "vencida" ? t.vencio : t.vence} ${fecha(f.vence, idioma)}</p></div>${aprobada && h`<a class="boton claro" href="/factura/${f.factura_id}/imprimir">${t.imprimir}</a>`}</div>
<div class="dos"><div><section>${tabla(f, idioma, t)}${f.nota && h`<p class="cita">${f.nota}</p>`}
${borrador && h`<div class="pila" style="margin-top:1.5rem"><p class="suave">${t.aprobarNota}</p><div class="fila">${forma("/factura/aprobar", { factura: f.factura_id, version: f.version }, h`<button>${t.aprobarFactura}</button>`)}<a class="boton claro" href="/factura/${f.factura_id}/editar">${t.editar}</a>${forma("/factura/descartar", { factura: f.factura_id, version: f.version }, h`<button class="texto">${t.descartar}</button>`)}</div></div>`}</section>
${aprobada && f.saldo > 0 && recordatorios(f, idioma, t, negocio)}</div>
${(aprobada || f.pagos.length > 0) && h`<div>${pagos}${aprobada && !confirmados && h`<section><details><summary>${t.anular}</summary><div class="pila"><p class="suave">${t.anularNota}</p>${forma("/factura/anular", { factura: f.factura_id }, h`<button class="claro">${t.anular}</button>`)}</div></details></section>`}</div>`}</div>`;
}

// What the customer receives, in their own language.
export function impresa({ negocio, f, idioma }) {
  const lengua = f.cliente_idioma;
  const t = TEXTOS[lengua];
  const mio = TEXTOS[idioma];
  return h`<div class="fila noimprime" style="margin-top:1.5rem"><button type="button" data-imprimir hidden>${mio.imprimirBoton}</button><a href="/factura/${f.factura_id}">${mio.volver}</a></div>
<article class="papel" lang="${lengua}"><header><div><h1>${negocio.nombre}</h1></div><div><h2>${t.factura} ${f.codigo}</h2><p>${fecha(f.emision, lengua)}</p><p><strong>${t.vence} ${fecha(f.vence, lengua)}</strong></p></div></header><p class="suave">${t.para}</p><p><strong>${f.cliente}</strong></p>${tabla(f, lengua, t)}${negocio.formas_pago && h`<p style="margin-top:2rem"><strong>${t.formas}:</strong> ${negocio.formas_pago}</p>`}${f.nota && h`<p style="margin-top:.75rem">${f.nota}</p>`}</article>`;
}
