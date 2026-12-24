// Writes a real Excel file, with several sheets, without any library. It opens in Excel, Google Sheets and Numbers.
// Every text is written as text, so nothing a customer typed can run as a formula.
const codificar = (texto) => new TextEncoder().encode(texto);
// Characters that XML doesn't accept are left out.
const limpio = (valor) => String(valor).replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (datos) => {
  let c = 0xffffffff;
  for (const b of datos) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

// A ZIP without compression: an Excel file is a ZIP of XML files.
function empaquetar(archivos) {
  const [partes, indice] = [[], []];
  let lugar = 0;
  const numeros = (largo, pares) => {
    const vista = new DataView(new ArrayBuffer(largo));
    for (const [donde, valor, bytes] of pares) vista[bytes === 4 ? "setUint32" : "setUint16"](donde, valor, true);
    return new Uint8Array(vista.buffer);
  };
  // January 1, 1980 is the first date a ZIP can say.
  const FECHA = 0x21;
  for (const [ruta, texto] of archivos) {
    const [nombre, datos] = [codificar(ruta), codificar(texto)];
    const comun = (desde) => [[desde, 20, 2], [desde + 2, 0x0800, 2], [desde + 8, FECHA, 2], [desde + 10, crc32(datos), 4], [desde + 14, datos.length, 4], [desde + 18, datos.length, 4], [desde + 22, nombre.length, 2]];
    partes.push(numeros(30, [[0, 0x04034b50, 4], ...comun(4)]), nombre, datos);
    indice.push(numeros(46, [[0, 0x02014b50, 4], [4, 20, 2], ...comun(6), [42, lugar, 4]]), nombre);
    lugar += 30 + nombre.length + datos.length;
  }
  const largo = indice.reduce((s, x) => s + x.length, 0);
  const todo = [...partes, ...indice, numeros(22, [[0, 0x06054b50, 4], [8, archivos.length, 2], [10, archivos.length, 2], [12, largo, 4], [16, lugar, 4]])];
  const salida = new Uint8Array(todo.reduce((s, x) => s + x.length, 0));
  let i = 0;
  for (const x of todo) {
    salida.set(x, i);
    i += x.length;
  }
  return salida;
}

// How a cell looks: 0 plain, 1 bold, 2 money, 3 date, 4 bold money, 5 text that wraps.
const ESTILOS = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf><xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/><xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const columna = (i) => String.fromCharCode(65 + i);
const diaDeExcel = (fecha) => (Date.parse(`${fecha}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;

// A cell is a text, a number, { centavos }, { fecha }, a bold { texto } or a long one with "nota".
function celda(valor, donde) {
  if (valor === "" || valor === null || valor === undefined) return "";
  if (typeof valor === "number") return `<c r="${donde}"><v>${valor}</v></c>`;
  if (typeof valor === "object" && valor.centavos !== undefined) return `<c r="${donde}" s="${valor.negrita ? 4 : 2}"><v>${valor.centavos / 100}</v></c>`;
  if (typeof valor === "object" && valor.fecha) return `<c r="${donde}" s="3"><v>${diaDeExcel(valor.fecha)}</v></c>`;
  const [texto, estilo] = typeof valor === "object" ? [valor.texto, valor.nota ? 5 : 1] : [valor, 0];
  return `<c r="${donde}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${limpio(texto)}</t></is></c>`;
}

// "hojas" has { nombre, anchos, filas }. With "fijo", the first row stays in view. Each sheet prints one page wide.
export function hacerExcel(hojas) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const hoja = ({ anchos, filas, fijo }) =>
    `${X}<worksheet ${NS}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>${fijo ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : ""}<cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols><sheetData>${filas.map((fila, i) => `<row r="${i + 1}">${fila.map((v, j) => celda(v, `${columna(j)}${i + 1}`)).join("")}</row>`).join("")}</sheetData><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>`;
  return empaquetar([
    ["[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TIPO}.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${X}<workbook ${NS} xmlns:r="${REL}"><sheets>${hojas.map((x, i) => `<sheet name="${limpio(x.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", X + ESTILOS],
    ...hojas.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(x)]),
  ]);
}
