// The card a chat shows with what a version brings (MCP Apps). It gets everything from the tool's result, loads
// nothing from the internet, and only offers a button when the chat says it can do what the button needs.
import { PERSONAL, estiloPropio } from "./personalizar.js";
import { COLORES_DE_PAGINA } from "./paginas/estilo.js";
import { TEXTOS } from "./textos.js";
import { VERSION } from "./version.js";

// Chats keep a card by its address, so each version has its own.
export const TARJETA = `ui://depto-facturas/novedades-${VERSION}.html`;
export const TIPO_TARJETA = "text/html;profile=mcp-app";

const ESTILO = `*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;padding:1rem;background:var(--hoja);color:var(--tinta);font:1rem/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
h1,p,ul,figure{margin:0;padding:0}h1{font-size:1.25rem;line-height:1.25}
.alto{display:flex;flex-wrap:wrap;gap:.25rem .75rem;align-items:baseline;justify-content:space-between;font-size:.875rem;color:var(--suave)}
.alto strong{color:var(--marca)}ul{padding-left:1.2rem}#todo>*+*{margin-top:.75rem}
.fotos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.75rem}
.fotos img{display:block;width:100%;height:auto;border:1px solid var(--linea);border-radius:.6rem;background:var(--tenue)}
figcaption{margin-top:.3rem;font-size:.875rem}.suave{color:var(--suave);font-size:.875rem}
.fila{display:flex;flex-wrap:wrap;gap:.5rem}
button{min-height:2.75rem;padding:.5rem 1rem;font:inherit;font-weight:600;color:var(--tinta);background:transparent;border:1px solid var(--suave);border-radius:.7rem;cursor:pointer}
button.fuerte{color:var(--sobre);background:var(--boton);border-color:var(--boton)}button:disabled{opacity:.5;cursor:default}:focus-visible{outline:3px solid var(--tinta);outline-offset:2px}`;

// Runs inside the chat. It is text, not a function, because some publishing tools rewrite functions and the chat
// would receive code it can't run.
const PROGRAMA = String.raw`function enElChat(textos) {
  const pagina = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const espera = new Map();
  let turno = 0;
  let puede = {};
  let datos;

  const enviar = (mensaje) => parent.postMessage({ jsonrpc: "2.0", ...mensaje }, "*");
  const pedir = (method, params) =>
    new Promise((resolver, rechazar) => {
      turno += 1;
      espera.set(turno, { resolver, rechazar });
      enviar({ id: turno, method, params });
    });
  const medir = () => enviar({ method: "ui/notifications/size-changed", params: { width: pagina.clientWidth, height: Math.ceil(document.body.getBoundingClientRect().height) } });
  const vestir = (contexto) => {
    if (contexto?.theme) pagina.dataset.tema = contexto.theme === "dark" ? "oscuro" : "claro";
  };
  const crear = (etiqueta, texto, donde) => {
    const x = document.createElement(etiqueta);
    x.textContent = texto;
    donde.append(x);
    return x;
  };

  function mostrar({ structuredContent, _meta, isError } = {}) {
    if (datos || !structuredContent?.version || isError) return;
    datos = structuredContent;
    const t = textos[datos.idioma === "en" ? "en" : "es"];
    pagina.lang = datos.idioma;
    $("espera").hidden = true;
    $("estado").textContent = datos.al_dia ? t.yaLaTienes : t.hayNueva;
    $("version").textContent = datos.version;
    $("titulo").textContent = datos.titulo;
    for (const cambio of datos.cambios.slice(0, 5)) crear("li", cambio, $("cambios"));
    for (const cual of ["antes", "despues"]) {
      const src = _meta?.fotos?.[cual];
      if (!/^data:image\/webp;base64,/.test(src ?? "")) continue;
      const figura = crear("figure", "", $("fotos"));
      const foto = crear("img", "", figura);
      foto.alt = datos[cual];
      foto.addEventListener("load", medir);
      foto.src = src;
      const pie = crear("figcaption", "", figura);
      crear("strong", t.foto[cual], pie);
      pie.append(" " + datos[cual]);
    }
    $("fotos").hidden = !$("fotos").children.length;
    if (datos.tambien_trae.length) $("datos").textContent = t.tambien + ": " + datos.tambien_trae.join(". ") + ". ";
    $("datos").append(datos.tus_datos);
    $("todo").hidden = false;
    botones();
    medir();
  }

  // The chat may say what it can do before or after sending the data.
  function botones() {
    if (!datos) return;
    const t = textos[datos.idioma === "en" ? "en" : "es"];
    $("botones").replaceChildren();
    const boton = (texto, hacer, fuerte) => {
      const b = crear("button", texto, $("botones"));
      b.type = "button";
      if (fuerte) b.className = "fuerte";
      b.addEventListener("click", hacer);
    };
    const decir = (texto) => {
      $("dicho").textContent = texto;
      medir();
    };
    const decidir = (que) => async () => {
      const todos = [...$("botones").children];
      todos.forEach((b) => (b.disabled = true));
      try {
        const r = await pedir("tools/call", { name: "decidir_version", arguments: { que, version: datos.version } });
        if (r?.isError) throw new Error("decidir_version");
        $("botones").hidden = true;
        decir(t.quedo[que]);
      } catch {
        todos.forEach((b) => (b.disabled = false));
        decir(t.noQuedo);
      }
    };
    if (!datos.al_dia) {
      if (puede.message) boton(t.quiero, () => pedir("ui/message", { role: "user", content: [{ type: "text", text: t.pedir.replace("{v}", datos.version) }] }).catch(() => decir(t.noQuedo)), true);
      if (puede.serverTools) {
        boton(t.luego, decidir("despues"));
        boton(t.saltar, decidir("saltar"));
      }
    }
    if (puede.openLinks && datos.pagina) boton(t.verTodo, () => pedir("ui/open-link", { url: datos.pagina }).catch(() => decir(datos.pagina)));
    medir();
  }

  addEventListener("message", ({ source, data }) => {
    if (source !== parent || data?.jsonrpc !== "2.0") return;
    if (data.method === "ui/notifications/tool-result") mostrar(data.params);
    else if (data.method === "ui/notifications/host-context-changed") vestir(data.params);
    else if (data.method === "ui/resource-teardown") enviar({ id: data.id, result: {} });
    else if (!data.method && espera.has(data.id)) {
      const { resolver, rechazar } = espera.get(data.id);
      espera.delete(data.id);
      if (data.error) rechazar(new Error(data.error.message));
      else resolver(data.result);
    }
  });
  pedir("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "depto-facturas", version: textos.version }, appCapabilities: {} })
    .then((r) => {
      puede = { ...(window.openai && { message: {}, serverTools: {}, openLinks: {} }), ...r?.hostCapabilities };
      vestir(r?.hostContext);
      enviar({ method: "ui/notifications/initialized", params: {} });
      botones();
    })
    .catch(() => {});

  // ChatGPT also leaves the same data here.
  const deChatgpt = () => {
    const o = window.openai;
    if (!o?.toolOutput) return;
    const meta = o.toolResponseMetadata;
    vestir({ theme: o.theme });
    mostrar({ structuredContent: o.toolOutput, _meta: meta?.mcp_tool_result?._meta ?? meta });
  };
  addEventListener("openai:set_globals", deChatgpt);
  setTimeout(deChatgpt, 1500);
  setTimeout(() => {
    if (!datos) $("espera").textContent = textos.es.sinTarjeta + " " + textos.en.sinTarjeta;
  }, 8000);
}`;

export function tarjeta() {
  const textos = Object.fromEntries(
    ["es", "en"].map((idioma) => {
      const { hayNueva, yaLaTienes, foto, tambien, quiero, luego, saltar, verTodo, quedo, noQuedo, sinTarjeta, pedir } = TEXTOS[idioma].version;
      return [idioma, { hayNueva, yaLaTienes, foto, tambien, quiero, luego, saltar, verTodo, quedo, noQuedo, sinTarjeta, pedir: pedir("{v}") }];
    }),
  );
  const seguro = JSON.stringify({ ...textos, version: VERSION }).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Novedades</title><style>${COLORES_DE_PAGINA}${estiloPropio({ ...PERSONAL, css: "" })}${ESTILO}</style></head>
<body><p id="espera" class="suave">…</p><main id="todo" hidden><p class="alto"><strong id="estado"></strong><span id="version"></span></p><h1 id="titulo"></h1><div id="fotos" class="fotos"></div><ul id="cambios"></ul><p id="datos" class="suave"></p><div id="botones" class="fila"></div><p id="dicho" role="status"></p></main>
<script>(${PROGRAMA})(${seguro})</script></body></html>`;
}
