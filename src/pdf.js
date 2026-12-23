// The sheet the customer receives, as a real PDF file. Some browsers and apps block printing, so this one never needs it.
// It uses the letters every PDF reader already has, which cover Spanish and English.
import { dinero } from "./dinero.js";

const [ANCHO, ALTO, MARGEN] = [612, 792, 54];
const DERECHA = ANCHO - MARGEN;
const GRIS = 0.35;

// Width of each letter from the space to "~", in thousandths of its size.
const NORMAL = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ").map(Number);
const NEGRITA = "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584".split(" ").map(Number);
const OTRAS = { "¡": 333, "¿": 611, "·": 278, "°": 400, "€": 556, "•": 350, "…": 1000, "–": 556, "—": 1000, "‘": 278, "’": 278, "“": 500, "”": 500, "™": 1000, "Æ": 1000, "æ": 889, "ß": 611, "Ø": 778, "ø": 611 };
const DE_WINDOWS = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99 };

// Drawings are left out, and signs that only look different become the plain one.
const limpiar = (texto) =>
  String(texto).normalize("NFC").replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200b-\u200f\u20e3\ufe0f]/gu, (c) => (c in DE_WINDOWS || c < "\u0100" ? c : "")).replace(/−/g, "-").replace(/\s+/g, " ").trim();
const codigo = (c) => DE_WINDOWS[c] ?? (/[ -~\u00a1-\u00ff]/.test(c) ? c.charCodeAt(0) : null);

// False when a text has letters this file can't draw, such as Chinese or Arabic. Then the page offers printing only.
export const cabeEnPdf = (...textos) => textos.every((x) => [...limpiar(x)].every((c) => codigo(c) !== null));

const anchoDe = (texto, tamano, negrita) => {
  const tabla = negrita ? NEGRITA : NORMAL;
  let suma = 0;
  for (const c of texto) suma += OTRAS[c] ?? tabla[c.normalize("NFD").charCodeAt(0) - 32] ?? 600;
  return (suma * tamano) / 1000;
};

function renglones(texto, ancho, tamano, negrita) {
  const cabe = (x) => anchoDe(x, tamano, negrita) <= ancho;
  const lista = [""];
  for (const palabra of limpiar(texto).split(" ")) {
    const junto = lista.at(-1) ? `${lista.at(-1)} ${palabra}` : palabra;
    if (cabe(junto)) {
      lista[lista.length - 1] = junto;
      continue;
    }
    if (lista.at(-1)) lista.push("");
    for (const c of palabra) {
      if (cabe(lista.at(-1) + c)) lista[lista.length - 1] += c;
      else lista.push(c);
    }
  }
  return lista;
}

const cadena = (texto) => `(${[...texto].map((c) => String.fromCharCode(codigo(c) ?? 63)).join("").replace(/[\\()]/g, "\\$&")})`;
const n = (x) => String(Math.round(x * 100) / 100);

// The page makes every logo a JPEG, which a PDF carries as it is. Any other kind is left out.
function leerJpeg(logo) {
  if (!logo.startsWith("data:image/jpeg;base64,")) return null;
  const datos = atob(logo.slice(23));
  const b = (i) => datos.charCodeAt(i);
  for (let i = 2; i + 9 < datos.length && b(i) === 0xff; i += 2 + b(i + 2) * 256 + b(i + 3)) {
    if (b(i + 1) < 0xc0 || b(i + 1) > 0xc2) continue;
    const color = { 1: "DeviceGray", 3: "DeviceRGB" }[b(i + 9)];
    const [alto, ancho] = [b(i + 5) * 256 + b(i + 6), b(i + 7) * 256 + b(i + 8)];
    return color && alto && ancho ? { datos, color, alto, ancho } : null;
  }
  return null;
}

// "totales" are the lines under the table: what it is, how much, and if it is the main one.
export function hacerPdf({ negocio, logo, d, titulo, fecha, vence, para, columnas, totales, pagar, formas, firma }) {
  const paginas = [];
  let y = 0;
  const pagina = () => {
    paginas.push({ dibujo: [], enlaces: [] });
    y = ALTO - MARGEN;
  };
  const dibujar = (texto) => paginas.at(-1).dibujo.push(texto);
  // Writes one line. "fin" is its right edge, for amounts.
  const escribir = (texto, { x = MARGEN, fin, tamano = 10.5, negrita = false, gris = 0 } = {}) => {
    const limpio = limpiar(texto);
    const desde = fin === undefined ? x : fin - anchoDe(limpio, tamano, negrita);
    dibujar(`BT ${gris} g /${negrita ? "N" : "R"} ${tamano} Tf ${n(desde)} ${n(y)} Td ${cadena(limpio)} Tj ET`);
  };
  const raya = (x1, x2, grosor = 0.5) => dibujar(`${grosor} w 0.6 G ${n(x1)} ${n(y)} m ${n(x2)} ${n(y)} l S`);
  const espacio = (alto) => {
    if (y - alto < MARGEN) pagina();
  };
  const parrafo = (texto, opciones = {}) => {
    const { ancho = DERECHA - MARGEN, tamano = 10.5, negrita } = opciones;
    for (const linea of renglones(texto, ancho, tamano, negrita)) {
      espacio(tamano * 1.4);
      y -= tamano * 1.4;
      escribir(linea, opciones);
    }
  };

  pagina();
  // Right side: which document it is and its dates.
  const DERECHO = 240;
  const lado = [[titulo, { tamano: 14, negrita: true }], [fecha, { gris: GRIS }], ...renglones(vence, DERECHO, 10.5, true).map((x) => [x, { negrita: true }])];
  for (const [texto, opciones] of lado) {
    y -= (opciones.tamano ?? 10.5) * 1.45;
    escribir(texto, { fin: DERECHA, ...opciones });
  }
  const finDerecho = y;
  // Left side: the owner's logo and name.
  y = ALTO - MARGEN;
  const imagen = leerJpeg(logo);
  if (imagen) {
    const escala = Math.min(180 / imagen.ancho, 72 / imagen.alto);
    y -= imagen.alto * escala;
    dibujar(`q ${n(imagen.ancho * escala)} 0 0 ${n(imagen.alto * escala)} ${MARGEN} ${n(y)} cm /L Do Q`);
    y -= 6;
  }
  parrafo(negocio.nombre, { tamano: 20, negrita: true, ancho: DERECHA - MARGEN - DERECHO - 20 });
  y = Math.min(y, finDerecho) - 22;
  parrafo(para, { gris: GRIS });
  parrafo(d.cliente, { tamano: 12, negrita: true });
  y -= 14;

  const [CANTIDAD, PRECIO] = [DERECHA - 170, DERECHA - 85];
  const encabezado = () => {
    y -= 14;
    [undefined, CANTIDAD, PRECIO, DERECHA].forEach((fin, i) => escribir(columnas[i], { fin, tamano: 9.5, gris: GRIS }));
    y -= 6;
    raya(MARGEN, DERECHA);
  };
  encabezado();
  const lengua = d.cliente_idioma;
  for (const p of d.partidas) {
    const lineas = renglones(p.descripcion, CANTIDAD - MARGEN - 60, 10.5);
    if (y - lineas.length * 14 - 10 < MARGEN) {
      pagina();
      encabezado();
    }
    lineas.forEach((linea, i) => {
      y -= i ? 14 : 16;
      escribir(linea);
      if (i) return;
      escribir(String(p.cantidad_centesimas / 100), { fin: CANTIDAD });
      escribir(dinero(p.precio_centavos, lengua), { fin: PRECIO });
      escribir(dinero(p.importe_centavos, lengua), { fin: DERECHA });
    });
    y -= 7;
    raya(MARGEN, DERECHA);
  }
  y -= 4;
  espacio(totales.length * 20);
  for (const [que, cuanto, grande] of totales) {
    const como = grande ? { tamano: 13, negrita: true } : {};
    y -= grande ? 20 : 17;
    escribir(que, { x: DERECHA - 220, ...como });
    escribir(cuanto, { fin: DERECHA, ...como });
  }

  if (pagar) {
    const ancho = anchoDe(pagar.texto, 11.5, true) + 36;
    const lineas = renglones(pagar.enlace, DERECHA - MARGEN - ancho - 16, 9.5);
    espacio(Math.max(34, 16 + lineas.length * 13) + 26);
    y -= 26;
    const arriba = y;
    dibujar(`0 g ${MARGEN} ${n(arriba - 34)} ${n(ancho)} 34 re f`);
    paginas.at(-1).enlaces.push({ url: pagar.enlace, caja: [MARGEN, arriba - 34, MARGEN + ancho, arriba] });
    y = arriba - 21;
    escribir(pagar.texto, { x: MARGEN + 18, tamano: 11.5, negrita: true, gris: 1 });
    const x = MARGEN + ancho + 16;
    y = arriba - 12;
    escribir(pagar.monto, { x, negrita: true });
    for (const linea of lineas) {
      y -= 13;
      escribir(linea, { x, tamano: 9.5 });
    }
    paginas.at(-1).enlaces.push({ url: pagar.enlace, caja: [x, y - 3, DERECHA, arriba - 15] });
    y = Math.min(y, arriba - 34);
  }
  if (formas) {
    y -= 16;
    parrafo(formas);
  }
  if (d.nota) {
    y -= 8;
    parrafo(d.nota);
  }
  if (firma) {
    espacio(76);
    y -= 60;
    raya(MARGEN, 360, 0.8);
    raya(390, DERECHA, 0.8);
    y -= 14;
    escribir(firma[0], { tamano: 9.5 });
    escribir(firma[1], { x: 390, tamano: 9.5 });
  }
  if (paginas.length > 1) {
    paginas.forEach((una, i) => {
      const cuenta = `${i + 1} / ${paginas.length}`;
      una.dibujo.push(`BT ${GRIS} g /R 9 Tf ${n(DERECHA - anchoDe(cuenta, 9))} 30 Td ${cadena(cuenta)} Tj ET`);
    });
  }
  return armar(paginas, imagen, `${titulo} - ${negocio.nombre}`, lengua);
}

// Puts the numbered pieces of the file together, with the position of each one at the end.
function armar(paginas, imagen, titulo, lengua) {
  const piezas = [];
  const agregar = (texto) => piezas.push(texto);
  const flujo = (campos, datos) => `<<${campos}/Length ${datos.length}>>\nstream\n${datos}\nendstream`;
  const PRIMERA = 7;
  const nombre = cadena(limpiar(titulo));
  agregar(`<</Type/Catalog/Pages 2 0 R/Lang(${lengua})/ViewerPreferences<</DisplayDocTitle true>>>>`);
  agregar(`<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${PRIMERA + i * 2} 0 R`).join(" ")}]>>`);
  for (const letra of ["Helvetica", "Helvetica-Bold"]) agregar(`<</Type/Font/Subtype/Type1/BaseFont/${letra}/Encoding/WinAnsiEncoding>>`);
  agregar(imagen ? flujo(`/Type/XObject/Subtype/Image/Width ${imagen.ancho}/Height ${imagen.alto}/ColorSpace/${imagen.color}/BitsPerComponent 8/Filter/DCTDecode`, imagen.datos) : "null");
  agregar(`<</Title${nombre}>>`);
  paginas.forEach(({ dibujo, enlaces }, i) => {
    const notas = enlaces.map(({ url, caja }) => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${caja.map(n).join(" ")}]/A<</S/URI/URI${cadena(url)}>>>>`);
    agregar(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${ANCHO} ${ALTO}]/Resources<</Font<</R 3 0 R/N 4 0 R>>${imagen ? "/XObject<</L 5 0 R>>" : ""}>>/Contents ${PRIMERA + i * 2 + 1} 0 R/Annots[${notas.join("")}]>>`);
    agregar(flujo("", dibujo.join("\n")));
  });
  let archivo = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const donde = piezas.map((pieza, i) => {
    const aqui = archivo.length;
    archivo += `${i + 1} 0 obj\n${pieza}\nendobj\n`;
    return `${String(aqui).padStart(10, "0")} 00000 n \n`;
  });
  const indice = archivo.length;
  archivo += `xref\n0 ${piezas.length + 1}\n0000000000 65535 f \n${donde.join("")}trailer\n<</Size ${piezas.length + 1}/Root 1 0 R/Info 6 0 R>>\nstartxref\n${indice}\n%%EOF\n`;
  return Uint8Array.from(archivo, (c) => c.charCodeAt(0));
}
