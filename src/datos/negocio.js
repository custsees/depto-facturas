import { aCentavos, esZona, hoyEn } from "../dinero.js";
import { Aviso, anotar, limpiar } from "./comun.js";

export const PERMISOS = ["lectura", "borradores", "aprobacion"];
export const ZONAS = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Phoenix",
  "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "America/Puerto_Rico",
];

export const leerNegocio = (db, ownerId) =>
  db.prepare("SELECT * FROM negocio WHERE owner_id = ?").bind(ownerId).first();

function revisar(datos) {
  const entero = (valor, minimo, maximo, codigo) => {
    const n = /^\d{1,7}$/.test(String(valor).trim()) ? Number(valor) : NaN;
    if (!(n >= minimo && n <= maximo)) throw new Aviso(codigo);
    return n;
  };
  const nombre = limpiar(datos.nombre, 80);
  if (!nombre) throw new Aviso("falta_nombre");
  if (!esZona(datos.zona)) throw new Aviso("zona_invalida");
  if (!PERMISOS.includes(datos.permiso)) throw new Aviso("permiso_invalido");
  const impuesto = aCentavos(datos.impuesto || "0");
  if (impuesto === null || impuesto > 3000) throw new Aviso("impuesto_invalido");
  return {
    nombre,
    idioma: datos.idioma === "en" ? "en" : "es",
    zona: datos.zona,
    dias: entero(datos.dias_pago, 0, 365, "dias_invalidos"),
    formas: limpiar(datos.formas_pago, 200),
    impuesto,
    primero: entero(datos.primer_numero, 1, 999999, "numero_invalido"),
    permiso: datos.permiso,
  };
}

// Where the owner's customers pay: a link from their own PayPal, Stripe, Square or similar account.
// Only the owner can change it, because whoever controls it receives the money.
export const MAX_ENLACE = 200;
export function revisarEnlace(valor) {
  const texto = limpiar(valor, MAX_ENLACE);
  if (!texto) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(texto) ? texto : `https://${texto}`);
    if (url.protocol === "https:" && !url.username && !url.password && /^[a-z\d-]+(\.[a-z\d-]+)+$/i.test(url.hostname) && url.href.length <= MAX_ENLACE) return url.href;
  } catch {
    // It isn't an address.
  }
  throw new Aviso("enlace_invalido");
}

export async function guardarEnlace(db, ownerId, negocio, valor) {
  const enlace = revisarEnlace(valor);
  await db.batch([
    db.prepare("UPDATE negocio SET enlace_pago = ?1 WHERE owner_id = ?2 AND enlace_pago != ?1").bind(enlace, ownerId),
    anotar(db, ownerId, { quien: "persona", accion: "marca_enlace", ejemplo: negocio.es_ejemplo }),
  ]);
  return enlace;
}

// PayPal.Me takes the amount at the end of the link. With the others the customer types it.
export function enlaceParaPagar({ enlace_pago: enlace }, centavos) {
  if (!enlace) return "";
  const { hostname, pathname } = new URL(enlace);
  const paypal = (/^(www\.)?paypal\.me$/i.test(hostname) && /^\/[^/]+\/?$/.test(pathname)) || (/^(www\.)?paypal\.com$/i.test(hostname) && /^\/paypalme\/[^/]+\/?$/i.test(pathname));
  return paypal ? `${enlace.split(/[?#]/)[0].replace(/\/$/, "")}/${(centavos / 100).toFixed(2)}USD` : enlace;
}

// The assistants write to customers, and a link in a message can take someone's money somewhere else. So the only
// address they can use is the owner's own, or one that is already in the name or the ways to pay.
const DIRECCION = /(?:https?:\/\/|www\.)\S+|(?:[a-z\d-]+\.)+[a-z]{2,}\/\S*|(?:[a-z\d-]+\.)+(?:com|net|org|me|link|app|io|co|us|info|biz|site|online|shop|store|page|ly|xyz|mx)(?![\w@-]|\.\w)/gi;
export function enlacesAjenos(texto, { enlace_pago: enlace, nombre, formas_pago: formas }) {
  const limpio = (x) => x.toLowerCase().replace(/^https?:\/\//, "").replace(/[.,;:!?)\]"'»”]+$/, "").replace(/\/$/, "");
  const suyo = limpio(enlace);
  const propios = `${nombre} ${formas}`.toLowerCase();
  // An email address is not a link.
  return (String(texto ?? "").replace(/[^\s@]+@[^\s@]+/g, " ").match(DIRECCION) ?? [])
    .map(limpio)
    .filter((x) => !(suyo && (x === suyo || (x.startsWith(`${suyo}/`) && /^\d+(\.\d\d)?(usd)?$/.test(x.slice(suyo.length + 1))))) && !propios.includes(x));
}

// Creates or updates the profile. "alValidar" runs once the answers are known to be good: it is where the
// example business gets removed, so a typing mistake never leaves the person without either one.
export async function guardarNegocio(db, ownerId, datos, alValidar = () => null) {
  const n = revisar(datos);
  const saldo = aCentavos(datos.saldo || "0");
  if (saldo === null) throw new Aviso("monto_invalido");
  await alValidar();
  const ahora = new Date();
  const anterior = await leerNegocio(db, ownerId);
  await db.batch([
    db
      .prepare(
        `INSERT INTO negocio (owner_id, nombre, idioma, zona, dias_pago, formas_pago, impuesto_pb, primer_numero, permiso,
           saldo_centavos, saldo_fecha, saldo_en, es_ejemplo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT (owner_id) DO UPDATE SET nombre = excluded.nombre, idioma = excluded.idioma, zona = excluded.zona,
           dias_pago = excluded.dias_pago, formas_pago = excluded.formas_pago, impuesto_pb = excluded.impuesto_pb,
           primer_numero = excluded.primer_numero, permiso = excluded.permiso`,
      )
      .bind(ownerId, n.nombre, n.idioma, n.zona, n.dias, n.formas, n.impuesto, n.primero, n.permiso, saldo, hoyEn(n.zona, ahora), ahora.toISOString()),
    anotar(db, ownerId, { quien: "persona", accion: "negocio", antes: anterior?.permiso ?? "", despues: n.permiso }),
  ]);
}

export const cambiarIdioma = (db, ownerId, idioma) =>
  db.prepare("UPDATE negocio SET idioma = ? WHERE owner_id = ?").bind(idioma === "en" ? "en" : "es", ownerId).run();

export async function guardarSaldo(db, ownerId, negocio, valor) {
  const saldo = aCentavos(valor);
  if (saldo === null) throw new Aviso("monto_invalido");
  const ahora = new Date();
  await db.batch([
    db
      .prepare("UPDATE negocio SET saldo_centavos = ?, saldo_fecha = ?, saldo_en = ? WHERE owner_id = ?")
      .bind(saldo, hoyEn(negocio.zona, ahora), ahora.toISOString(), ownerId),
    anotar(db, ownerId, { quien: "persona", accion: "saldo", antes: String(negocio.saldo_centavos), despues: String(saldo), ejemplo: negocio.es_ejemplo }),
  ]);
}

export async function cambiarPermiso(db, ownerId, negocio, permiso) {
  if (!PERMISOS.includes(permiso)) throw new Aviso("permiso_invalido");
  await db.batch([
    db.prepare("UPDATE negocio SET permiso = ? WHERE owner_id = ?").bind(permiso, ownerId),
    anotar(db, ownerId, { quien: "persona", accion: "permiso", antes: negocio.permiso, despues: permiso, ejemplo: negocio.es_ejemplo }),
  ]);
}
