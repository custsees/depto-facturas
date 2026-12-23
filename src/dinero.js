// Money is always whole cents and dates are always YYYY-MM-DD, so nothing depends on rounding or time zones.
export const MAX_CENTAVOS = 1_000_000_000;

// "1,250.50" -> 125050. Anything ambiguous, such as "1.250,50", returns null instead of a guess.
export function aCentavos(valor) {
  const texto = String(valor ?? "").trim().replace(/^\$\s*/, "");
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(texto)) return null;
  const [enteros, decimales = ""] = texto.replaceAll(",", "").split(".");
  const centavos = Number(enteros) * 100 + Number(decimales.padEnd(2, "0"));
  return centavos <= MAX_CENTAVOS ? centavos : null;
}

// A deposit is an amount or a part of the total: "300" or "50%". Empty means none.
export function aDeposito(valor, total) {
  const texto = String(valor ?? "").trim();
  if (!texto) return 0;
  const parte = /^(\d{1,3}(?:\.\d{1,2})?)\s*%$/.exec(texto);
  const centavos = parte ? Math.round((total * Number(parte[1])) / 100) : aCentavos(texto);
  return centavos !== null && centavos <= total ? centavos : null;
}

export const dinero = (centavos, idioma = "es") =>
  new Intl.NumberFormat(idioma === "en" ? "en-US" : "es-US", { style: "currency", currency: "USD" }).format(centavos / 100).replace("-", "−");

// Quantities have two decimals (1.5 hours) and the tax rate is in hundredths of a percent (8.25% = 825).
export function calcular(partidas, impuestoPb) {
  const lineas = partidas.map((p) => ({ ...p, importe: Math.round((p.cantidad * p.precio) / 100) }));
  const subtotal = lineas.reduce((suma, p) => suma + p.importe, 0);
  const impuesto = Math.round((subtotal * impuestoPb) / 10_000);
  return { lineas, subtotal, impuesto, total: subtotal + impuesto };
}

export function esFecha(valor) {
  if (typeof valor !== "string" || !/^2\d{3}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T12:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

export function esZona(zona) {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: zona });
    return typeof zona === "string" && zona !== "";
  } catch {
    return false;
  }
}

export const hoyEn = (zona, ahora = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);

export function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const diasEntre = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

// The next date of a bill that repeats. A bill due on the 31st falls on the last day of shorter months
// and returns to the 31st afterwards.
export function siguienteFecha(vence, repite, dia) {
  if (repite === "semana") return sumarDias(vence, 7);
  if (repite === "quincena") return sumarDias(vence, 14);
  if (repite !== "mes") return null;
  const [ano, mes] = vence.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}
