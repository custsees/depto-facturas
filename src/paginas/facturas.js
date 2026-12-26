import { codigoEstimado, DIAS_VALE } from "../datos/estimados.js";
import { enlaceParaPagar } from "../datos/negocio.js";
import { dinero, sumarDias } from "../dinero.js";
import { TEXTOS, fecha, fechaCorta, mensajeFactura } from "../textos.js";
import { cabeEnPdf, hacerPdf } from "../pdf.js";
import { forma, h } from "./html.js";
import { rotulo } from "./oficina.js";
import { serviciosParaElegir } from "./servicios.js";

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

// The two halves of the Invoices section.
export const mitades = (aqui, t) =>
  h`<nav class="periodo mitades" aria-label="${t.facturas}">${[["/facturas", t.facturas], ["/estimados", t.estimado.titulo]].map(([href, texto]) => h`<a href="${href}"${href === aqui && h([' aria-current="page"'])}>${texto}</a>`)}</nav>`;

export function lista({ idioma, facturas, ver, para }) {
  const t = TEXTOS[idioma];
  const filtro = para ? "abiertas" : FILTROS[ver] ? ver : "abiertas";
  const filas = facturas.filter(FILTROS[filtro]);
  const titulo = { pago: t.acciones.pago, recordatorio: t.acciones.recordar }[para] ?? t.facturas;
  const destino = { pago: "#pago", recordatorio: "#recordatorio" }[para] ?? "";
  return h`<div class="cabeza banda"><h1>${titulo}</h1><a class="boton" href="/facturas/nueva">${t.nuevaFactura}</a></div>
${!para && h`${mitades("/facturas", t)}<nav class="filtros" aria-label="${t.facturas}">${Object.keys(FILTROS).map((id) => h`<a href="/facturas?ver=${id}"${id === filtro && h([' aria-current="true"'])}>${t.filtros[id]} ${facturas.filter(FILTROS[id]).length}</a>`)}</nav>`}
${filas.length ? h`<ul class="lista">${filas.map((f) => h`<li><a class="renglon" href="/factura/${f.factura_id}${destino}"><strong>${f.cliente}</strong><strong class="num">${dinero(f.estado === "aprobada" && f.saldo > 0 ? f.saldo : f.total_centavos, idioma)}</strong><span class="suave">${f.codigo} · ${f.situacion === "vencida" ? t.vencio : t.vence} ${fechaCorta(f.vence, idioma)}</span><span class="suave">${situacion(f, t)}${f.pagado > 0 && f.saldo > 0 && ` ${t.de} ${dinero(f.total_centavos, idioma)}`}</span></a></li>`)}</ul>` : h`<p class="suave" style="margin-top:1.5rem">${t.listaVacia}</p>`}`;
}

const linea = (p, i, t) =>
  h`<div class="linea" data-linea><label>${t.descripcion}<input name="descripcion" maxlength="160" value="${p.descripcion}"${i === 0 && h([" required"])}></label><label>${t.cantidad}<input name="cantidad" inputmode="decimal" maxlength="12" value="${p.cantidad}"></label><label>${t.precio}<input name="precio" inputmode="decimal" maxlength="14" placeholder="0.00" value="${p.precio}"${i === 0 && h([" required"])}></label></div>`;

// What changes between the form of an invoice and the one of an estimate.
const FORMULARIOS = {
  factura: (t, negocio) => ({ dias: negocio.dias_pago, nuevo: t.nuevaFactura, cambiar: t.editarFactura, emision: t.emision, vence: t.vencimiento, crear: "/facturas/nueva", editar: "/factura/editar", lista: "/facturas", uno: "/factura" }),
  estimado: ({ estimado: e }) => ({ dias: DIAS_VALE, nuevo: e.nuevo, cambiar: e.cambiar, emision: e.emision, vence: e.vence, crear: "/estimados/nuevo", editar: "/estimado/editar", lista: "/estimados", uno: "/estimado" }),
};

// "datos" holds what the person already typed, so a mistake never makes them start again. "previo" is the id and
// version of the document that is being changed.
export function formulario({ idioma, negocio, hoy, clientes, servicios, datos, previo, clave, tipo = "factura" }) {
  const t = TEXTOS[idioma];
  const es = FORMULARIOS[tipo](t, negocio);
  const d = datos ?? {
    cliente: "", idioma: "", telefono: "", correo: "", emision: hoy, vence: sumarDias(hoy, es.dias),
    impuesto: String(negocio.impuesto_pb / 100), deposito: "", nota: "", partidas: [],
  };
  const vacia = { descripcion: "", cantidad: "1", precio: "" };
  const partidas = [...d.partidas, ...Array(Math.max(previo ? 0 : 2 - d.partidas.length, d.partidas.length ? 0 : 1)).fill(vacia)];
  const opcion = (valor, texto) => h`<option value="${valor}"${d.idioma === valor && h([" selected"])}>${texto}</option>`;
  const cuerpo = h`<div class="campos"><label>${t.cliente}<small>${t.clienteAyuda}</small><input name="cliente" list="clientes" maxlength="80" autocomplete="off" required value="${d.cliente}"></label><datalist id="clientes">${clientes.map((c) => h`<option value="${c.nombre}" data-idioma="${c.idioma}">`)}</datalist>
<label>${t.idiomaCliente}<select name="idioma">${opcion("", t.igual)}${opcion("es", t.idiomas.es)}${opcion("en", t.idiomas.en)}</select></label></div>
<div class="campos"><label>${t.telefono}<input name="telefono" type="tel" maxlength="30" value="${d.telefono}"></label><label>${t.correo}<input name="correo" type="email" maxlength="120" value="${d.correo}"></label></div>
<div class="campos"><label>${es.emision}<input name="emision" type="date" required value="${d.emision}"></label><label>${es.vence}<input name="vence" type="date" required value="${d.vence}"></label><label>${t.impuestoPct}<input name="impuesto" inputmode="decimal" maxlength="6" value="${d.impuesto}"></label></div>
<fieldset data-lineas><legend class="etiqueta">${t.trabajos}</legend>${serviciosParaElegir({ t, idioma, servicios })}${partidas.map((p, i) => linea(p, i, t))}<button class="texto" type="button" data-agregar hidden>${t.agregarLinea}</button></fieldset>
<div class="pila"><label>${t.deposito}<small>${t.depositoAyuda}</small><input class="medio" name="deposito" maxlength="14" autocomplete="off" value="${d.deposito}"></label><details><summary>${t.depositoCuanto}</summary><p class="suave">${t.depositoRegla}</p></details></div>
<p class="num" data-total="${idioma}" aria-live="polite" hidden>${t.totalAhora}: <strong></strong><span data-deposito hidden> · ${t.depositoCorto}: <strong></strong></span></p>
<label>${t.nota}<input name="nota" maxlength="400" value="${d.nota}"></label><div class="fila"><button>${t.guardarBorrador}</button><a href="${previo ? `${es.uno}/${previo.id}` : es.lista}">${t.volver}</a></div>`;
  const campos = previo ? { [tipo]: previo.id, version: previo.version } : { clave };
  return h`<div class="cabeza banda"><h1>${previo ? es.cambiar : es.nuevo}</h1></div><div class="corta formulario" style="max-width:46rem;margin-top:1.5rem">${forma(previo ? es.editar : es.crear, campos, h`<div class="pila" style="display:grid;gap:.75rem">${cuerpo}</div>`)}</div>`;
}

export const datosDe = (f) => ({
  cliente: f.cliente, idioma: "", telefono: f.telefono, correo: f.correo, emision: f.emision, vence: f.vence,
  impuesto: String(f.impuesto_pb / 100), deposito: f.deposito_centavos ? (f.deposito_centavos / 100).toFixed(2) : "", nota: f.nota,
  partidas: f.partidas.map((p) => ({ descripcion: p.descripcion, cantidad: String(p.cantidad_centesimas / 100), precio: (p.precio_centavos / 100).toFixed(2) })),
});

// What is still missing of the deposit. In an estimate, all of it.
const depositoPendiente = (d) => d.falta_deposito ?? d.deposito_centavos;

// The lines under the table: what it is, how much, and if it is the main one.
const totales = (f, idioma, t) =>
  [
    f.impuesto_centavos > 0 && [t.subtotal, f.subtotal_centavos],
    f.impuesto_centavos > 0 && [`${t.impuesto} ${f.impuesto_pb / 100}%`, f.impuesto_centavos],
    [t.total, f.total_centavos, !f.pagado],
    f.pagado > 0 && [t.pagado, f.pagado],
    f.pagado > 0 && [t.saldo, f.saldo, true],
    depositoPendiente(f) > 0 && [t.depositoCorto, depositoPendiente(f)],
  ].filter(Boolean).map(([que, centavos, grande]) => [que, dinero(centavos, idioma), grande]);

export const tabla = (f, idioma, t) =>
  h`<table><thead><tr><th>${t.descripcion}</th><th class="n">${t.cantidad}</th><th class="n">${t.precio}</th><th class="n">${t.total}</th></tr></thead><tbody>${f.partidas.map((p) => h`<tr><td>${p.descripcion}</td><td class="n">${p.cantidad_centesimas / 100}</td><td class="n">${dinero(p.precio_centavos, idioma)}</td><td class="n">${dinero(p.importe_centavos, idioma)}</td></tr>`)}</tbody></table>
<div class="totales">${totales(f, idioma, t).map(([que, cuanto, grande]) => h`<div${grande && h([' class="grande"'])}><span>${que}</span><span>${cuanto}</span></div>`)}</div>`;

// wa.me needs the country code. Ten digits means a U.S. number.
export const enlaceWhatsapp = (telefono, texto) => {
  const digitos = telefono.replace(/\D/g, "");
  return `https://wa.me/${digitos.length === 10 ? `1${digitos}` : digitos}?text=${encodeURIComponent(texto)}`;
};

const asuntoDe = (f, negocio) => `${TEXTOS[f.cliente_idioma].factura} ${f.codigo} · ${negocio.nombre}`;

// WhatsApp, email or copy: the person always sends it.
export const botonesDeEnvio = (d, texto, asunto, t) =>
  h`${d.telefono && h`<a class="boton" target="_blank" rel="noreferrer" href="${enlaceWhatsapp(d.telefono, texto)}">${t.porWhatsapp}</a>`}${d.correo && h`<a class="boton" href="mailto:${encodeURIComponent(d.correo).replace("%40", "@")}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}">${t.porCorreo}</a>`}<button class="claro" type="button" data-copiar="${texto}" data-listo="${t.copiado}">${t.copiar}</button>`;

export const enviarDocumento = ({ d, titulo, texto, asunto, pdf, t }) =>
  h`<section id="enviar" class="pila">${rotulo("facturas", titulo)}<p>${t.enviarTexto}</p><p class="cita">${texto}</p><div class="fila">${botonesDeEnvio(d, texto, asunto, t)}</div>${pdf && h`<p class="suave">${t.enviarPdf}</p><p>${pdf}</p>`}</section>`;

function recordatorios(f, idioma, t, negocio) {
  const espera = f.recordatorios.find((r) => r.estado === "pendiente");
  const listo = f.recordatorios.find((r) => r.estado === "aprobado");
  const otros = f.recordatorios.filter((r) => r !== espera && r !== listo);
  const asunto = asuntoDe(f, negocio);
  const copia = t.pedidoCopia(f, dinero(f.saldo, idioma));
  return h`<section id="recordatorio" class="pila">${rotulo("cobros", t.recordatorio)}
${listo && h`<p class="cita">${listo.texto}</p><p>${t.listoEnviar}</p><div class="fila">${botonesDeEnvio(f, listo.texto, asunto, t)}${forma("/recordatorio/enviado", { recordatorio: listo.recordatorio_id }, h`<button class="claro">${t.yaEnvie}</button>`)}</div>`}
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
  const pagos = h`<section id="pago" class="pila">${rotulo("pagos", t.pagos)}${aprobada && f.falta_deposito > 0 && h`<p class="alerta">${t.faltaDeposito(dinero(f.falta_deposito, idioma))}</p>`}${f.pagos.length ? h`<ul class="lista">${f.pagos.map((p) => h`<li><div class="renglon"><strong class="num">${dinero(p.importe_centavos, idioma)}</strong><span class="suave">${t.estadosPago[p.estado]}</span><span class="suave">${fechaCorta(p.fecha, idioma)}${p.metodo && ` · ${p.metodo}`}</span>${p.parte > 0 && h`<a class="chica" href="/impuestos">${t.impuestos.parteDe(dinero(p.parte, idioma))}</a>`}</div>
${p.estado === "propuesto" && h`<div class="fila" style="margin-top:.6rem">${forma("/pago/confirmar", { pago: p.pago_id }, h`<button>${t.confirmar}</button>`)}${forma("/pago/quitar", { pago: p.pago_id }, h`<button class="texto">${t.rechazar}</button>`)}</div>`}
${p.estado === "confirmado" && h`<details><summary>${t.anularPago}</summary><div>${forma("/pago/quitar", { pago: p.pago_id }, h`<button class="claro">${t.anularPago}</button>`)}</div></details>`}</li>`)}</ul>` : h`<p class="suave">${t.sinPagos}</p>`}
${f.saldo > 0 && h`<h3>${t.anotarPago}</h3>${forma("/pago/registrar", { factura: f.factura_id, clave }, h`<div class="campos"><label>${t.monto}<input name="importe" inputmode="decimal" maxlength="14" required value="${((f.falta_deposito || f.saldo) / 100).toFixed(2)}"></label><label>${t.fecha}<input name="fecha" type="date" max="${hoy}" required value="${hoy}"></label><label>${t.metodo}<input name="metodo" maxlength="40" placeholder="${t.metodoEj}"></label></div><button style="margin-top:.75rem">${t.guardarPago}</button>`)}`}</section>`;
  return h`<div class="cabeza banda"><div><p class="suave">${f.codigo} · ${t.situaciones[f.situacion]}</p><h1>${f.cliente}</h1><p class="${f.situacion === "vencida" ? "alerta" : "suave"}">${f.situacion === "vencida" ? t.vencio : t.vence} ${fecha(f.vence, idioma)}</p>${f.estimado && h`<p>${t.vieneDe} <a href="/estimado/${f.estimado.estimado_id}">${codigoEstimado(f.estimado)}</a></p>`}</div>${aprobada && h`<a class="boton claro" href="/factura/${f.factura_id}/imprimir">${t.imprimir}</a>`}</div>
<div class="dos"><div><section>${tabla(f, idioma, t)}${f.nota && h`<p class="cita">${f.nota}</p>`}
${borrador && h`<div class="pila" style="margin-top:1.5rem"><p class="suave">${t.aprobarNota}</p><div class="fila">${forma("/factura/aprobar", { factura: f.factura_id, version: f.version }, h`<button>${t.aprobarFactura}</button>`)}<a class="boton claro" href="/factura/${f.factura_id}/editar">${t.editar}</a>${forma("/factura/descartar", { factura: f.factura_id, version: f.version }, h`<button class="texto">${t.descartar}</button>`)}</div></div>`}</section>
${aprobada && f.saldo > 0 && h`${enviarDocumento({ d: f, titulo: t.enviarFactura, texto: mensajeFactura(f, negocio), asunto: asuntoDe(f, negocio), pdf: enlacePdf(negocio, hojaFactura(f), t, "claro"), t })}${recordatorios(f, idioma, t, negocio)}`}</div>
${(aprobada || f.pagos.length > 0) && h`<div>${pagos}${aprobada && !confirmados && h`<section><details><summary>${t.anular}</summary><div class="pila"><p class="suave">${t.anularNota}</p>${forma("/factura/anular", { factura: f.factura_id }, h`<button class="claro">${t.anular}</button>`)}</div></details></section>`}</div>`}</div>`;
}

// What the sheet for the customer says, in their own language. The page to print and the PDF file both come from here.
// "pagar" is the amount of the payment button, if there is one.
export const hojaFactura = (f) => {
  const t = TEXTOS[f.cliente_idioma];
  return { d: f, ruta: `/factura/${f.factura_id}`, titulo: `${t.factura} ${f.codigo}`, vence: t.vence, para: t.para, pagar: f.falta_deposito || f.saldo };
};

const botonDePago = ({ negocio, d, pagar }) => {
  const enlace = pagar > 0 && enlaceParaPagar(negocio, pagar);
  const t = TEXTOS[d.cliente_idioma];
  return enlace && { enlace, texto: t.pagarEnLinea, monto: `${depositoPendiente(d) > 0 ? t.depositoCorto : t.saldo}: ${dinero(pagar, d.cliente_idioma)}` };
};

const hayPdf = (negocio, d) => cabeEnPdf(negocio.nombre, negocio.formas_pago, d.cliente, d.nota, ...d.partidas.map((p) => p.descripcion));
export const enlacePdf = (negocio, { d, ruta }, t, clase = "") => hayPdf(negocio, d) && h`<a class="boton${clase && ` ${clase}`}" href="${ruta}/pdf" download data-pdf>${t.descargarPdf}</a>`;

export function impresa({ idioma, negocio, logo, hoja }) {
  const { d, ruta, titulo, vence, para, firma } = hoja;
  const lengua = d.cliente_idioma;
  const t = TEXTOS[lengua];
  const mio = TEXTOS[idioma];
  const pago = botonDePago({ negocio, ...hoja });
  return h`<div class="fila noimprime" style="margin-top:1.5rem">${enlacePdf(negocio, hoja, mio)}<button class="claro" type="button" data-imprimir hidden>${mio.imprimirBoton}</button><a href="${ruta}">${mio.volver}</a></div>
<article class="papel" lang="${lengua}"><header><div>${logo && h`<img class="logo" src="${logo}" alt="">`}<h1>${negocio.nombre}</h1></div><div><h2>${titulo}</h2><p>${fecha(d.emision, lengua)}</p><p><strong>${vence} ${fecha(d.vence, lengua)}</strong></p></div></header><p class="suave">${para}</p><p><strong>${d.cliente}</strong></p>${tabla(d, lengua, t)}
${pago && h`<p class="pagar"><a href="${pago.enlace}" target="_blank" rel="noreferrer">${pago.texto}</a><span><strong class="num">${pago.monto}</strong><br><span class="direccion">${pago.enlace}</span></span></p>`}
${negocio.formas_pago && h`<p style="margin-top:2rem"><strong>${t.formas}:</strong> ${negocio.formas_pago}</p>`}${d.nota && h`<p style="margin-top:.75rem">${d.nota}</p>`}${firma && h`<p class="firma"><span>${firma[0]}</span><span>${firma[1]}</span></p>`}</article>`;
}

// The same sheet as a file, or nothing if it has letters the file can't draw.
export function enPdf({ negocio, logo, hoja }) {
  const { d, vence } = hoja;
  if (!hayPdf(negocio, d)) return null;
  const lengua = d.cliente_idioma;
  const t = TEXTOS[lengua];
  return hacerPdf({
    ...hoja, negocio, logo, fecha: fecha(d.emision, lengua), vence: `${vence} ${fecha(d.vence, lengua)}`, columnas: [t.descripcion, t.cantidad, t.precio, t.total],
    totales: totales(d, lengua, t), pagar: botonDePago({ negocio, ...hoja }), formas: negocio.formas_pago && `${t.formas}: ${negocio.formas_pago}`,
  });
}
