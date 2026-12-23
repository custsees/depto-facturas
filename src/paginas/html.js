// h`...` escapes every value on its own, so text written by a customer or an agent can never become page code.
const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
class Html {
  constructor(texto) {
    this.texto = texto;
  }
  toString() {
    return this.texto;
  }
}
const poner = (valor) => {
  if (valor instanceof Html) return valor.texto;
  if (Array.isArray(valor)) return valor.map(poner).join("");
  if (valor === null || valor === undefined || valor === false) return "";
  return String(valor).replace(/[&<>"']/g, (c) => ENTIDADES[c]);
};
export const h = (partes, ...valores) => new Html(partes.reduce((todo, parte, i) => todo + poner(valores[i - 1]) + parte));

export const oculto = (nombre, valor) => h`<input type="hidden" name="${nombre}" value="${valor}">`;
export const forma = (accion, campos, cuerpo) =>
  h`<form method="post" action="${accion}">${Object.entries(campos).map(([nombre, valor]) => oculto(nombre, valor))}${cuerpo}</form>`;
