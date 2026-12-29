// Combines a new version with the owner's copy, without losing what the owner changed.
//
//   node <new>/scripts/actualizar.mjs --mio <owner's project>
//
// The new version is the folder this file is in. The original they installed comes from anteriores.json, next to it.
// --nueva <folder> and --antes <folder> replace either one.
//
// It only reports. With --aplicar it writes the result in the owner's project, and refuses while a file that
// both sides changed has no decision: --conservar=<file> keeps the owner's, --cambiar=<file> takes the new one,
// and --listo=<file> says the owner's file already combines both.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const IGNORAR = /^anteriores\.json$|^(\.git|node_modules|dist|outputs|\.wrangler|\.sites-runtime)\/|(^|\/)(\.env[^/]*|\.dev\.vars[^/]*|\.DS_Store)$/;
const PERSONAL = /(^|\/)personal\//;
const DIARIO = "drizzle/meta/_journal.json";
const SITIO = ".openai/hosting.json";
// Written for ChatGPT, not for the owner, so the new ones always replace them.
const GUIAS = /^(README|INSTALAR|ACTUALIZAR)\.md$/;

function archivos(raiz) {
  const lista = readdirSync(raiz, { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => join(x.parentPath, x.name).slice(resolve(raiz).length + 1).replaceAll("\\", "/"));
  return new Set(lista.filter((ruta) => !IGNORAR.test(ruta)));
}

// Windows can change line endings by itself. That is not a change by the owner.
const leer = (raiz, ruta) => {
  if (!existsSync(join(raiz, ruta))) return null;
  const bytes = readFileSync(join(raiz, ruta));
  return bytes.includes(0) ? bytes.toString("latin1") : bytes.toString("utf8").replaceAll("\r\n", "\n");
};

// Returns the combined text, or null when both sides changed the same lines.
function combinar(mio, antes, nueva) {
  if (antes === null || [mio, antes, nueva].some((x) => x.includes("\0"))) return null;
  const carpeta = mkdtempSync(join(tmpdir(), "combinar-"));
  try {
    const rutas = Object.entries({ mio, antes, nueva }).map(([nombre, texto]) => {
      writeFileSync(join(carpeta, nombre), texto);
      return join(carpeta, nombre);
    });
    return execFileSync("git", ["merge-file", "-p", "-q", ...rutas], { encoding: "utf8", maxBuffer: 50_000_000, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

// The database list keeps every table the owner has, in the same order, and gets the new ones at the end.
function combinarDiario(mio, nueva) {
  const [a, b] = [JSON.parse(mio), JSON.parse(nueva)];
  for (const entrada of b.entries) {
    if (a.entries.some((x) => x.tag === entrada.tag)) continue;
    const ultima = a.entries.at(-1);
    a.entries.push({ ...entrada, idx: a.entries.length, when: Math.max(entrada.when, (ultima?.when ?? 0) + 1) });
  }
  return `${JSON.stringify(a, null, 2)}\n`;
}

// The link to the owner's site and its settings always win.
function combinarSitio(mio, nueva) {
  const [a, b] = [JSON.parse(mio), JSON.parse(nueva)];
  return `${JSON.stringify({ ...b, ...a, capabilities: [...new Set([...(a.capabilities ?? []), ...(b.capabilities ?? [])])] }, null, 2)}\n`;
}

export function planear({ mio, antes, nueva, decisiones = {} }) {
  const rutas = [...new Set([mio, antes, nueva].flatMap((raiz) => [...archivos(raiz)]))].sort();
  const plan = { nuevos: [], cambian: [], combinados: [], tuyos: [], quitados: [], choques: [], escribir: new Map() };
  const poner = (grupo, ruta, texto) => {
    plan[grupo].push(ruta);
    plan.escribir.set(ruta, texto);
  };
  for (const ruta of rutas) {
    const [m, a, n] = [mio, antes, nueva].map((raiz) => leer(raiz, ruta));
    if (/^drizzle\/[^/]+\.sql$/.test(ruta) && a !== null && a !== n) throw new Error(`La versión nueva cambia una tabla ya publicada: ${ruta}. No la instales.`);
    if (m === n) continue;
    if (GUIAS.test(ruta) && n !== null) {
      poner("cambian", ruta, n);
      continue;
    }
    if (PERSONAL.test(ruta)) {
      if (m === null && a === null) poner("nuevos", ruta, n);
      else plan.tuyos.push(ruta);
    } else if (n === a) plan.tuyos.push(ruta);
    else if (m === a) poner(n === null ? "quitados" : m === null ? "nuevos" : "cambian", ruta, n);
    else if (m !== null && n !== null && ruta === DIARIO) poner("combinados", ruta, combinarDiario(m, n));
    else if (m !== null && n !== null && ruta === SITIO) poner("combinados", ruta, combinarSitio(m, n));
    else {
      const junto = m !== null && n !== null ? combinar(m, a, n) : null;
      if (decisiones[ruta] === "cambiar") poner(n === null ? "quitados" : "cambian", ruta, n);
      else if (decisiones[ruta]) plan.tuyos.push(ruta);
      else if (junto !== null) poner("combinados", ruta, junto);
      else plan.choques.push(ruta);
    }
  }
  return plan;
}

export function aplicar(plan, mio) {
  if (plan.choques.length) throw new Error(`Falta decidir: ${plan.choques.join(", ")}`);
  for (const [ruta, texto] of plan.escribir) {
    const destino = join(mio, ruta);
    if (texto === null) rmSync(destino, { force: true });
    else {
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, texto, texto.includes("\0") ? "latin1" : "utf8");
    }
  }
}

// The version the owner's project started from. The first ones only said it in package.json.
export function versionDe(mio) {
  const ruta = join(mio, "src/version.js");
  const version = existsSync(ruta) ? /VERSION = "([\d.]+)"/.exec(readFileSync(ruta, "utf8"))?.[1] : JSON.parse(readFileSync(join(mio, "package.json"), "utf8")).version;
  if (!version) throw new Error("No se encontró la versión del proyecto en src/version.js.");
  return version;
}

// Writes an earlier version in its own temporary folder. The file keeps each text once, however many versions share it.
export function sacarAnterior(nueva, version) {
  const ruta = join(nueva, "anteriores.json");
  if (!existsSync(ruta)) throw new Error("Falta anteriores.json junto a la versión nueva. Usa el ZIP completo de Mis departamentos.");
  const { versiones, textos } = JSON.parse(readFileSync(ruta, "utf8"));
  if (!Object.hasOwn(versiones, version)) throw new Error(`Este ZIP no trae la versión ${version}. Descarga el más nuevo en Mis departamentos.`);
  const carpeta = mkdtempSync(join(tmpdir(), "anterior-"));
  for (const [archivo, cual] of Object.entries(versiones[version])) {
    const destino = resolve(carpeta, archivo);
    if (!destino.startsWith(resolve(carpeta))) throw new Error("anteriores.json no es válido.");
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, textos[cual]);
  }
  return carpeta;
}

function principal(args) {
  const opciones = { decisiones: {} };
  for (let i = 0; i < args.length; i += 1) {
    const [, nombre, , valor] = /^--([a-z]+)(=(.*))?$/.exec(args[i]) ?? [];
    if (["conservar", "cambiar", "listo"].includes(nombre)) opciones.decisiones[valor ?? args[(i += 1)]] = nombre;
    else if (["mio", "antes", "nueva"].includes(nombre)) opciones[nombre] = resolve(valor ?? args[(i += 1)] ?? "");
    else if (nombre === "aplicar") opciones.aplicar = true;
    else throw new Error(`Opción desconocida: ${args[i]}`);
  }
  opciones.nueva ??= resolve(dirname(fileURLToPath(import.meta.url)), "..");
  let temporal;
  if (!opciones.antes && opciones.mio && existsSync(join(opciones.mio, "package.json"))) {
    const version = versionDe(opciones.mio);
    if (version === versionDe(opciones.nueva)) return console.log(`El proyecto ya tiene la versión ${version}. No hay nada que cambiar.`);
    opciones.antes = temporal = sacarAnterior(opciones.nueva, version);
  }
  try {
    informar(opciones);
  } finally {
    if (temporal) rmSync(temporal, { recursive: true, force: true });
  }
}

function informar(opciones) {
  for (const nombre of ["mio", "antes", "nueva"]) {
    if (!opciones[nombre] || !existsSync(join(opciones[nombre], "package.json"))) throw new Error(`Falta la carpeta --${nombre}, con su package.json.`);
  }
  const plan = planear(opciones);
  const titulos = {
    nuevos: "Archivos nuevos", cambian: "Se actualizan (la persona no los cambió)", combinados: "Se combinan (los dos cambios caben)",
    tuyos: "Se quedan como los tiene la persona", quitados: "Se quitan", choques: "FALTA DECIDIR: los dos cambiaron la misma parte",
  };
  for (const [grupo, titulo] of Object.entries(titulos)) {
    if (plan[grupo].length) console.log(`${titulo}:\n${plan[grupo].map((ruta) => `  ${ruta}`).join("\n")}`);
  }
  if (!opciones.aplicar) return console.log("\nTodavía no se cambió nada.");
  aplicar(plan, opciones.mio);
  console.log("\nListo: los archivos quedaron actualizados. Falta probar y publicar.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    principal(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
