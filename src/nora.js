// How the office does what the person asks. One-tap questions are answered here with the site's own numbers.
// Anything else goes to OpenAI if the owner connected a key, or waits for the ChatGPT assistant if not.
import { claveDe } from "./clave.js";
import { Aviso } from "./datos/comun.js";
import { listarEstimados } from "./datos/estimados.js";
import { leerFactura, listarFacturas } from "./datos/facturas.js";
import { listarCuentas, proyectar, saldoDeHoy } from "./datos/flujo.js";
import { sumarMes } from "./datos/pagos.js";
import { guardarRecordatorio } from "./datos/recordatorios.js";
import { crearTarea, leerTarea, leerTareas, terminarTarea } from "./datos/tareas.js";
import { dinero, hoyEn, sumarDias } from "./dinero.js";
import { HERRAMIENTAS, REGLAS, ejecutar } from "./herramientas.js";
import { AREAS, mirarOficina } from "./oficina.js";
import { instruccionesPropias } from "./personalizar.js";
import { TEXTOS, recordatorio } from "./textos.js";

// The one-tap questions, and the desk that answers each one.
export const RAPIDAS = {
  hoy: "nora", recordar: "cobros", quien_debe: "cobros", alcanza: "flujo", entro: "pagos", por_pagar: "cuentas", mes: "facturas", mas_bajo: "flujo", borradores: "facturas", estimados: "facturas",
};
export const EN_INICIO = ["hoy", "quien_debe", "alcanza"];

const RESPUESTAS = "https://api.openai.com/v1/responses";
const MODELO = "gpt-6.1-terra";
const VUELTAS = 8;
const PLAZO = 90_000;

const abierta = (f) => f.estado === "aprobada" && f.saldo > 0;

// Each one returns the answer and, if it saved something, which invoices it touched.
async function rapida(cual, db, ownerId, negocio) {
  const { idioma } = negocio;
  const t = TEXTOS[idioma].rapidas[cual];
  const hoy = hoyEn(negocio.zona);
  const facturas = await listarFacturas(db, ownerId, hoy);
  const vencidas = facturas.filter((f) => abierta(f) && f.vence < hoy);
  const flujo = async () => proyectar({ hoy, saldo: await saldoDeHoy(db, ownerId, negocio), facturas, cuentas: await listarCuentas(db, ownerId) });
  switch (cual) {
    case "hoy":
      return { respuesta: t.dice(await mirarOficina(db, ownerId, negocio, hoy)) };
    case "recordar": {
      const { results } = await db.prepare("SELECT factura_id FROM recordatorios WHERE owner_id = ? AND estado IN ('pendiente', 'aprobado')").bind(ownerId).all();
      const yaTienen = new Set(results.map((r) => r.factura_id));
      const faltan = vencidas.filter((f) => !yaTienen.has(f.factura_id));
      for (const f of faltan) await guardarRecordatorio(db, ownerId, f.factura_id, recordatorio(await leerFactura(db, ownerId, f.factura_id, hoy), negocio, hoy), "asistente");
      return { respuesta: t.dice(faltan, vencidas.length), guardados: faltan.map((f) => ({ que: "guardar_recordatorio", factura_id: f.factura_id })) };
    }
    case "quien_debe":
      return { respuesta: t.dice(facturas.filter(abierta), hoy) };
    case "alcanza":
    case "mas_bajo":
      return { respuesta: t.dice(await flujo()) };
    case "por_pagar": {
      const p = await flujo();
      return { respuesta: t.dice(p.eventos.filter((e) => e.tipo === "sale" && e.fecha <= sumarDias(hoy, 6)), p.sale) };
    }
    case "borradores":
      return { respuesta: t.dice([...facturas, ...(await listarEstimados(db, ownerId, hoy))].filter((f) => f.estado === "borrador")) };
    case "estimados": {
      const estimados = await listarEstimados(db, ownerId, hoy);
      return { respuesta: t.dice(estimados.filter((e) => e.estado === "aprobado"), estimados.filter((e) => e.situacion === "aceptado")) };
    }
    default:
      return { respuesta: t.dice(await sumarMes(db, ownerId, hoy.slice(0, 7)), hoy) };
  }
}

const instrucciones = (negocio, area) => `Trabajas en la oficina de finanzas de un negocio pequeño. La persona te escribe desde la página de su oficina.
Hoy es ${hoyEn(negocio.zona)}. El idioma de la persona es ${negocio.idioma === "en" ? "inglés" : "español"}.
${area === "nora" ? "Eres Nora y coordinas toda la oficina." : `La persona abrió el área ${TEXTOS.es.areas[area].nombre}. Empieza por ahí, pero puedes usar todas las herramientas.`}
${REGLAS}
- Haz el trabajo ahora con las herramientas. Si el sitio rechaza guardar por el permiso, dilo en una frase y no lo intentes otra vez.
- Contesta en menos de 120 palabras, en texto simple: sin Markdown, tablas ni títulos. Para una lista usa una línea por punto, con guion.
- Los montos van como $1,250.00 y las fechas con palabras, por ejemplo 5 de enero.
- Termina cuando la respuesta esté completa. No ofrezcas ayuda extra.${instruccionesPropias()}`;

const PARA_OPENAI = HERRAMIENTAS.filter((h) => !h.soloChat).map((h) => ({
  type: "function", name: h.name, description: h.description, parameters: h.inputSchema, strict: false,
}));

const POR_ESTADO = { 400: "ia_modelo", 401: "ia_clave", 403: "ia_clave", 404: "ia_modelo" };
const SIN_DINERO = /quota|spend_limit|usage_limit|billing|credit/;

async function llamarOpenAI(env, cuerpo, limite) {
  let r;
  try {
    r = await fetch(RESPUESTAS, {
      method: "POST",
      headers: { authorization: `Bearer ${claveDe(env)}`, "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(Math.max(1000, limite - Date.now())),
    });
    const datos = await r.json();
    if (r.ok) return datos;
    console.error("OpenAI", r.status, datos?.error?.code);
    if (r.status === 429 && SIN_DINERO.test(`${datos?.error?.code} ${datos?.error?.type}`)) throw new Aviso("ia_saldo");
  } catch (error) {
    if (error instanceof Aviso) throw error;
    console.error("OpenAI", error?.name);
  }
  throw new Aviso(POR_ESTADO[r?.status] ?? "ia_ocupada");
}

// OpenAI picks a tool, the site runs it with its own limits, and the result goes back until there is an answer.
async function pensar(env, db, ownerId, negocio, area, texto) {
  const recientes = (await leerTareas(db, ownerId, 7)).filter((x) => x.estado === "lista" && Date.now() - Date.parse(x.creado) < 86_400_000);
  const input = recientes.reverse().flatMap((x) => [{ role: "user", content: x.texto }, { role: "assistant", content: x.respuesta }]);
  input.push({ role: "user", content: texto });
  const limite = Date.now() + PLAZO;
  const guardados = new Map();
  let falta = "";
  let leida = "";
  let escrita = "";
  for (let vuelta = 0; vuelta < VUELTAS; vuelta += 1) {
    const r = await llamarOpenAI(
      env,
      {
        model: env.OPENAI_MODEL || MODELO, instructions: instrucciones(negocio, area), input, tools: PARA_OPENAI,
        reasoning: { effort: "low" }, max_output_tokens: 4000, store: false,
        // The last turn has to be an answer.
        ...(vuelta === VUELTAS - 1 && { tool_choice: "none" }),
      },
      limite,
    );
    const pedidos = r.output.filter((o) => o.type === "function_call");
    if (!pedidos.length) {
      const respuesta = r.output
        .filter((o) => o.type === "message")
        .flatMap((o) => o.content.map((c) => c.text ?? c.refusal ?? ""))
        .join("\n")
        .replaceAll("**", "")
        .trim();
      if (!respuesta) break;
      return { respuesta, falta, guardados: [...guardados.values()], area: escrita || (area === "nora" ? leida : area) || "nora" };
    }
    input.push(...r.output);
    for (const pedido of pedidos) {
      const herramienta = HERRAMIENTAS.find((h) => h.name === pedido.name && !h.soloChat);
      let args;
      try {
        args = JSON.parse(pedido.arguments || "{}");
      } catch {
        args = null;
      }
      const hecho = herramienta ? await ejecutar(herramienta, args, db, ownerId) : { texto: "Esa herramienta no existe.", falta: "" };
      falta ||= hecho.falta;
      if (hecho.guardado) {
        guardados.set(JSON.stringify(hecho.guardado), hecho.guardado);
        escrita = herramienta.area;
      } else leida = herramienta?.area ?? leida;
      input.push({ type: "function_call_output", call_id: pedido.call_id, output: hecho.texto });
    }
  }
  throw new Aviso("ia_ocupada");
}

const igual = (texto) => texto.normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();

// Returns the id of the task, already finished unless it waits for ChatGPT.
export async function preguntar(env, db, ownerId, negocio, { texto = "", cual = "", area = "nora", clave = null }) {
  const t = TEXTOS[negocio.idioma];
  const elegida = Object.hasOwn(RAPIDAS, cual) ? cual : Object.keys(RAPIDAS).find((r) => igual(t.rapidas[r].pide) === igual(texto));
  const via = elegida ? "sitio" : claveDe(env) ? "openai" : "chatgpt";
  const mesa = elegida ? RAPIDAS[elegida] : AREAS.includes(area) ? area : "nora";
  const { id, nueva } = await crearTarea(db, ownerId, {
    area: mesa, texto: elegida ? t.rapidas[elegida].pide : texto, estado: via === "chatgpt" ? "espera" : "trabajando", via, clave, ejemplo: negocio.es_ejemplo,
  });
  if (!nueva || via === "chatgpt") return id;
  let fin;
  try {
    fin = elegida ? await rapida(elegida, db, ownerId, negocio) : await pensar(env, db, ownerId, negocio, mesa, (await leerTarea(db, ownerId, id)).texto);
  } catch (error) {
    if (!(error instanceof Aviso)) console.error("Error en la tarea", error?.message);
    fin = { problema: error instanceof Aviso ? error.codigo : "error" };
  }
  await terminarTarea(db, ownerId, id, { area: mesa, ...fin });
  return id;
}
