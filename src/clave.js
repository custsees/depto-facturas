// The owner's OpenAI key: whether the site can see it, and whether it works. The key itself never leaves the
// server, and no page shows any part of it.
import { ultimaDeOpenAI } from "./datos/tareas.js";

const NOMBRE = "OPENAI_API_KEY";
const PARECE = /^sk-\S{16,}$/;

// People paste it with spaces, quotes or the name in front.
const limpiar = (valor) => String(valor ?? "").trim().replace(/^OPENAI_API_KEY\s*[=:]\s*/, "").replace(/^["'“”]+|["'“”]+$/g, "").trim();
export const claveDe = (env) => limpiar(env[NOMBRE]);

// A key saved under another name is the most common mistake after not publishing again. Returns that name.
function otroNombre(env) {
  const [nombre] = Object.entries(env).find(([n, valor]) => n !== NOMBRE && typeof valor === "string" && PARECE.test(limpiar(valor))) ?? [];
  // If the key was pasted as the name too, the page must not show it.
  return nombre && /^[\w-]{1,40}$/.test(nombre) && !/sk-/i.test(nombre) ? nombre : "";
}

// "falta", "probar", "funciona" or "falla". It works only if OpenAI's last answer says so.
export async function estadoDeClave(env, db, ownerId) {
  const clave = claveDe(env);
  if (!clave) return { estado: "falta", otroNombre: otroNombre(env) };
  const ultima = await ultimaDeOpenAI(db, ownerId);
  if (!ultima) return { estado: "probar" };
  if (ultima.estado === "lista") return { estado: "funciona", ultima };
  return { estado: "falla", ultima, rara: ultima.problema === "ia_clave" && !PARECE.test(clave) };
}
