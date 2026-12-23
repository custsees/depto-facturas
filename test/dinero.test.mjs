import assert from "node:assert/strict";
import { test } from "node:test";

import { proyectar } from "../src/datos/flujo.js";
import { aCentavos, calcular, esFecha, hoyEn, siguienteFecha } from "../src/dinero.js";

test("amounts are read exactly, and ambiguous ones are refused", () => {
  const casos = { "0.10": 10, "1250.5": 125050, "$1,250.50": 125050, "19.99": 1999, "1.250,50": null, "12,50": null, "-5": null, "1.005": null, "": null, "1e3": null, "99999999999": null };
  for (const [texto, centavos] of Object.entries(casos)) assert.equal(aCentavos(texto), centavos, texto);
});

test("lines, tax and total add up in whole cents", () => {
  const { lineas, subtotal, impuesto, total } = calcular([{ cantidad: 650, precio: 8000 }, { cantidad: 100, precio: 21000 }, { cantidad: 33, precio: 999 }], 825);
  assert.deepEqual(lineas.map((l) => l.importe), [52000, 21000, 330]);
  assert.deepEqual([subtotal, impuesto, total], [73330, 6050, 79380]);
});

test("dates follow the business's time zone and the end of each month", () => {
  assert.equal(hoyEn("America/Los_Angeles", new Date("2026-12-24T03:00:00Z")), "2026-12-23");
  assert.equal(esFecha("2026-02-29"), false);
  assert.equal(siguienteFecha("2026-01-31", "mes", 31), "2026-02-28");
  assert.equal(siguienteFecha("2026-02-28", "mes", 31), "2026-03-31");
  assert.equal(siguienteFecha("2026-12-15", "mes", 15), "2027-01-15");
  assert.equal(siguienteFecha("2026-12-28", "quincena", 28), "2027-01-11");
});

// Ten cases of the 30-day view. Today is January 1, so the last day is January 30.
const f = (vence, saldo, estado = "aprobada") => ({ vence, saldo, estado, cliente: "X", codigo: "F-001", factura_id: 1 });
const c = (vence, importe_centavos, repite = "no") => ({ vence, importe_centavos, repite, dia: Number(vence.slice(8)), nombre: "Y" });
const CASOS = [
  ["nothing recorded", 500, [], [], { entra: 0, sale: 0, final: 500, vencido: 0 }],
  ["an invoice due today counts", 0, [f("2027-01-01", 100)], [], { entra: 100, sale: 0, final: 100, vencido: 0 }],
  ["the last day counts", 0, [f("2027-01-30", 100)], [], { entra: 100, sale: 0, final: 100, vencido: 0 }],
  ["the day after doesn't", 0, [f("2027-01-31", 100)], [], { entra: 0, sale: 0, final: 0, vencido: 0 }],
  ["overdue invoices stay apart", 0, [f("2026-12-31", 100)], [], { entra: 0, sale: 0, final: 0, vencido: 100 }],
  ["drafts and paid invoices don't count", 0, [f("2027-01-05", 100, "borrador"), f("2027-01-05", 0)], [], { entra: 0, sale: 0, final: 0, vencido: 0 }],
  ["an overdue bill is owed today", 100, [], [c("2026-12-20", 40)], { entra: 0, sale: 40, final: 60, vencido: 0 }],
  ["a weekly bill repeats", 1000, [], [c("2027-01-02", 100, "semana")], { entra: 0, sale: 500, final: 500, vencido: 0 }],
  ["a monthly bill can fall twice", 1000, [], [c("2026-12-30", 100, "mes")], { entra: 0, sale: 200, final: 800, vencido: 0 }],
  ["money in and out", 200, [f("2027-01-10", 300), f("2026-12-01", 50)], [c("2027-01-05", 400), c("2027-01-08", 10, "quincena")], { entra: 300, sale: 420, final: 80, vencido: 50 }],
];
for (const [nombre, saldo, facturas, cuentas, espera] of CASOS) {
  test(`30 days: ${nombre}`, () => {
    const p = proyectar({ hoy: "2027-01-01", saldo, facturas, cuentas });
    assert.deepEqual({ entra: p.entra, sale: p.sale, final: p.final, vencido: p.vencido }, espera);
    assert.equal(p.dias.length, 30);
    assert.equal(p.dias.at(-1).saldo, p.final);
  });
}

test("30 days: it names the first day short of money and the worst one", () => {
  const p = proyectar({ hoy: "2027-01-01", saldo: 100, facturas: [f("2027-01-20", 500)], cuentas: [c("2027-01-05", 150), c("2027-01-09", 50)] });
  assert.deepEqual([p.falta, p.minimo], ["2027-01-05", { fecha: "2027-01-09", saldo: -100 }]);
});
