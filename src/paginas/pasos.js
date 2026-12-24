// The numbered steps of the guides: what to do, in one sentence, and one button.
import { h } from "./html.js";

export const paso = (n, [titulo, texto], cuerpo) =>
  h`<li class="tarjeta paso-clave" id="paso${n}"><b class="numero" aria-hidden="true">${n}</b><div class="pila"><h2>${titulo}</h2><p>${texto}</p>${cuerpo}</div></li>`;

export const copiable = (texto, t) => h`<div class="frase copiable"><code>${texto}</code><button class="claro" type="button" data-copiar="${texto}" data-listo="${t.copiado}">${t.copiar}</button></div>`;

// A request for ChatGPT that nobody needs to read, though anyone can.
export const copiarPedido = (texto, t) =>
  h`<p><button type="button" data-copiar="${texto}" data-listo="${t.copiado}">${t.copiarPedido}</button></p><details><summary>${t.verPedido}</summary><p class="frase"><code>${texto}</code></p></details>`;

export const abrirChat = (t) => h`<p><a class="boton" href="https://chatgpt.com" target="_blank" rel="noopener noreferrer">${t.abrirChat}</a></p>`;
