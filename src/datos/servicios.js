// What the business sells, with its prices, and the messages it sends often. A starter pack fills both, and the owner
// changes whatever they want.
import { aCentavos } from "../dinero.js";
import { PAQUETES } from "../paquetes.js";
import { Aviso, anotar, claveDe, limpiar } from "./comun.js";

const MAX_SERVICIOS = 60;
export const MAX_MENSAJE = 900;

const todas = async (db, ownerId, sql) => (await db.prepare(sql).bind(ownerId).all()).results;
export const listarServicios = (db, ownerId) => todas(db, ownerId, "SELECT * FROM servicios WHERE owner_id = ? ORDER BY servicio_id");
export const listarMensajes = (db, ownerId) => todas(db, ownerId, "SELECT * FROM mensajes WHERE owner_id = ? ORDER BY mensaje_id");

// Without a name in one of the languages, both are the same.
function revisar({ es, en, precio }) {
  const [uno, otro] = [limpiar(es, 160), limpiar(en, 160)];
  const centavos = aCentavos(precio);
  if (!uno && !otro) throw new Aviso("falta_servicio");
  if (centavos === null) throw new Aviso("monto_invalido");
  return { es: uno || otro, en: otro || uno, precio: centavos, clave: claveDe(uno || otro) };
}

const poner = (db, ownerId, s, ejemplo) =>
  db
    .prepare(
      `INSERT INTO servicios (owner_id, servicio_id, clave, es, en, precio_centavos, es_ejemplo)
       SELECT ?1, (SELECT COALESCE(MAX(servicio_id), 0) + 1 FROM servicios WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6
       WHERE (SELECT COUNT(*) FROM servicios WHERE owner_id = ?1) < ${MAX_SERVICIOS} ON CONFLICT (owner_id, clave) DO NOTHING`,
    )
    .bind(ownerId, s.clave, s.es, s.en, s.precio, ejemplo);

// "elegidos" has the position of each service the owner kept and its price. A pack only adds: a service with the same
// name stays as the owner has it.
export async function ponerPaquete(db, ownerId, oficio, elegidos, ejemplo = 0) {
  if (!Object.hasOwn(PAQUETES, oficio)) throw new Aviso("oficio_invalido");
  const { servicios, mensajes } = PAQUETES[oficio];
  const nuevos = elegidos.map(({ n, precio }) => {
    if (!servicios[n]) throw new Aviso("oficio_invalido");
    const [es, en] = servicios[n];
    return revisar({ es, en, precio });
  });
  if (!nuevos.length) throw new Aviso("falta_servicio");
  await db.batch([
    ...nuevos.map((s) => poner(db, ownerId, s, ejemplo)),
    ...mensajes.map(([titulo, title, es, en], i) =>
      db
        .prepare(
          `INSERT INTO mensajes (owner_id, mensaje_id, clave, titulo_es, titulo_en, es, en, es_ejemplo)
           VALUES (?1, (SELECT COALESCE(MAX(mensaje_id), 0) + 1 FROM mensajes WHERE owner_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT (owner_id, clave) DO NOTHING`,
        )
        .bind(ownerId, `${oficio}-${i}`, titulo, title, es, en, ejemplo)),
    // The activity line needs a change just before it, and the last message can already be there.
    // It also remembers the first trade, for the tips.
    db.prepare("UPDATE negocio SET oficio = CASE oficio WHEN '' THEN ? ELSE oficio END WHERE owner_id = ?").bind(oficio, ownerId),
    anotar(db, ownerId, { quien: "persona", accion: "servicio_paquete", ejemplo }),
  ]);
}

export async function agregarServicio(db, ownerId, datos, ejemplo = 0) {
  const s = revisar(datos);
  const [{ meta }] = await db.batch([poner(db, ownerId, s, ejemplo), anotar(db, ownerId, { quien: "persona", accion: "servicio_guardado", despues: `${s.es} · ${s.precio}`, ejemplo })]);
  if (!meta.changes) throw new Aviso("servicio_repetido", 409);
}

// The whole list, as the owner sees it on one page.
export async function guardarServicios(db, ownerId, filas, ejemplo = 0) {
  const revisadas = filas.map((f) => ({ id: f.id, ...revisar(f) }));
  if (new Set(revisadas.map((s) => s.clave)).size !== revisadas.length) throw new Aviso("servicio_repetido", 409);
  await db.batch([
    // Two services can trade names, so the keys move out of the way first.
    ...revisadas.map((s) => db.prepare("UPDATE servicios SET clave = '#' || servicio_id WHERE owner_id = ? AND servicio_id = ?").bind(ownerId, s.id)),
    ...revisadas.map((s) => db.prepare("UPDATE servicios SET clave = ?, es = ?, en = ?, precio_centavos = ? WHERE owner_id = ? AND servicio_id = ?").bind(s.clave, s.es, s.en, s.precio, ownerId, s.id)),
    anotar(db, ownerId, { quien: "persona", accion: "servicio_guardado", ejemplo }),
  ]);
}

export const quitarServicio = (db, ownerId, id) => db.prepare("DELETE FROM servicios WHERE owner_id = ? AND servicio_id = ?").bind(ownerId, id).run();

export async function guardarMensaje(db, ownerId, id, textos) {
  const [es, en] = ["es", "en"].map((x) => String(textos[x] ?? "").replace(/\r\n/g, "\n").trim());
  if (!es || !en) throw new Aviso("falta_mensaje");
  if (es.length > MAX_MENSAJE || en.length > MAX_MENSAJE) throw new Aviso("texto_largo");
  await db.prepare("UPDATE mensajes SET es = ?, en = ? WHERE owner_id = ? AND mensaje_id = ?").bind(es, en, ownerId, id).run();
}

// The message ready to send. Without a customer, the greeting has no name.
export const llenarMensaje = (texto, { cliente = "", negocio }) =>
  texto.replaceAll(cliente ? "{cliente}" : /,? ?\{cliente\}/g, () => cliente).replaceAll("{negocio}", () => negocio);
