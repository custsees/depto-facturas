// The door for ChatGPT: the same tools the office uses, in the form its plugins expect.
import { CUALES, buscarActualizacion, leerActualizacion, leerFoto, tocaContar } from "./datos/actualizaciones.js";
import { HERRAMIENTAS, REGLAS, ejecutar } from "./herramientas.js";
import { instruccionesPropias } from "./personalizar.js";
import { TARJETA, TIPO_TARJETA, tarjeta } from "./tarjeta.js";
import { VERSION } from "./version.js";

// ChatGPT can speak either form of the protocol: 2026-07-28 sends its version with every
// request, and the earlier ones start with "initialize".
const ACTUAL = "2026-07-28";
const VERSIONES = ["2025-11-25", "2025-06-18", "2025-03-26"];
const CAPACIDADES = { tools: {}, resources: {} };
const SERVIDOR = { name: "depto-facturas", title: "Oficina de finanzas", version: VERSION };
const INSTRUCCIONES = `Eres Nora, la asistente de la oficina de finanzas de un negocio pequeño: facturas, cobros, pagos, cuentas por pagar y flujo de efectivo.
${REGLAS}
- Si la persona pregunta qué está pasando, cómo va la oficina o qué tiene para hoy, usa ver_oficina. Contesta área por área, con el nombre de quien la lleva, y empieza por lo que hay para hoy.
- Si la persona pide revisar sus tareas, usa ver_tareas_en_espera, haz cada una y guarda la respuesta con contestar_tarea.
- Si pide su mensaje de la mañana, o lo pide una tarea programada, usa ver_mensaje_manana y da el mensaje tal como viene, sin agregar nada. Si te pide recibirlo cada mañana, crea tú la tarea programada en ChatGPT: la oficina no puede.
- Si pregunta qué puede hacer su oficina, cómo se hace algo en la página, qué versiones saltó o qué le falta, usa ver_versiones.
- Si un resultado trae version_nueva, contesta primero lo que la persona pidió. Al final agrega una sola línea: que su oficina tiene una versión nueva, su título, y si quiere ver qué trae. No lo repitas en el mismo chat.
- Si quiere verlo, o pregunta qué hay de nuevo, usa ver_novedades. Si la deja para después o no la quiere, usa decidir_version.
- Si quiere actualizar, sigue en este mismo chat los pasos de si_dice_que_si. Sin un sí de la persona no actualices nada.${instruccionesPropias()}`;

// ChatGPT reads the card's address under either name.
const CON_TARJETA = {
  ui: { resourceUri: TARJETA }, "openai/outputTemplate": TARJETA,
  "openai/toolInvocation/invoking": "Buscando novedades…", "openai/toolInvocation/invoked": "Novedades de tu oficina",
};
const PUBLICAS = HERRAMIENTAS.map(({ permiso, area, soloChat, tarjeta: conTarjeta, ...publica }) => ({ ...publica, ...(conTarjeta && { _meta: CON_TARJETA }) }));

const RECURSO = { uri: TARJETA, name: "novedades", title: "Novedades de la oficina", mimeType: TIPO_TARJETA };
// No outside addresses: the pictures travel with the answer.
const leerRecurso = () => ({ ...RECURSO, text: tarjeta(), _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] }, prefersBorder: true } } });

const enTexto = (bytes) => `data:image/webp;base64,${btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))}`;
async function fotosDe(datos) {
  const fotos = await Promise.all(CUALES.map(async (cual) => [cual, datos[cual] ? await leerFoto(datos.version, cual, datos.idioma) : null]));
  return Object.fromEntries(fotos.filter(([, bytes]) => bytes).map(([cual, bytes]) => [cual, enTexto(bytes)]));
}

// Once a week at most, after answering, and never if the owner skipped the version or turned the notices off.
async function avisoDeVersion(db, ownerId, ctx) {
  try {
    const a = await leerActualizacion(db, ownerId);
    if (a.toca && ctx?.waitUntil) {
      ctx.waitUntil(buscarActualizacion(db, ownerId).catch((error) => console.warn("No se revisaron las versiones:", error?.message)));
    }
    if (!a.mostrar || !(await tocaContar(db, ownerId))) return [];
    const [{ version, es, en }] = a.nuevas;
    return [{ type: "text", text: JSON.stringify({ version_nueva: { version, titulo: { es: es.titulo, en: en.titulo } } }) }];
  } catch (error) {
    console.warn("No se pudo leer las versiones:", error?.message);
    return [];
  }
}

async function llamar(herramienta, args, db, ownerId, ctx) {
  const { texto, datos, error } = await ejecutar(herramienta, args, db, ownerId);
  const content = [{ type: "text", text: texto }];
  if (error) return { content, isError: true };
  if (herramienta.tarjeta) return { content, structuredContent: datos, _meta: { fotos: await fotosDe(datos) }, isError: false };
  // The morning message goes out as it is, without news about versions.
  if (!["decidir_version", "ver_mensaje_manana"].includes(herramienta.name)) content.push(...(await avisoDeVersion(db, ownerId, ctx)));
  return { content, isError: false };
}

// The headers repeat what the body says. A request that contradicts itself is refused.
function contradiccion(headers, version, method, nombre) {
  const difiere = (cabecera, valor) => headers.has(cabecera) && headers.get(cabecera) !== valor;
  return (
    difiere("mcp-protocol-version", version) ||
    difiere("mcp-method", method) ||
    (["tools/call", "resources/read"].includes(method) && difiere("mcp-name", nombre))
  );
}

export async function responderMcp(request, db, ownerId, ctx) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const responder = (cuerpo, status = 200) => Response.json({ jsonrpc: "2.0", ...cuerpo }, { status });

  let mensaje;
  try {
    mensaje = await request.json();
  } catch {
    return responder({ id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  if (mensaje?.jsonrpc !== "2.0" || typeof mensaje.method !== "string") {
    return responder({ id: null, error: { code: -32600, message: "Invalid Request" } }, 400);
  }
  const { id, method, params } = mensaje;
  if (id === undefined) return new Response(null, { status: 202 });

  const version = params?._meta?.["io.modelcontextprotocol/protocolVersion"];
  const actual = version !== undefined || method === "server/discover";
  if (version !== undefined) {
    if (contradiccion(request.headers, version, method, params.name ?? params.uri)) {
      return responder({ id, error: { code: -32020, message: "Header mismatch" } }, 400);
    }
    if (version !== ACTUAL) {
      const data = { supported: [ACTUAL], requested: version };
      return responder({ id, error: { code: -32022, message: "Unsupported protocol version", data } }, 400);
    }
  }
  const exito = (result) =>
    responder({
      id,
      result: actual
        ? { resultType: "complete", ...result, _meta: { ...result._meta, "io.modelcontextprotocol/serverInfo": SERVIDOR } }
        : result,
    });
  const cache = actual ? { ttlMs: 0, cacheScope: "private" } : {};

  if (method === "server/discover") {
    return exito({ supportedVersions: [ACTUAL], capabilities: CAPACIDADES, instructions: INSTRUCCIONES, ...cache });
  }
  if (method === "initialize" && !actual) {
    const pedida = params?.protocolVersion;
    return exito({
      protocolVersion: VERSIONES.includes(pedida) ? pedida : VERSIONES[0],
      capabilities: CAPACIDADES,
      serverInfo: SERVIDOR,
      instructions: INSTRUCCIONES,
    });
  }
  if (method === "ping" && !actual) return exito({});
  if (method === "tools/list") return exito({ tools: PUBLICAS, ...cache });
  if (method === "resources/list") return exito({ resources: [RECURSO], ...cache });
  if (method === "resources/templates/list") return exito({ resourceTemplates: [], ...cache });
  if (method === "resources/read") {
    if (params?.uri === TARJETA) return exito({ contents: [leerRecurso()], ...cache });
    return responder({ id, error: { code: actual ? -32602 : -32002, message: "Resource not found" } });
  }
  if (method === "tools/call") {
    const herramienta = HERRAMIENTAS.find((h) => h.name === params?.name);
    if (herramienta) return exito(await llamar(herramienta, params.arguments ?? {}, db, ownerId, ctx));
    return responder({ id, error: { code: -32602, message: "Unknown tool" } });
  }
  return responder({ id, error: { code: -32601, message: "Method not found" } }, actual ? 404 : 200);
}
