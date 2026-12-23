// The guide to connect the owner's OpenAI key: four steps, a real test, and what to do once it works.
import { AVISOS, TEXTOS } from "../textos.js";
import { forma, h } from "./html.js";

const PAGINAS = {
  saldo: "https://platform.openai.com/settings/organization/billing/overview", claves: "https://platform.openai.com/api-keys",
  sitios: "https://chatgpt.com/sites", uso: "https://platform.openai.com/usage",
};
const afuera = (cual, texto) => h`<a class="boton claro" href="${PAGINAS[cual]}" target="_blank" rel="noopener">${texto}</a>`;
const copiable = (texto, t) => h`<div class="frase copiable"><code>${texto}</code><button class="claro" type="button" data-copiar="${texto}" data-listo="${t.copiado}">${t.copiar}</button></div>`;
const probar = (texto, c) => forma("/clave/probar", {}, h`<button data-espera="${c.probando}">${texto}</button>`);

// One line about the key, for Mi negocio.
export const resumenClave = (k, idioma) => {
  const c = TEXTOS[idioma].clave;
  return h`<p>${c.estados[k.estado][0]}</p><a class="boton claro" href="/clave">${k.estado === "falta" ? TEXTOS[idioma].conectar : c.ver}</a>`;
};

const paso = (n, [titulo, texto], cuerpo) => h`<li class="tarjeta paso-clave" id="paso${n}"><b class="numero" aria-hidden="true">${n}</b><div class="pila"><h3>${titulo}</h3><p>${texto}</p>${cuerpo}</div></li>`;

function pasos({ t, c, direccion, estado }) {
  return h`<ol class="guia-clave">
${paso(1, c.pasos[0], h`<p class="suave chica">${c.gratis}</p><p>${afuera("saldo", c.abrirSaldo)}</p>`)}
${paso(2, c.pasos[1], h`<ol class="pasos-lista">${c.crear.map((x) => h`<li>${x}</li>`)}</ol><p>${afuera("claves", c.abrirClaves)}</p>`)}
${paso(3, c.pasos[2], h`<ol class="pasos-lista">${direccion && h`<li>${c.tuSitio} <strong>${direccion.replace("https://", "")}</strong></li>`}${c.guardar.map((x) => h`<li>${x}</li>`)}</ol><dl class="fila-clave"><div><dt>${c.fila.nombre}</dt><dd><code>OPENAI_API_KEY</code></dd></div><div><dt>${c.fila.valor}</dt><dd><code>${c.fila.tuClave}</code></dd></div><div><dt>${c.fila.secreto}</dt><dd><span class="interruptor" aria-hidden="true"></span>${c.fila.encendido}</dd></div></dl><p><strong>${c.ojo}</strong></p><p>${c.nombreExacto}</p>${copiable("OPENAI_API_KEY", t)}<p class="alerta">${c.nunca}</p><p>${afuera("sitios", c.abrirSitios)}</p>`)}
${paso(4, c.pasos[3], h`${copiable(c.publicar(direccion), t)}<div class="fila">${probar(estado === "falta" ? c.yaPublique : c.probar, c)}</div>`)}</ol>`;
}

function siguientes({ negocio, t, c }) {
  const puede = negocio.permiso !== "lectura";
  return h`<ol class="guia-clave">
${paso(1, c.despues[0], puede ? h`<p class="bien">${c.yaPermitido(t.permisos[negocio.permiso][0])}</p>` : h`<div class="fila">${forma("/permiso", { permiso: "borradores", ruta: "/clave" }, h`<button>${c.permitir}</button>`)}<a class="boton claro" href="/negocio">${c.otroNivel}</a></div>`)}
${paso(2, c.despues[1], h`<div class="pila-botones">${c.pruebas.map((texto) => forma("/preguntar", { texto, ruta: "/" }, h`<button class="claro larga" data-espera="${c.pensando}">${texto}</button>`))}</div>`)}
${paso(3, c.despues[2], h`<p><a class="boton claro" href="/">${c.irOficina}</a></p>`)}
${paso(4, c.despues[3], h`<p>${afuera("uso", c.abrirUso)}</p>`)}</ol>`;
}

export function paginaClave({ idioma, negocio, k, direccion }) {
  const t = TEXTOS[idioma];
  const c = t.clave;
  const [titulo, texto] = c.estados[k.estado];
  const { ultima } = k;
  const funciona = k.estado === "funciona";
  return h`<div class="cabeza banda"><div><h1>${titulo}</h1><p class="suave">${texto}</p></div></div>
<div class="corta-clave">
${k.otroNombre && h`<p class="aviso mal">${c.otroNombre(k.otroNombre)}</p>`}
${k.estado === "probar" && h`<section class="pila"><h2>${c.faltaProbar}</h2><p>${c.queHaceProbar}</p>${probar(c.probar, c)}</section>`}
${k.estado === "falla" && h`<section class="pila"><h2>${c.quePaso}</h2><p class="alerta">${AVISOS[idioma][ultima.problema] ?? AVISOS[idioma].error}</p><p>${k.rara ? c.rara : c.arreglos[ultima.problema] ?? c.arreglos.ia_ocupada}</p><div class="fila">${ultima.problema === "ia_saldo" ? afuera("saldo", c.abrirSaldo) : ultima.problema === "ia_clave" ? h`<a class="boton claro" href="#paso2">${c.verPaso2}</a>` : ""}${probar(c.otraVez, c)}</div></section>`}
${funciona && h`<section class="pila"><h2>${c.contesto}</h2><div class="tarea"><p class="pide">${ultima.texto}</p><div class="dice de-${ultima.area}"><p class="respuesta">${ultima.respuesta}</p></div></div></section><section><h2>${c.ahora}</h2>${siguientes({ negocio, t, c })}</section>`}
<section>${funciona ? h`<details><summary>${c.cambiar}</summary><div>${pasos({ t, c, direccion, estado: k.estado })}</div></details>` : h`<h2>${c.como}</h2><p class="suave">${c.cuanto}</p>${pasos({ t, c, direccion, estado: k.estado })}`}</section>
<section class="pila"><h2>${c.sinClave}</h2><p class="suave">${c.sinClaveTexto}</p></section>
<p class="suave chica privado">${t.iaPrivado}</p></div>`;
}
