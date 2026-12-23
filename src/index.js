import { Aviso, leerActividad } from "./datos/comun.js";
import { MAX_COPIA, exportar, restaurar } from "./datos/copia.js";
import { cargarEjemplos, quitarEjemplos } from "./datos/ejemplos.js";
import { anularFactura, aprobarFactura, crearBorrador, descartarFactura, editarBorrador, leerFactura, listarClientes, listarFacturas } from "./datos/facturas.js";
import { agregarCuenta, listarCuentas, pagarCuenta, proyectar, quitarCuenta, saldoDeHoy } from "./datos/flujo.js";
import { cambiarIdioma, cambiarPermiso, guardarNegocio, guardarSaldo, leerNegocio } from "./datos/negocio.js";
import { confirmarPago, quitarPago, registrarPago } from "./datos/pagos.js";
import { aprobarRecordatorio, guardarRecordatorio, marcarEnviado, rechazarRecordatorio } from "./datos/recordatorios.js";
import { esZona, hoyEn } from "./dinero.js";
import { responderMcp } from "./mcp.js";
import { datosDe, detalle, formulario, impresa, lista } from "./paginas/facturas.js";
import { flujo } from "./paginas/flujo.js";
import { h } from "./paginas/html.js";
import { decisiones, inicio } from "./paginas/inicio.js";
import { marco } from "./paginas/marco.js";
import { bienvenida, miNegocio } from "./paginas/negocio.js";
import { TEXTOS, recordatorio } from "./textos.js";

const CABECERAS = {
  "cache-control": "private, no-store",
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src data:; img-src data:; form-action 'self'; base-uri 'none'",
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
};
const MAX_FORMULARIO = 100_000;
const RECIENTE = 5 * 60_000;

const paginaHtml = (texto, status = 200) =>
  new Response(texto, { status, headers: { ...CABECERAS, "content-type": "text/html; charset=utf-8" } });
const ir = (destino) => new Response(null, { status: 303, headers: { ...CABECERAS, location: destino } });
const conAviso = (ruta, clave, valor) => {
  const [camino, ancla] = ruta.split("#");
  return `${camino}${camino.includes("?") ? "&" : "?"}${clave}=${valor}${ancla ? `#${ancla}` : ""}`;
};
// Only addresses inside this site: "//otro.com" and "https://..." go to the home page instead.
const rutaPropia = (ruta) => (/^\/(?![/\\])[\w/?=&-]*$/.test(ruta ?? "") ? ruta : "/");
const idDe = (valor) => (/^\d{1,9}$/.test(String(valor)) ? Number(valor) : 0);

// Only this page may send its forms. Sites can serve the page through another internal
// address, so the browser's own signal goes first.
function vieneDeEstaPagina(request, url) {
  const sitio = request.headers.get("sec-fetch-site");
  return sitio ? sitio === "same-origin" : request.headers.get("origin") === url.origin;
}

function datosFactura(d) {
  const [descripcion, cantidad, precio] = ["descripcion", "cantidad", "precio"].map((n) => d.getAll(n).map(String));
  const uno = (n) => String(d.get(n) ?? "").trim();
  return {
    cliente: uno("cliente"), idioma: uno("idioma"), telefono: uno("telefono"), correo: uno("correo"), emision: uno("emision"),
    vence: uno("vence"), impuesto: uno("impuesto"), nota: uno("nota"),
    partidas: descripcion.map((texto, i) => ({ descripcion: texto, cantidad: cantidad[i] ?? "1", precio: precio[i] ?? "" })),
  };
}

// The agents' state comes from real records: something of theirs waits, they acted minutes ago, or neither.
function estadoAgentes(pendientes, actividad) {
  const hace = (acciones) =>
    actividad.some((a) => a.quien === "asistente" && acciones.test(a.accion) && Date.now() - Date.parse(a.cuando) < RECIENTE);
  const estado = (espera, acciones) => ({ estado: espera ? "espera" : hace(acciones) ? "trabajo" : "libre" });
  return [
    estado(pendientes.some((d) => d.tipo === "factura"), /^factura/),
    estado(pendientes.some((d) => d.tipo !== "factura"), /^(pago|recordatorio)/),
  ];
}

async function leerPendientes(db, ownerId, facturas) {
  const [recordatorios, pagos] = await db.batch([
    db.prepare("SELECT * FROM recordatorios WHERE owner_id = ? AND estado = 'pendiente' ORDER BY recordatorio_id").bind(ownerId),
    db.prepare("SELECT * FROM pagos WHERE owner_id = ? AND estado = 'propuesto' ORDER BY pago_id").bind(ownerId),
  ]);
  return decisiones({ facturas, recordatorios: recordatorios.results, pagos: pagos.results });
}

async function ver(url, db, ownerId, negocio, idioma) {
  const t = TEXTOS[idioma];
  const ruta = url.pathname;
  const base = { negocio, idioma, ruta: rutaPropia(ruta), hecho: url.searchParams.get("hecho"), problema: url.searchParams.get("problema") };
  if (!negocio || ruta === "/empezar") {
    if (negocio && !negocio.es_ejemplo) return ir("/negocio");
    return paginaHtml(marco({ ...base, titulo: t.departamento, cuerpo: bienvenida({ idioma, negocio }) }));
  }
  const hoy = hoyEn(negocio.zona);

  if (ruta === "/") {
    const [facturas, actividad] = [await listarFacturas(db, ownerId, hoy), await leerActividad(db, ownerId)];
    const pendientes = await leerPendientes(db, ownerId, facturas);
    const cuerpo = inicio({ idioma, negocio, hoy, facturas, pendientes, agentes: estadoAgentes(pendientes, actividad), movio: Boolean(base.hecho) });
    return paginaHtml(marco({ ...base, aqui: "inicio", titulo: t.departamento, cuerpo }));
  }
  if (ruta === "/facturas") {
    const cuerpo = lista({ idioma, facturas: await listarFacturas(db, ownerId, hoy), ver: url.searchParams.get("ver"), para: url.searchParams.get("para") });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo: t.facturas, cuerpo }));
  }
  if (ruta === "/facturas/nueva") {
    const cuerpo = formulario({ idioma, negocio, hoy, clientes: await listarClientes(db, ownerId), clave: crypto.randomUUID() });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo: t.nuevaFactura, cuerpo }));
  }
  if (ruta === "/flujo") {
    const cuentas = await listarCuentas(db, ownerId);
    const p = proyectar({ hoy, saldo: await saldoDeHoy(db, ownerId, negocio), facturas: await listarFacturas(db, ownerId, hoy), cuentas });
    return paginaHtml(marco({ ...base, aqui: "flujo", titulo: t.flujo, cuerpo: flujo({ idioma, negocio, p, cuentas, hoy, clave: crypto.randomUUID() }) }));
  }
  if (ruta === "/negocio") {
    const cuerpo = miNegocio({ idioma, negocio, actividad: await leerActividad(db, ownerId) });
    return paginaHtml(marco({ ...base, aqui: "negocio", titulo: t.miNegocio, cuerpo }));
  }
  if (ruta === "/copia") {
    return new Response(JSON.stringify(await exportar(db, ownerId)), {
      headers: { ...CABECERAS, "content-type": "application/json", "content-disposition": `attachment; filename="facturas-y-cobros-${hoy}.json"` },
    });
  }
  const partes = /^\/factura\/(\d{1,9})(\/editar|\/imprimir)?$/.exec(ruta);
  if (!partes) throw new Aviso("no_encontrado", 404);
  const f = await leerFactura(db, ownerId, Number(partes[1]), hoy);
  const titulo = `${f.codigo} · ${f.cliente}`;
  if (partes[2] === "/editar") {
    if (f.estado !== "borrador") throw new Aviso("ya_aprobada", 409);
    const cuerpo = formulario({ idioma, negocio, hoy, clientes: await listarClientes(db, ownerId), datos: datosDe(f), factura: f });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo, cuerpo }));
  }
  if (partes[2] === "/imprimir") {
    if (f.estado !== "aprobada") throw new Aviso("no_encontrado", 404);
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo, cuerpo: impresa({ negocio, f, idioma }) }));
  }
  return paginaHtml(marco({ ...base, aqui: "facturas", titulo, cuerpo: detalle({ idioma, negocio, hoy, f, clave: crypto.randomUUID() }) }));
}

// Each action returns where to go next and which confirmation to show.
async function hacer(ruta, d, db, ownerId, negocio) {
  const uno = (nombre) => String(d.get(nombre) ?? "").trim();
  const id = (nombre) => idDe(uno(nombre));
  const objeto = () => Object.fromEntries([...d.keys()].map((n) => [n, uno(n)]));
  const volver = (alternativa) => (d.has("ruta") ? rutaPropia(uno("ruta")) : alternativa);

  if (ruta === "/idioma") {
    await cambiarIdioma(db, ownerId, uno("idioma"));
    const destino = rutaPropia(uno("ruta"));
    return negocio ? [destino] : [`${destino}?lang=${uno("idioma") === "en" ? "en" : "es"}`];
  }
  if (ruta === "/ejemplos") {
    await cargarEjemplos(db, ownerId, { idioma: uno("idioma"), zona: esZona(uno("zona")) ? uno("zona") : "America/Chicago" });
    return ["/", "ejemplos"];
  }
  if (ruta === "/negocio/guardar") {
    await guardarNegocio(db, ownerId, objeto(), () => (negocio?.es_ejemplo ? quitarEjemplos(db, ownerId) : null));
    return [negocio && !negocio.es_ejemplo ? "/negocio" : "/", "negocio"];
  }
  if (ruta === "/restaurar") {
    const archivo = d.get("archivo");
    if (typeof archivo === "string" || !archivo) throw new Aviso("copia_invalida");
    await restaurar(db, ownerId, await archivo.text());
    return ["/", "restaurado"];
  }
  if (!negocio) throw new Aviso("falta_nombre", 409);
  const hoy = hoyEn(negocio.zona);

  switch (ruta) {
    case "/ejemplos/quitar":
      await quitarEjemplos(db, ownerId);
      return ["/", "sin_ejemplos"];
    case "/permiso":
      await cambiarPermiso(db, ownerId, negocio, uno("permiso"));
      return ["/negocio", "negocio"];
    case "/saldo":
      await guardarSaldo(db, ownerId, negocio, uno("saldo"));
      return ["/flujo", "saldo"];
    case "/facturas/nueva":
      return [`/factura/${await crearBorrador(db, ownerId, datosFactura(d), "persona", { clave: uno("clave") || null })}`, "borrador"];
    case "/factura/editar":
      await editarBorrador(db, ownerId, id("factura"), id("version"), datosFactura(d), "persona", hoy);
      return [`/factura/${id("factura")}`, "borrador"];
    case "/factura/aprobar":
      await aprobarFactura(db, ownerId, id("factura"), id("version"));
      return [volver(`/factura/${id("factura")}`), "aprobada"];
    case "/factura/descartar":
      await descartarFactura(db, ownerId, id("factura"), id("version"));
      return [volver("/facturas"), "descartada"];
    case "/factura/anular":
      await anularFactura(db, ownerId, id("factura"));
      return [`/factura/${id("factura")}`, "anulada"];
    case "/pago/registrar":
      await registrarPago(db, ownerId, id("factura"), objeto(), hoy, uno("clave") || null);
      return [`/factura/${id("factura")}`, "pago"];
    case "/pago/confirmar":
      return [volver(`/factura/${await confirmarPago(db, ownerId, id("pago"))}`), "pago"];
    case "/pago/quitar":
      return [volver(`/factura/${await quitarPago(db, ownerId, id("pago"))}`), "pago_quitado"];
    case "/recordatorio/preparar": {
      const f = await leerFactura(db, ownerId, id("factura"), hoy);
      await guardarRecordatorio(db, ownerId, f.factura_id, recordatorio(f, negocio, hoy), "persona");
      return [`/factura/${f.factura_id}#recordatorio`, "recordatorio"];
    }
    case "/recordatorio/aprobar":
      return [`/factura/${await aprobarRecordatorio(db, ownerId, id("recordatorio"), id("version"), String(d.get("texto") ?? ""))}#recordatorio`, "recordatorio_ok"];
    case "/recordatorio/rechazar":
      return [volver(`/factura/${await rechazarRecordatorio(db, ownerId, id("recordatorio"))}`), "recordatorio_no"];
    case "/recordatorio/enviado":
      return [`/factura/${await marcarEnviado(db, ownerId, id("recordatorio"))}`, "enviado"];
    case "/cuenta/agregar":
      await agregarCuenta(db, ownerId, objeto(), { clave: uno("clave") || null, ejemplo: negocio.es_ejemplo });
      return ["/flujo", "cuenta"];
    case "/cuenta/pagada":
      await pagarCuenta(db, ownerId, id("cuenta"), uno("vence"), hoy);
      return ["/flujo", "cuenta_pagada"];
    case "/cuenta/quitar":
      await quitarCuenta(db, ownerId, id("cuenta"));
      return ["/flujo", "cuenta_quitada"];
    default:
      throw new Aviso("no_encontrado", 404);
  }
}

// Where a person lands when an action could not be done.
async function explicar(error, { url, d, db, ownerId, negocio, idioma }) {
  if (!(error instanceof Aviso)) console.error("Error en", url.pathname, error?.message);
  const problema = error instanceof Aviso ? error.codigo : "error";
  const status = error instanceof Aviso ? error.status : 500;
  const t = TEXTOS[idioma];
  const mostrar = (cuerpo) => paginaHtml(marco({ negocio, idioma, titulo: t.departamento, problema, cuerpo }), status);
  const ruta = url.pathname;
  try {
    if (d && status === 400 && (ruta === "/facturas/nueva" || ruta === "/factura/editar")) {
      const factura = ruta === "/factura/editar" ? { factura_id: idDe(d.get("factura")), version: idDe(d.get("version")) } : null;
      return mostrar(formulario({ idioma, negocio, hoy: hoyEn(negocio.zona), clientes: await listarClientes(db, ownerId), datos: datosFactura(d), factura, clave: String(d.get("clave") ?? "") }));
    }
    if (d && ruta === "/negocio/guardar") {
      const datos = Object.fromEntries([...d.entries()].map(([n, v]) => [n, String(v)]));
      const propio = negocio && !negocio.es_ejemplo;
      return mostrar(propio ? miNegocio({ idioma, negocio, actividad: await leerActividad(db, ownerId), datos }) : bienvenida({ idioma, negocio, datos }));
    }
  } catch (otro) {
    console.error("Error al explicar", otro?.message);
  }
  const factura = idDe(d?.get("factura"));
  const destino = factura ? `/factura/${factura}` : ruta.startsWith("/cuenta") || ruta === "/saldo" ? "/flujo" : "/";
  return mostrar(h`<p style="margin-top:1.5rem"><a class="boton" href="${destino}">${t.volver}</a></p>`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // ChatGPT Sites adds this header after sign-in. Without it nobody sees any record.
    const ownerId = request.headers.get("oai-authenticated-user-id");
    if (!ownerId) {
      return new Response(`${TEXTOS.es.sinSesion}\n${TEXTOS.en.sinSesion}`, { status: 401, headers: { ...CABECERAS, "content-type": "text/plain; charset=utf-8" } });
    }
    const db = env.DB;
    if (url.pathname === "/mcp") return responderMcp(request, db, ownerId);

    const estado = { url, db, ownerId, negocio: null, idioma: url.searchParams.get("lang") === "en" ? "en" : "es" };
    try {
      estado.negocio = await leerNegocio(db, ownerId);
      if (estado.negocio) estado.idioma = estado.negocio.idioma;
      if (request.method === "GET" || request.method === "HEAD") return await ver(url, db, ownerId, estado.negocio, estado.idioma);
      if (request.method !== "POST") throw new Aviso("no_encontrado", 405);
      if (!vieneDeEstaPagina(request, url)) throw new Aviso("origen", 403);
      // Read with a limit of its own, because the size header can be missing.
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > (url.pathname === "/restaurar" ? MAX_COPIA : MAX_FORMULARIO)) throw new Aviso("archivo_grande", 413);
      estado.d = await new Response(bytes, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
      if (!estado.negocio && estado.d.get("idioma") === "en") estado.idioma = "en";
      const [destino, hecho] = await hacer(url.pathname, estado.d, db, ownerId, estado.negocio);
      return ir(hecho ? conAviso(destino, "hecho", hecho) : destino);
    } catch (error) {
      return explicar(error, estado);
    }
  },
};
