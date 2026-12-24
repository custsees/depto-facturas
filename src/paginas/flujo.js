import { dinero } from "../dinero.js";
import { REPITE } from "../datos/flujo.js";
import { TEXTOS, fecha, fechaCorta } from "../textos.js";
import { nombresDeAyudantes } from "./ayudantes.js";
import { forma, h } from "./html.js";
import { pestanasFlujo } from "./impuestos.js";
import { rotulo } from "./oficina.js";

// One stepped line. It has no text inside, so it can stretch to any width without distorting letters.
export function grafica(p, idioma, t) {
  const valores = [...p.dias.map((d) => d.saldo), 0];
  const alto = Math.max(...valores);
  const bajo = Math.min(...valores);
  const y = (v) => (alto === bajo ? 50 : 96 - ((v - bajo) / (alto - bajo)) * 92);
  const paso = 100 / p.dias.length;
  const camino = p.dias.map((d, i) => `${i ? "V" : "M0 "}${y(d.saldo).toFixed(2)}H${((i + 1) * paso).toFixed(2)}`).join("");
  const datos = p.dias.map((d) => [fechaCorta(d.fecha, idioma), dinero(d.saldo, idioma), y(d.saldo)]);
  return h`<figure class="grafica"><figcaption class="etiqueta">${t.grafica}</figcaption><div class="plano" data-grafica="${JSON.stringify(datos)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${y(0)}H100" fill="none" stroke="var(--suave)" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="${camino}V${y(0)}H0Z" fill="var(--flujo)" opacity=".16"/><path d="${camino}" fill="none" stroke="var(--flujo)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><span class="tope-y num" style="top:${y(alto)}%">${dinero(alto, idioma)}</span>${bajo < 0 && h`<span class="base-y num" style="top:${y(bajo)}%">${dinero(bajo, idioma)}</span>`}</div><div class="eje"><span>${fechaCorta(p.hoy, idioma)}</span><span>${fechaCorta(p.fin, idioma)}</span></div></figure>`;
}

export function flujo({ idioma, negocio, p, cuentas, propuestas, ayudantes, hoy, clave }) {
  const t = TEXTOS[idioma];
  const monto = (v) => dinero(v, idioma);
  const dia = fecha(p.minimo.fecha, idioma);
  let queda = p.saldo;
  return h`<div class="cabeza banda"><div><h1>${t.flujo}</h1><p>${p.minimo.saldo < 0 ? t.flujoFalta(monto(-p.minimo.saldo), fecha(p.falta, idioma), dia) : t.flujoAlcanza(monto(p.minimo.saldo), dia)}</p></div></div>
${pestanasFlujo("/flujo", t)}
<dl class="cifras"><div><dt>${t.hoyTienes}</dt><dd>${monto(p.saldo)}</dd></div><div><dt>${t.entra}</dt><dd>${monto(p.entra)}</dd></div><div><dt>${t.sale}</dt><dd>${monto(p.sale)}</dd></div><div><dt>${t.alFinal}</dt><dd>${monto(p.final)}</dd></div></dl>
${grafica(p, idioma, t)}
${p.vencido > 0 && h`<p style="margin-top:1.25rem">${t.vencidoFuera(monto(p.vencido))} <a href="/facturas?ver=vencidas">${t.ver}</a></p>`}
<div class="dos"><section><h2>${t.movimientos}</h2>${p.eventos.length ? h`<table class="movimientos"><thead><tr><th>${t.fecha}</th><th>${t.concepto}</th><th class="n">${t.monto}</th><th class="n">${t.quedan}</th></tr></thead><tbody>${p.eventos.map((e) => {
    queda += e.tipo === "entra" ? e.importe : -e.importe;
    return h`<tr><td>${fechaCorta(e.fecha, idioma)}</td><td>${e.factura_id ? h`<a href="/factura/${e.factura_id}">${e.nombre} · ${e.codigo}</a>` : e.nombre}${e.atrasada && h` <span class="alerta">${t.atrasada}</span>`}</td><td class="n">${e.tipo === "entra" ? "+" : "−"}${monto(e.importe)}</td><td class="n">${monto(queda)}</td></tr>`;
  })}</tbody></table>` : h`<p class="suave">${t.sinMovimientos}</p>`}<p class="suave" style="margin-top:1rem">${t.noConsejo}</p></section>
<div><section class="pila" id="cuentas">${rotulo("cuentas", t.cuentas)}${propuestas > 0 && h`<p><a href="/?area=cuentas">${t.propuesta.esperan(propuestas)}</a></p>`}${cuentas.length ? h`<ul class="lista">${cuentas.map((c) => h`<li><div class="renglon"><strong>${c.nombre}</strong><strong class="num">${monto(c.importe_centavos)}</strong><span class="${c.vence < hoy ? "alerta" : "suave"}">${c.vence < hoy ? t.vencio : t.vence} ${fechaCorta(c.vence, idioma)}</span><span class="suave">${t.repeticiones[c.repite]}</span></div><div class="fila">${forma("/cuenta/pagada", { cuenta: c.cuenta_id, vence: c.vence }, h`<button class="texto">${t.yaPague}</button>`)}${forma("/cuenta/quitar", { cuenta: c.cuenta_id }, h`<button class="texto">${t.quitar}</button>`)}</div></li>`)}</ul>` : h`<p class="suave">${t.cuentasVacio}</p>`}
<details${!cuentas.length && h([" open"])}><summary>${t.agregarCuenta}</summary><div>${forma("/cuenta/agregar", { clave }, h`<div class="pila"><label>${t.queCuenta}<input name="nombre" maxlength="80" required></label><div class="campos"><label>${t.monto}<input name="importe" inputmode="decimal" maxlength="14" required></label><label>${t.vence}<input name="vence" type="date" required value="${hoy}"></label></div><label>${t.repite}<select name="repite">${REPITE.map((r) => h`<option value="${r}">${t.repeticiones[r]}</option>`)}</select></label><label>${t.paraAyudante}<input name="ayudante" maxlength="80" list="ayudantes" autocomplete="off"></label>${nombresDeAyudantes(ayudantes)}<button>${t.guardar}</button></div>`)}</div></details></section>
<section class="pila"><h2>${t.actualizarSaldo}</h2><p class="suave">${t.saldoDesde(fecha(negocio.saldo_fecha, idioma))} ${t.sinApartado}</p>${forma("/saldo", {}, h`<label>${t.hoyTienes}<input name="saldo" inputmode="decimal" maxlength="14" required value="${p.saldo >= 0 ? (p.saldo / 100).toFixed(2) : "0.00"}"></label><button style="margin-top:.75rem">${t.guardar}</button>`)}</section></div></div>`;
}
