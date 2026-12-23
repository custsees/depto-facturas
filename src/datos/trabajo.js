// Who did what: the person's and the team's finished work, day by day, from the activity record and the answered questions.
import { hoyEn, sumarDias } from "../dinero.js";
import { AREAS, areaDeActo } from "../oficina.js";

export const PERIODOS = [7, 30];
export const EQUIPO = [...AREAS, "nora"];

// An answer that saved something counts once, as what it saved.
export async function leerTrabajo(db, ownerId, { zona, dias }) {
  const hoy = hoyEn(zona);
  const desde = sumarDias(hoy, 1 - dias);
  // One day of margin, because the records are in universal time and the days are the owner's.
  const margen = sumarDias(desde, -1);
  const [actos, respuestas] = await db.batch([
    db
      .prepare(
        `SELECT a.*, f.numero, f.estado, f.es_ejemplo AS f_ejemplo, c.nombre AS cliente FROM actividad a
         LEFT JOIN facturas f ON f.owner_id = a.owner_id AND f.factura_id = a.factura_id
         LEFT JOIN clientes c ON c.owner_id = f.owner_id AND c.cliente_id = f.cliente_id
         WHERE a.owner_id = ? AND a.cuando >= ?`,
      )
      .bind(ownerId, margen),
    db
      .prepare("SELECT tarea_id, area, texto, terminado FROM tareas WHERE owner_id = ? AND estado = 'lista' AND guardados = '[]' AND terminado >= ?")
      .bind(ownerId, margen),
  ]);
  const enZona = new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" });
  const hechos = [
    ...actos.results.map((a) => ({ ...a, orden: a.actividad_id, quien: a.quien === "persona" ? "persona" : areaDeActo(a.accion) })),
    ...respuestas.results.map((x) => ({ orden: x.tarea_id, quien: EQUIPO.includes(x.area) ? x.area : "nora", accion: "respuesta", cuando: x.terminado, texto: x.texto })),
  ]
    .map((x) => ({ ...x, dia: enZona.format(new Date(x.cuando)) }))
    .filter((x) => x.dia >= desde)
    .sort((a, b) => b.cuando.localeCompare(a.cuando) || b.orden - a.orden);
  const fechas = Array.from({ length: dias }, (_, i) => sumarDias(desde, i));
  return { hoy, dias, fechas, hechos };
}

// One row per agent: the total, each day's count and what kind of work it was.
export function sumarEquipo({ fechas, hechos }) {
  return EQUIPO.map((area) => {
    const suyos = hechos.filter((x) => x.quien === area);
    const tipos = new Map();
    for (const { accion } of suyos) tipos.set(accion, (tipos.get(accion) ?? 0) + 1);
    return { area, total: suyos.length, porDia: fechas.map((dia) => suyos.filter((x) => x.dia === dia).length), tipos: [...tipos].sort((a, b) => b[1] - a[1]) };
  });
}

// The same thing done several times in one day by the same one is a single line.
export function agrupar(hechos) {
  const dias = new Map();
  for (const x of hechos) {
    if (!dias.has(x.dia)) dias.set(x.dia, new Map());
    const grupos = dias.get(x.dia);
    const clave = `${x.quien} ${x.accion}`;
    if (!grupos.has(clave)) grupos.set(clave, { quien: x.quien, accion: x.accion, lista: [] });
    grupos.get(clave).lista.push(x);
  }
  return [...dias].map(([dia, grupos]) => ({ dia, grupos: [...grupos.values()] }));
}
