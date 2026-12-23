// When the owner wants the morning message. ChatGPT keeps the schedule, because a site can't wake up by itself.
import { Aviso } from "./comun.js";

export const HORAS = ["05:00", "05:30", "06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "10:00", "11:00", "12:00"];
// 0 is Sunday.
export const DIAS_DE = { laborables: [1, 2, 3, 4, 5], sabado: [1, 2, 3, 4, 5, 6], diario: [0, 1, 2, 3, 4, 5, 6] };

export async function leerManana(db, ownerId) {
  const fila = await db.prepare("SELECT hora, dias, ultimo FROM manana WHERE owner_id = ?").bind(ownerId).first();
  return fila ?? { hora: "07:00", dias: "laborables", ultimo: "" };
}

export async function guardarManana(db, ownerId, { hora, dias }) {
  if (!HORAS.includes(hora) || !Object.hasOwn(DIAS_DE, dias)) throw new Aviso("horario_invalido");
  await db
    .prepare("INSERT INTO manana (owner_id, hora, dias) VALUES (?1, ?2, ?3) ON CONFLICT (owner_id) DO UPDATE SET hora = ?2, dias = ?3")
    .bind(ownerId, hora, dias)
    .run();
}

// ChatGPT asked for the message, so the page can say when it last arrived.
export const anotarManana = (db, ownerId, ahora = new Date()) =>
  db.prepare("INSERT INTO manana (owner_id, ultimo) VALUES (?1, ?2) ON CONFLICT (owner_id) DO UPDATE SET ultimo = ?2").bind(ownerId, ahora.toISOString()).run();
