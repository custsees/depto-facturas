import { claveDe, estadoDeClave } from "./clave.js";
import { anotarVersion, buscarActualizacion, decidirActualizacion, leerActualizacion, leerFoto } from "./datos/actualizaciones.js";
import { aniosConDatos, excelDelAnio, juntarAnio } from "./contador.js";
import { enlazarCuenta, listarAyudantes, marcarW9, pagarAyudante, quitarPagoAyudante } from "./datos/ayudantes.js";
import { Aviso } from "./datos/comun.js";
import { MAX_COPIA, exportar, restaurar } from "./datos/copia.js";
import { cargarEjemplos, quitarEjemplos } from "./datos/ejemplos.js";
import { aprobarEstimado, crearEstimado, editarEstimado, facturarEstimado, leerEstimado, listarEstimados, moverEstimado, SE_EDITA } from "./datos/estimados.js";
import { anularFactura, aprobarFactura, crearBorrador, descartarFactura, editarBorrador, leerFactura, listarClientes, listarFacturas } from "./datos/facturas.js";
import { agregarCuenta, listarCuentas, pagarCuenta, proyectar, quitarCuenta, saldoDeHoy } from "./datos/flujo.js";
import { anotarApartado, anotarImpuesto, guardarRegla, leerReglas, mirarImpuestos, parteDe, quitarApartado } from "./datos/impuestos.js";
import { descartarIdea, empezarIdea, guardarOficio, mirarIdeas, terminarIdea } from "./datos/ideas.js";
import { guardarManana, leerManana } from "./datos/manana.js";
import { MAX_LOGO, guardarLogo, leerLogo, quitarLogo } from "./datos/marca.js";
import { PERMISOS, cambiarIdioma, cambiarPermiso, guardarEnlace, guardarNegocio, guardarSaldo, leerNegocio } from "./datos/negocio.js";
import { confirmarPago, quitarPago, registrarPago } from "./datos/pagos.js";
import { guardarDireccion, guardarTema, leerPreferencias } from "./datos/preferencias.js";
import { aceptarPropuesta, leerPropuestas, rechazarPropuesta } from "./datos/propuestas.js";
import { aprobarRecordatorio, guardarRecordatorio, marcarEnviado, rechazarRecordatorio } from "./datos/recordatorios.js";
import { agregarServicio, guardarMensaje, guardarServicios, listarMensajes, listarServicios, ponerPaquete, quitarServicio } from "./datos/servicios.js";
import { leerTarea, leerTareas, quitarTarea, ultimaDeOpenAI } from "./datos/tareas.js";
import { EQUIPO, PERIODOS, leerTrabajo } from "./datos/trabajo.js";
import { esZona, hoyEn } from "./dinero.js";
import { comoVa, mensajeDeManana } from "./manana.js";
import { responderMcp } from "./mcp.js";
import { MAX_FOTO, MAX_VOZ, preguntar } from "./nora.js";
import { AREAS, mirarOficina } from "./oficina.js";
import { paginaActualizar } from "./paginas/actualizar.js";
import { paginaAyudantes } from "./paginas/ayudantes.js";
import { paginaClave } from "./paginas/clave.js";
import { detalleEstimado, hojaEstimado, listaEstimados, sePuedeVer } from "./paginas/estimados.js";
import { datosDe, detalle, enPdf, formulario, hojaFactura, impresa, lista } from "./paginas/facturas.js";
import { flujo } from "./paginas/flujo.js";
import { h } from "./paginas/html.js";
import { paginaIdeas } from "./paginas/ideas.js";
import { paginaImpuestos } from "./paginas/impuestos.js";
import { paginaManana } from "./paginas/manana.js";
import { marco } from "./paginas/marco.js";
import { bienvenida, miNegocio } from "./paginas/negocio.js";
import { oficina, paginaTareas } from "./paginas/oficina.js";
import { elegirOficio, listaServicios, paginaMensajes, revisarPaquete } from "./paginas/servicios.js";
import { paginaTrabajo } from "./paginas/trabajo.js";
import { OFICIOS } from "./paquetes.js";
import { personalizarTextos } from "./personalizar.js";
import { AVISOS, TEXTOS, recordatorio } from "./textos.js";

personalizarTextos(TEXTOS);

const CABECERAS = {
  "cache-control": "private, no-store",
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'",
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
};
const MAX_FORMULARIO = 100_000;
const LIMITES = { "/restaurar": MAX_COPIA, "/marca/logo": MAX_LOGO + 10_000, "/preguntar": MAX_FOTO + MAX_VOZ };

const paginaHtml = (texto, status = 200) =>
  new Response(texto, { status, headers: { ...CABECERAS, "content-type": "text/html; charset=utf-8" } });
const archivoPdf = (papel) => {
  const datos = enPdf(papel);
  if (!datos) throw new Aviso("no_encontrado", 404);
  return new Response(datos, { headers: { ...CABECERAS, "content-type": "application/pdf", "content-disposition": `attachment; filename="${papel.hoja.titulo.replaceAll(" ", "-")}.pdf"` } });
};
const archivoExcel = (datos, nombre) =>
  new Response(datos, { headers: { ...CABECERAS, "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${nombre}.xlsx"` } });
const ir = (destino) => new Response(null, { status: 303, headers: { ...CABECERAS, location: destino } });
const conAviso = (ruta, clave, valor) => {
  const [camino, ancla] = ruta.split("#");
  return `${camino}${camino.includes("?") ? "&" : "?"}${clave}=${valor}${ancla ? `#${ancla}` : ""}`;
};
// Back to where the person asked, with the answer open.
const conTarea = (destino, tarea) => `${conAviso(destino, "tarea", tarea)}${destino.startsWith("/ideas") ? "#preguntar" : ""}`;
// Only addresses inside this site: "//otro.com" and "https://..." go to the home page instead.
const rutaPropia = (ruta) => (/^\/(?![/\\])[\w/?=&-]*$/.test(ruta ?? "") ? ruta : "/");
const idDe = (valor) => (/^\d{1,9}$/.test(String(valor)) ? Number(valor) : 0);

// Only this page may send its forms. Sites can serve the page through another internal
// address, so the browser's own signal goes first.
function vieneDeEstaPagina(request, url) {
  const sitio = request.headers.get("sec-fetch-site");
  return sitio ? sitio === "same-origin" : request.headers.get("origin") === url.origin;
}

function datosDocumento(d) {
  const [descripcion, cantidad, precio] = ["descripcion", "cantidad", "precio"].map((n) => d.getAll(n).map(String));
  const uno = (n) => String(d.get(n) ?? "").trim();
  return {
    cliente: uno("cliente"), idioma: uno("idioma"), telefono: uno("telefono"), correo: uno("correo"), emision: uno("emision"),
    vence: uno("vence"), impuesto: uno("impuesto"), deposito: uno("deposito"), nota: uno("nota"),
    partidas: descripcion.map((texto, i) => ({ descripcion: texto, cantidad: cantidad[i] ?? "1", precio: precio[i] ?? "" })),
  };
}

// Each task with its problem in words, and without asking again for a level the person already chose.
const explicadas = (tareas, { idioma, permiso }) => tareas.map((x) => ({
  ...x,
  aviso: AVISOS[idioma][x.problema] ?? AVISOS[idioma].error,
  falta_permiso: PERMISOS.indexOf(x.falta_permiso) > PERMISOS.indexOf(permiso) ? x.falta_permiso : null,
}));

// Extras, like the news about versions or the page color, must never stop the office from opening.
async function sinDetener(leer, que) {
  try {
    return await leer();
  } catch (error) {
    console.warn(`No se pudo leer ${que}:`, error?.message);
    return null;
  }
}

async function verOficina(url, env, ownerId, negocio, hoy, novedad) {
  const db = env.DB;
  const o = await mirarOficina(db, ownerId, negocio, hoy);
  const [pedida, area] = [idDe(url.searchParams.get("tarea")), url.searchParams.get("area")];
  const abierta = o.tareas.find((x) => x.tarea_id === pedida);
  return oficina({
    idioma: negocio.idioma, o, novedad, conClave: Boolean(claveDe(env)), soloLee: negocio.permiso === "lectura", clave: crypto.randomUUID(), tareas: explicadas(o.tareas, negocio),
    area: AREAS.includes(area) ? area : null, abierta: abierta?.tarea_id,
    llega: abierta?.estado === "lista" && AREAS.includes(abierta.area) ? abierta.area : null,
  });
}

async function ver(url, env, ownerId, negocio, idioma, tema, ctx) {
  const db = env.DB;
  const t = TEXTOS[idioma];
  const ruta = url.pathname;
  const base = { negocio, idioma, tema, ruta: rutaPropia(ruta), hecho: url.searchParams.get("hecho"), problema: url.searchParams.get("problema") };
  if (!negocio || ruta === "/empezar") {
    if (negocio && !negocio.es_ejemplo) return ir("/negocio");
    return paginaHtml(marco({ ...base, titulo: t.departamento, cuerpo: bienvenida({ idioma, negocio }) }));
  }
  const hoy = hoyEn(negocio.zona);

  if (ruta === "/") {
    const novedad = await sinDetener(() => leerActualizacion(db, ownerId), "las versiones");
    if (novedad && !novedad.anotada) await sinDetener(() => anotarVersion(db, ownerId), "la versión instalada");
    // Once a day and after answering, so the page never waits for it.
    if (novedad?.toca && ctx?.waitUntil) {
      ctx.waitUntil(buscarActualizacion(db, ownerId).catch((error) => console.warn("No se revisaron las versiones:", error?.message)));
    }
    return paginaHtml(marco({ ...base, aqui: "inicio", titulo: t.departamento, llena: true, cuerpo: await verOficina(url, env, ownerId, negocio, hoy, novedad) }));
  }
  if (ruta === "/tareas") {
    const cuerpo = paginaTareas({ idioma, tareas: explicadas(await leerTareas(db, ownerId), negocio) });
    return paginaHtml(marco({ ...base, aqui: "tareas", titulo: t.tareas, cuerpo }));
  }
  if (ruta === "/trabajo") {
    const [dias, quien] = [Number(url.searchParams.get("dias")), url.searchParams.get("quien")];
    const trabajo = await leerTrabajo(db, ownerId, { zona: negocio.zona, dias: PERIODOS.includes(dias) ? dias : PERIODOS[0] });
    const cuerpo = paginaTrabajo({ idioma, negocio, trabajo, quien: ["persona", ...EQUIPO].includes(quien) ? quien : "" });
    return paginaHtml(marco({ ...base, aqui: "tareas", titulo: t.trabajo.titulo, cuerpo }));
  }
  if (ruta === "/facturas") {
    const cuerpo = lista({ idioma, facturas: await listarFacturas(db, ownerId, hoy), ver: url.searchParams.get("ver"), para: url.searchParams.get("para") });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo: t.facturas, cuerpo }));
  }
  if (ruta === "/facturas/nueva") {
    const cuerpo = formulario({ idioma, negocio, hoy, clientes: await listarClientes(db, ownerId), servicios: await listarServicios(db, ownerId), clave: crypto.randomUUID() });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo: t.nuevaFactura, cuerpo }));
  }
  if (ruta === "/estimados") {
    const cuerpo = listaEstimados({ idioma, estimados: await listarEstimados(db, ownerId, hoy), ver: url.searchParams.get("ver") });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo: t.estimado.titulo, cuerpo }));
  }
  if (ruta === "/estimados/nuevo") {
    const cuerpo = formulario({ tipo: "estimado", idioma, negocio, hoy, clientes: await listarClientes(db, ownerId), servicios: await listarServicios(db, ownerId), clave: crypto.randomUUID() });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo: t.estimado.nuevo, cuerpo }));
  }
  if (ruta === "/flujo") {
    const cuentas = await listarCuentas(db, ownerId);
    const p = proyectar({ hoy, saldo: await saldoDeHoy(db, ownerId, negocio), facturas: await listarFacturas(db, ownerId, hoy), cuentas });
    const { length: propuestas } = await leerPropuestas(db, ownerId);
    return paginaHtml(marco({ ...base, aqui: "flujo", titulo: t.flujo, cuerpo: flujo({ idioma, propuestas, negocio, p, cuentas, hoy, ayudantes: await listarAyudantes(db, ownerId, hoy.slice(0, 4)), clave: crypto.randomUUID() }) }));
  }
  if (["/impuestos", "/impuestos/archivo", "/ayudantes"].includes(ruta)) {
    const anios = await aniosConDatos(db, ownerId, hoy);
    const pedido = url.searchParams.get("anio");
    const anio = anios.includes(pedido) ? pedido : anios[0];
    if (ruta === "/impuestos/archivo") {
      const lengua = ["es", "en"].find((x) => x === url.searchParams.get("lang")) ?? idioma;
      return archivoExcel(excelDelAnio(await juntarAnio(db, ownerId, anio, hoy), { idioma: lengua, negocio, hoy }), `${TEXTOS[lengua].contador.archivo}-${anio}`);
    }
    const clave = crypto.randomUUID();
    if (ruta === "/ayudantes") {
      const cuerpo = paginaAyudantes({ idioma, ayudantes: await listarAyudantes(db, ownerId, anio), cuentas: await listarCuentas(db, ownerId), hoy, anio, anios, clave });
      return paginaHtml(marco({ ...base, aqui: "flujo", titulo: t.ayudante.titulo, cuerpo }));
    }
    const cuerpo = paginaImpuestos({ idioma, i: await mirarImpuestos(db, ownerId), hoy, anios, clave });
    return paginaHtml(marco({ ...base, aqui: "flujo", titulo: t.impuestos.menu, cuerpo }));
  }
  if (ruta === "/servicios") {
    const servicios = await listarServicios(db, ownerId);
    const [oficio, nuevo, que] = ["oficio", "nuevo", "ver"].map((x) => url.searchParams.get(x));
    const cuerpo = OFICIOS.includes(oficio) ? revisarPaquete({ idioma, oficio, nuevo: nuevo === "1" })
      : que === "oficios" || (!servicios.length && que !== "lista") ? elegirOficio({ idioma, nuevo: nuevo === "1" }) : listaServicios({ idioma, servicios });
    return paginaHtml(marco({ ...base, aqui: "negocio", titulo: t.servicio.titulo, cuerpo }));
  }
  if (ruta === "/mensajes") {
    const cuerpo = paginaMensajes({ idioma, negocio, mensajes: await listarMensajes(db, ownerId), clientes: await listarClientes(db, ownerId), para: idDe(url.searchParams.get("para")) });
    return paginaHtml(marco({ ...base, aqui: "negocio", titulo: t.mensaje.titulo, cuerpo }));
  }
  if (ruta === "/negocio") {
    const cuerpo = miNegocio({ idioma, negocio, clave: await estadoDeClave(env, db, ownerId), logo: await leerLogo(db, ownerId) });
    return paginaHtml(marco({ ...base, aqui: "negocio", titulo: t.miNegocio, cuerpo }));
  }
  if (ruta === "/clave") {
    const direccion = (await sinDetener(() => leerPreferencias(db, ownerId), "la dirección"))?.direccion ?? "";
    const cuerpo = paginaClave({ idioma, negocio, k: await estadoDeClave(env, db, ownerId), direccion });
    return paginaHtml(marco({ ...base, aqui: "negocio", titulo: t.clave.titulo, cuerpo }));
  }
  if (ruta === "/actualizar") {
    let a = await leerActualizacion(db, ownerId);
    if (!a.anotada) await anotarVersion(db, ownerId);
    // Right after an update the saved list is the earlier version's. One try a minute, so a page without internet still opens fast.
    if (a.incompleta && !(Date.parse(a.revisado) > Date.now() - 60_000)) await sinDetener(() => buscarActualizacion(db, ownerId), "las versiones");
    a = await leerActualizacion(db, ownerId);
    return paginaHtml(marco({ ...base, aqui: "negocio", titulo: t.version.seccion, cuerpo: paginaActualizar({ idioma, a, ver: url.searchParams.get("ver") }) }));
  }
  if (ruta === "/ideas") {
    const pedida = idDe(url.searchParams.get("tarea"));
    const abierta = pedida ? explicadas(await leerTareas(db, ownerId), negocio).find((x) => x.tarea_id === pedida) : null;
    const cuerpo = paginaIdeas({
      idioma, negocio, abierta, v: await mirarIdeas(db, ownerId, negocio, hoy), conClave: Boolean(claveDe(env)), recien: idDe(url.searchParams.get("idea")), clave: crypto.randomUUID(),
    });
    return paginaHtml(marco({ ...base, aqui: "inicio", titulo: t.idea.titulo, cuerpo }));
  }
  if (ruta === "/manana") {
    const m = await leerManana(db, ownerId);
    const cuerpo = paginaManana({ idioma, negocio, m, va: comoVa(m, negocio.zona), mensaje: await mensajeDeManana(db, ownerId, negocio) });
    return paginaHtml(marco({ ...base, aqui: "inicio", titulo: t.manana.titulo, cuerpo }));
  }
  if (ruta === "/actualizar/foto") {
    const foto = await leerFoto(url.searchParams.get("version"), url.searchParams.get("cual"), idioma);
    if (!foto) throw new Aviso("no_encontrado", 404);
    return new Response(foto, { headers: { ...CABECERAS, "content-type": "image/webp", "cache-control": "private, max-age=86400" } });
  }
  if (ruta === "/copia") {
    return new Response(JSON.stringify(await exportar(db, ownerId)), {
      headers: { ...CABECERAS, "content-type": "application/json", "content-disposition": `attachment; filename="oficina-de-finanzas-${hoy}.json"` },
    });
  }
  const partes = /^\/(factura|estimado)\/(\d{1,9})(\/editar|\/imprimir|\/pdf)?$/.exec(ruta);
  if (!partes) throw new Aviso("no_encontrado", 404);
  const [, tipo, numero, parte] = partes;
  if (tipo === "estimado") {
    const e = await leerEstimado(db, ownerId, Number(numero), hoy);
    const mostrar = (cuerpo) => paginaHtml(marco({ ...base, aqui: "facturas", titulo: `${e.codigo} · ${e.cliente}`, cuerpo }));
    if (parte === "/editar") {
      if (!SE_EDITA.persona.includes(e.estado)) throw new Aviso("estimado_cerrado", 409);
      return mostrar(formulario({ tipo, idioma, negocio, hoy, clientes: await listarClientes(db, ownerId), servicios: await listarServicios(db, ownerId), datos: datosDe(e), previo: { id: e.estimado_id, version: e.version } }));
    }
    if (!parte) return mostrar(detalleEstimado({ idioma, negocio, e }));
    if (!sePuedeVer(e)) throw new Aviso("no_encontrado", 404);
    const papel = { idioma, negocio, logo: await leerLogo(db, ownerId), hoja: hojaEstimado(e) };
    return parte === "/pdf" ? archivoPdf(papel) : mostrar(impresa(papel));
  }
  const f = await leerFactura(db, ownerId, Number(numero), hoy);
  const titulo = `${f.codigo} · ${f.cliente}`;
  if (parte === "/editar") {
    if (f.estado !== "borrador") throw new Aviso("ya_aprobada", 409);
    const cuerpo = formulario({ idioma, negocio, hoy, clientes: await listarClientes(db, ownerId), servicios: await listarServicios(db, ownerId), datos: datosDe(f), previo: { id: f.factura_id, version: f.version } });
    return paginaHtml(marco({ ...base, aqui: "facturas", titulo, cuerpo }));
  }
  if (parte) {
    if (f.estado !== "aprobada") throw new Aviso("no_encontrado", 404);
    const papel = { idioma, negocio, logo: await leerLogo(db, ownerId), hoja: hojaFactura(f) };
    return parte === "/pdf" ? archivoPdf(papel) : paginaHtml(marco({ ...base, aqui: "facturas", titulo, cuerpo: impresa(papel) }));
  }
  const reglas = await leerReglas(db, ownerId);
  const pagos = f.pagos.map((p) => ({ ...p, parte: p.estado === "confirmado" ? parteDe({ ...p, impuesto_centavos: f.impuesto_centavos, total_centavos: f.total_centavos }, reglas) : 0 }));
  return paginaHtml(marco({ ...base, aqui: "facturas", titulo, cuerpo: detalle({ idioma, negocio, hoy, f: { ...f, pagos }, clave: crypto.randomUUID() }) }));
}

// Each action returns where to go next and which confirmation to show.
async function hacer(ruta, d, env, ownerId, negocio) {
  const db = env.DB;
  const uno = (nombre) => String(d.get(nombre) ?? "").trim();
  const id = (nombre) => idDe(uno(nombre));
  const objeto = () => Object.fromEntries([...d.keys()].map((n) => [n, uno(n)]));
  const volver = (alternativa) => (d.has("ruta") ? rutaPropia(uno("ruta")) : alternativa);

  if (ruta === "/idioma" || ruta === "/tema") {
    if (ruta === "/tema") await guardarTema(db, ownerId, uno("tema"));
    else await cambiarIdioma(db, ownerId, uno("idioma"));
    const destino = rutaPropia(uno("ruta"));
    return negocio ? [destino] : [`${destino}?lang=${uno("idioma") === "en" ? "en" : "es"}`];
  }
  if (ruta === "/ejemplos") {
    await cargarEjemplos(db, ownerId, { idioma: uno("idioma"), zona: esZona(uno("zona")) ? uno("zona") : "America/Chicago" });
    return ["/", "ejemplos"];
  }
  if (ruta === "/negocio/guardar") {
    await guardarNegocio(db, ownerId, objeto(), () => (negocio?.es_ejemplo ? quitarEjemplos(db, ownerId) : null));
    // A new office picks its trade next, and can say "not now".
    return [negocio && !negocio.es_ejemplo ? "/negocio" : "/servicios?nuevo=1", "negocio"];
  }
  if (ruta === "/restaurar") {
    const archivo = d.get("archivo");
    if (typeof archivo === "string" || !archivo) throw new Aviso("copia_invalida");
    await restaurar(db, ownerId, await archivo.text());
    return ["/", "restaurado"];
  }
  if (!negocio) throw new Aviso("falta_nombre", 409);
  const hoy = hoyEn(negocio.zona);

  const archivo = (nombre) => {
    const valor = d.get(nombre);
    return valor && typeof valor !== "string" && valor.size ? valor : null;
  };
  // The person allows a higher level from where they need it, never a lower one than they have.
  const permitir = async (nivel) => {
    if (PERMISOS.indexOf(nivel) <= PERMISOS.indexOf(negocio.permiso)) return;
    await cambiarPermiso(db, ownerId, negocio, nivel);
    negocio.permiso = nivel;
  };

  switch (ruta) {
    case "/preguntar": {
      await permitir(uno("permitir"));
      const id = await preguntar(env, db, ownerId, negocio, {
        texto: uno("texto"), cual: uno("rapida"), area: uno("area"), clave: uno("clave") || null, foto: archivo("foto"), voz: archivo("voz"),
      });
      return [conTarea(volver("/"), id)];
    }
    case "/tarea/repetir": {
      const anterior = await leerTarea(db, ownerId, id("tarea"));
      await permitir(uno("permitir"));
      const nueva = await preguntar(env, db, ownerId, negocio, { texto: anterior.texto, area: anterior.area });
      const destino = volver("/");
      return [destino.startsWith("/tareas") ? destino : conTarea(destino, nueva)];
    }
    case "/tarea/quitar":
      await quitarTarea(db, ownerId, id("tarea"));
      return ["/tareas", "tarea_quitada"];
    case "/ejemplos/quitar":
      await quitarEjemplos(db, ownerId);
      return ["/", "sin_ejemplos"];
    case "/permiso":
      await cambiarPermiso(db, ownerId, negocio, uno("permiso"));
      return [volver("/negocio"), "negocio"];
    case "/clave/probar": {
      if (!claveDe(env)) return ["/clave?problema=sin_clave#paso4"];
      // The test is a real question, so it proves the whole way. A failed test doesn't stay in the list of tasks.
      const { prueba } = TEXTOS[negocio.idioma].clave;
      const ultima = await ultimaDeOpenAI(db, ownerId);
      await preguntar(env, db, ownerId, negocio, { texto: prueba });
      if (ultima?.estado === "fallo" && ultima.texto === prueba) await quitarTarea(db, ownerId, ultima.tarea_id);
      return ["/clave"];
    }
    case "/actualizar/buscar":
      try {
        await buscarActualizacion(db, ownerId);
      } catch (error) {
        console.warn("No se revisaron las versiones:", error?.message);
        throw new Aviso("sin_versiones", 502);
      }
      return ["/actualizar", "version_revisada"];
    case "/actualizar/decidir":
      await decidirActualizacion(db, ownerId, uno("que"), uno("version"));
      return [volver("/actualizar"), "version_decidida"];
    case "/manana/guardar":
      await guardarManana(db, ownerId, { hora: uno("hora"), dias: uno("dias") });
      return ["/manana", "manana"];
    case "/saldo":
      await guardarSaldo(db, ownerId, negocio, uno("saldo"));
      return ["/flujo", "saldo"];
    case "/facturas/nueva":
      return [`/factura/${await crearBorrador(db, ownerId, datosDocumento(d), "persona", { clave: uno("clave") || null })}`, "borrador"];
    case "/factura/editar":
      await editarBorrador(db, ownerId, id("factura"), id("version"), datosDocumento(d), "persona", hoy);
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
    case "/estimados/nuevo":
      return [`/estimado/${await crearEstimado(db, ownerId, datosDocumento(d), "persona", { clave: uno("clave") || null })}`, "estimado_borrador"];
    case "/estimado/editar":
      await editarEstimado(db, ownerId, id("estimado"), id("version"), datosDocumento(d), "persona", hoy);
      return [`/estimado/${id("estimado")}`, "estimado_borrador"];
    case "/estimado/aprobar":
      await aprobarEstimado(db, ownerId, id("estimado"), id("version"), hoy);
      return [`/estimado/${id("estimado")}#enviar`, "estimado_aprobado"];
    case "/estimado/descartar":
      await moverEstimado(db, ownerId, id("estimado"), id("version"), "descartado", hoy);
      return [volver("/estimados"), "estimado_descartado"];
    case "/estimado/aceptar":
      await moverEstimado(db, ownerId, id("estimado"), id("version"), "aceptado", hoy);
      return [`/estimado/${id("estimado")}`, "estimado_aceptado"];
    case "/estimado/rechazar":
      await moverEstimado(db, ownerId, id("estimado"), id("version"), "rechazado", hoy);
      return [`/estimado/${id("estimado")}`, "estimado_rechazado"];
    case "/estimado/facturar": {
      const aprobar = uno("aprobar") === "1";
      const factura = await facturarEstimado(db, ownerId, id("estimado"), id("version"), { hoy, dias: negocio.dias_pago, aprobar });
      return aprobar ? [`/factura/${factura}#enviar`, "estimado_facturado"] : [`/factura/${factura}`, "estimado_cambiar"];
    }
    case "/marca/enlace":
      return ["/negocio#marca", (await guardarEnlace(db, ownerId, negocio, uno("enlace"))) ? "enlace" : "enlace_quitado"];
    case "/marca/logo":
      await guardarLogo(db, ownerId, negocio, d.get("logo"));
      return ["/negocio#marca", "logo"];
    case "/marca/logo/quitar":
      await quitarLogo(db, ownerId, negocio);
      return ["/negocio#marca", "logo_quitado"];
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
    case "/cuenta/aceptar":
      await aceptarPropuesta(db, ownerId, id("propuesta"), { ...objeto(), pagada: d.has("pagada") }, hoy);
      return [volver("/flujo"), "cuenta"];
    case "/cuenta/rechazar":
      await rechazarPropuesta(db, ownerId, id("propuesta"));
      return [volver("/flujo"), "cuenta_rechazada"];
    case "/cuenta/pagada":
      await pagarCuenta(db, ownerId, id("cuenta"), uno("vence"), hoy);
      return ["/flujo", "cuenta_pagada"];
    case "/cuenta/quitar":
      await quitarCuenta(db, ownerId, id("cuenta"));
      return ["/flujo", "cuenta_quitada"];
    case "/impuestos/regla":
      await guardarRegla(db, ownerId, { porcentaje: uno("porcentaje"), desde: uno("desde") }, hoy, negocio.es_ejemplo);
      return ["/impuestos", /^0*(\.0*)?$/.test(uno("porcentaje")) ? "apartado_fin" : "apartado_regla"];
    case "/impuestos/apartar":
      await anotarApartado(db, ownerId, objeto(), hoy, { clave: uno("clave") || null, ejemplo: negocio.es_ejemplo });
      return ["/impuestos", "apartado"];
    case "/impuestos/pagar":
      await anotarImpuesto(db, ownerId, objeto(), hoy, { clave: uno("clave") || null, ejemplo: negocio.es_ejemplo });
      return ["/impuestos", "apartado_impuesto"];
    case "/impuestos/quitar":
      await quitarApartado(db, ownerId, id("apartado"));
      return ["/impuestos", "apartado_quitado"];
    case "/ayudantes/pagar":
      await pagarAyudante(db, ownerId, objeto(), hoy, { clave: uno("clave") || null, ejemplo: negocio.es_ejemplo });
      return ["/ayudantes", "ayudante"];
    case "/ayudantes/quitar":
      await quitarPagoAyudante(db, ownerId, id("cuenta"), uno("vence"));
      return [`/ayudantes?anio=${id("anio")}`, "ayudante_quitado"];
    case "/ayudantes/w9":
      await marcarW9(db, ownerId, id("ayudante"), uno("tiene") === "1");
      return [`/ayudantes?anio=${id("anio")}`, "ayudante_w9"];
    case "/ayudantes/enlazar":
      await enlazarCuenta(db, ownerId, id("cuenta"), uno("nombre"), negocio.es_ejemplo);
      return ["/ayudantes", "ayudante_enlazado"];
    case "/servicios/paquete": {
      const elegidos = d.getAll("lleva").map((n) => ({ n: Number(n), precio: uno(`precio${n}`) }));
      await ponerPaquete(db, ownerId, uno("oficio"), elegidos, negocio.es_ejemplo);
      return [uno("nuevo") ? "/" : "/servicios", "paquete"];
    }
    case "/servicios/agregar":
      await agregarServicio(db, ownerId, objeto(), negocio.es_ejemplo);
      return ["/servicios", "servicios"];
    case "/servicios/guardar": {
      const [es, en, precio] = ["es", "en", "precio"].map((n) => d.getAll(n).map(String));
      await guardarServicios(db, ownerId, d.getAll("servicio").map((x, i) => ({ id: idDe(x), es: es[i], en: en[i], precio: precio[i] })), negocio.es_ejemplo);
      return ["/servicios", "servicios"];
    }
    case "/servicios/quitar":
      await quitarServicio(db, ownerId, id("quitar"));
      return ["/servicios?ver=lista", "servicio_quitado"];
    case "/ideas/empezar": {
      const idea = await empezarIdea(db, ownerId, negocio, uno("tipo"), hoy);
      return [`/ideas?idea=${idea}#idea-${idea}`, "idea_empezada"];
    }
    case "/ideas/no":
      await descartarIdea(db, ownerId, negocio, uno("tipo"), hoy);
      return ["/ideas", "idea_no"];
    case "/ideas/terminar":
      await terminarIdea(db, ownerId, negocio, id("idea"), uno("que"), hoy);
      return ["/ideas", uno("que") === "no" ? "idea_no" : "idea_hecha"];
    case "/ideas/oficio":
      await guardarOficio(db, ownerId, negocio, uno("oficio"));
      return ["/ideas#oficio", "oficio"];
    case "/mensajes/guardar":
      await guardarMensaje(db, ownerId, id("mensaje"), objeto());
      return [id("para") ? `/mensajes?para=${id("para")}` : "/mensajes", "mensaje"];
    default:
      throw new Aviso("no_encontrado", 404);
  }
}

// Where a person lands when an action could not be done.
async function explicar(error, { url, d, env, db, ownerId, negocio, idioma, tema }) {
  if (!(error instanceof Aviso)) console.error("Error en", url.pathname, error?.message);
  const problema = error instanceof Aviso ? error.codigo : "error";
  const status = error instanceof Aviso ? error.status : 500;
  const t = TEXTOS[idioma];
  const mostrar = (cuerpo) => paginaHtml(marco({ negocio, idioma, tema, titulo: t.departamento, problema, cuerpo }), status);
  const ruta = url.pathname;
  try {
    if (d && status === 400 && ["/facturas/nueva", "/factura/editar", "/estimados/nuevo", "/estimado/editar"].includes(ruta)) {
      const tipo = ruta.startsWith("/estimado") ? "estimado" : "factura";
      const previo = ruta.endsWith("/editar") ? { id: idDe(d.get(tipo)), version: idDe(d.get("version")) } : null;
      return mostrar(formulario({ tipo, idioma, negocio, hoy: hoyEn(negocio.zona), clientes: await listarClientes(db, ownerId), servicios: await listarServicios(db, ownerId), datos: datosDocumento(d), previo, clave: String(d.get("clave") ?? "") }));
    }
    if (d && negocio && ruta === "/marca/enlace") {
      return mostrar(miNegocio({ idioma, negocio, clave: await estadoDeClave(env, db, ownerId), logo: await leerLogo(db, ownerId), enlace: String(d.get("enlace") ?? "") }));
    }
    if (d && ruta === "/negocio/guardar") {
      const datos = Object.fromEntries([...d.entries()].map(([n, v]) => [n, String(v)]));
      const propio = negocio && !negocio.es_ejemplo;
      return mostrar(propio ? miNegocio({ idioma, negocio, clave: await estadoDeClave(env, db, ownerId), logo: await leerLogo(db, ownerId), datos }) : bienvenida({ idioma, negocio, datos }));
    }
  } catch (otro) {
    console.error("Error al explicar", otro?.message);
  }
  const [factura, estimado] = ["factura", "estimado"].map((n) => idDe(d?.get(n)));
  const destino = d?.has("propuesta") ? "/?area=cuentas" : factura ? `/factura/${factura}` : estimado ? `/estimado/${estimado}` : ruta.startsWith("/marca") ? "/negocio#marca" : ruta.startsWith("/cuenta") || ruta === "/saldo" ? "/flujo" : ruta.startsWith("/actualizar") ? "/actualizar" : ruta.startsWith("/clave") ? "/clave" : /^\/(ideas|manana|impuestos|ayudantes|servicios|mensajes)/.exec(ruta)?.[0] ?? "/";
  return mostrar(h`<p style="margin-top:1.5rem"><a class="boton" href="${destino}">${t.volver}</a></p>`);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // ChatGPT Sites adds this header after sign-in. Without it nobody sees any record.
    const ownerId = request.headers.get("oai-authenticated-user-id");
    if (!ownerId) {
      return new Response(`${TEXTOS.es.sinSesion}\n${TEXTOS.en.sinSesion}`, { status: 401, headers: { ...CABECERAS, "content-type": "text/plain; charset=utf-8" } });
    }
    const db = env.DB;
    if (url.pathname === "/mcp") return responderMcp(request, db, ownerId, ctx);

    const estado = { url, env, db, ownerId, negocio: null, tema: "", idioma: url.searchParams.get("lang") === "en" ? "en" : "es" };
    try {
      estado.negocio = await leerNegocio(db, ownerId);
      if (estado.negocio) estado.idioma = estado.negocio.idioma;
      const preferencias = await sinDetener(() => leerPreferencias(db, ownerId), "las preferencias");
      estado.tema = preferencias?.tema ?? "";
      if (request.method === "GET" || request.method === "HEAD") return await ver(url, env, ownerId, estado.negocio, estado.idioma, estado.tema, ctx);
      if (request.method !== "POST") throw new Aviso("no_encontrado", 405);
      if (!vieneDeEstaPagina(request, url)) throw new Aviso("origen", 403);
      // Sites may serve the page through an internal address, so the browser's own is the one to remember.
      const direccion = request.headers.get("origin") ?? "";
      if (preferencias && direccion !== preferencias.direccion && /^https:\/\/[a-z0-9.-]+$/.test(direccion)) {
        await sinDetener(() => guardarDireccion(db, ownerId, direccion), "la dirección");
      }
      // Read with a limit of its own, because the size header can be missing.
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > (LIMITES[url.pathname] ?? MAX_FORMULARIO)) throw new Aviso("archivo_grande", 413);
      estado.d = await new Response(bytes, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
      if (!estado.negocio && estado.d.get("idioma") === "en") estado.idioma = "en";
      const [destino, hecho] = await hacer(url.pathname, estado.d, env, ownerId, estado.negocio);
      return ir(hecho ? conAviso(destino, "hecho", hecho) : destino);
    } catch (error) {
      return explicar(error, estado);
    }
  },
};
