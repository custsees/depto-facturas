// The door for ChatGPT: the same tools the office uses, in the form its plugins expect.
import { HERRAMIENTAS, REGLAS, ejecutar } from "./herramientas.js";
import { instruccionesPropias } from "./personalizar.js";
import { VERSION } from "./version.js";

// ChatGPT can speak either form of the protocol: 2026-07-28 sends its version with every
// request, and the earlier ones start with "initialize".
const ACTUAL = "2026-07-28";
const VERSIONES = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SERVIDOR = { name: "depto-facturas", title: "Oficina de finanzas", version: VERSION };
const INSTRUCCIONES = `Eres Nora, la asistente de la oficina de finanzas de un negocio pequeño: facturas, cobros, pagos, cuentas por pagar y flujo de efectivo.
${REGLAS}
- Si la persona pregunta qué está pasando, cómo va la oficina o qué tiene para hoy, usa ver_oficina. Contesta área por área, con el nombre de quien la lleva, y empieza por lo que hay para hoy.
- Si la persona pide revisar sus tareas, usa ver_tareas_en_espera, haz cada una y guarda la respuesta con contestar_tarea.${instruccionesPropias()}`;

const PUBLICAS = HERRAMIENTAS.map(({ permiso, area, soloChat, ...publica }) => publica);

async function llamar(herramienta, args, db, ownerId) {
  const { texto, error } = await ejecutar(herramienta, args, db, ownerId);
  return { content: [{ type: "text", text: texto }], isError: error };
}

// The headers repeat what the body says. A request that contradicts itself is refused.
function contradiccion(headers, version, method, nombre) {
  const difiere = (cabecera, valor) => headers.has(cabecera) && headers.get(cabecera) !== valor;
  return (
    difiere("mcp-protocol-version", version) ||
    difiere("mcp-method", method) ||
    (method === "tools/call" && difiere("mcp-name", nombre))
  );
}

export async function responderMcp(request, db, ownerId) {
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
    if (contradiccion(request.headers, version, method, params.name)) {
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
        ? { resultType: "complete", ...result, _meta: { "io.modelcontextprotocol/serverInfo": SERVIDOR } }
        : result,
    });
  const cache = actual ? { ttlMs: 0, cacheScope: "private" } : {};

  if (method === "server/discover") {
    return exito({ supportedVersions: [ACTUAL], capabilities: { tools: {} }, instructions: INSTRUCCIONES, ...cache });
  }
  if (method === "initialize" && !actual) {
    const pedida = params?.protocolVersion;
    return exito({
      protocolVersion: VERSIONES.includes(pedida) ? pedida : VERSIONES[0],
      capabilities: { tools: {} },
      serverInfo: SERVIDOR,
      instructions: INSTRUCCIONES,
    });
  }
  if (method === "ping" && !actual) return exito({});
  if (method === "tools/list") return exito({ tools: PUBLICAS, ...cache });
  if (method === "tools/call") {
    const herramienta = HERRAMIENTAS.find((h) => h.name === params?.name);
    if (herramienta) return exito(await llamar(herramienta, params.arguments ?? {}, db, ownerId));
    return responder({ id, error: { code: -32602, message: "Unknown tool" } });
  }
  return responder({ id, error: { code: -32601, message: "Method not found" } }, actual ? 404 : 200);
}
