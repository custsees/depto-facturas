import { dinero } from "../dinero.js";
import { TEXTOS, fechaCorta } from "../textos.js";
import { forma, h } from "./html.js";

// Everything that waits for the person: drafts, reminders and proposed payments.
export function decisiones({ facturas, recordatorios, pagos }) {
  const de = (id) => facturas.find((f) => f.factura_id === id);
  return [
    ...pagos.map((p) => ({ tipo: "pago", f: de(p.factura_id), p })),
    ...recordatorios.map((r) => ({ tipo: "recordatorio", f: de(r.factura_id), r })),
    ...facturas.filter((f) => f.estado === "borrador").map((f) => ({ tipo: "factura", f })),
  ];
}

function pendiente(d, idioma) {
  const t = TEXTOS[idioma];
  const { f } = d;
  const monto = (centavos) => dinero(centavos, idioma);
  const quien = (d.p ?? d.r ?? f).creado_por;
  const enlace = `/factura/${f.factura_id}`;
  const total = d.tipo === "pago" ? d.p.importe_centavos : d.tipo === "factura" ? f.total_centavos : f.saldo;
  const botones = {
    factura: () => h`${forma("/factura/aprobar", { factura: f.factura_id, version: f.version, ruta: "/" }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/factura/descartar", { factura: f.factura_id, version: f.version, ruta: "/" }, h`<button class="texto">${t.rechazar}</button>`)}`,
    recordatorio: () => h`${forma("/recordatorio/aprobar", { recordatorio: d.r.recordatorio_id, version: d.r.version, texto: d.r.texto }, h`<button>${t.aprobar}</button>`)}<a class="boton claro" href="${enlace}#recordatorio">${t.editar}</a>${forma("/recordatorio/rechazar", { recordatorio: d.r.recordatorio_id, ruta: "/" }, h`<button class="texto">${t.rechazar}</button>`)}`,
    pago: () => h`${forma("/pago/confirmar", { pago: d.p.pago_id, ruta: "/" }, h`<button>${t.confirmar}</button>`)}<a class="boton claro" href="${enlace}">${t.revisar}</a>${forma("/pago/quitar", { pago: d.p.pago_id, ruta: "/" }, h`<button class="texto">${t.rechazar}</button>`)}`,
  };
  return h`<li class="pendiente"><div class="renglon"><strong>${t.decisionTipos[d.tipo]}</strong><strong class="num">${monto(total)}</strong><span>${f.cliente} · ${f.codigo}</span><span class="suave">${t.preparo[quien]}</span></div>
${d.r && h`<p class="cita">${d.r.texto}</p>`}${d.p && h`<p class="suave">${fechaCorta(d.p.fecha, idioma)}${d.p.metodo && ` · ${d.p.metodo}`}</p>`}<div class="fila">${botones[d.tipo]()}</div></li>`;
}

export function inicio({ idioma, negocio, hoy, facturas, pendientes, agentes, movio }) {
  const t = TEXTOS[idioma];
  const abiertas = facturas.filter((f) => f.estado === "aprobada" && f.saldo > 0);
  const vencidas = abiertas.filter((f) => f.vence < hoy);
  const suma = (lista) => lista.reduce((total, f) => total + f.saldo, 0);
  const debe = suma(abiertas);
  const porCliente = Object.values(
    abiertas.reduce((grupos, f) => {
      const g = (grupos[f.cliente_id] ??= { cliente: f.cliente, saldo: 0, desde: f.vence, facturas: [] });
      g.saldo += f.saldo;
      g.facturas.push(f);
      return grupos;
    }, {}),
  );
  const escena = {
    etiqueta: debe ? t.teDeben : t.nadaDeben,
    monto: dinero(debe, idioma),
    pendientes: pendientes.length,
    vencidas: vencidas.length,
    agentes: agentes.map((a) => a.estado),
    movio,
  };
  const pedidos = Object.entries(t.pedidos).flatMap(([nivel, frases]) => {
    const orden = ["lectura", "borradores", "aprobacion"];
    return orden.indexOf(nivel) <= orden.indexOf(negocio.permiso) ? frases : [];
  });
  return h`
<section class="portada"><div>
<h1>${debe ? h`<em>${t.teDeben}</em>${dinero(debe, idioma).replace(/\.00$/, "")}` : h`<em>${t.nadaDeben}</em>`}</h1>
<p>${vencidas.length ? h`<span class="alerta">${t.vencidoDe(dinero(suma(vencidas), idioma), vencidas.length)}</span>` : t.alDia}</p>
<div class="acciones"><a class="boton" href="/facturas/nueva">${t.acciones.nueva}</a><a class="boton claro" href="/facturas?para=pago">${t.acciones.pago}</a><a class="boton claro" href="/facturas?para=recordatorio">${t.acciones.recordar}</a><a class="boton claro" href="/flujo">${t.acciones.flujo}</a></div></div>
<figure class="oficina" data-oficina="${JSON.stringify(escena)}"><div class="escena" hidden><canvas role="img" aria-label="${t.oficina}"></canvas></div>
<figcaption><button class="texto" type="button" data-mapa data-otro="${t.verDepto}" aria-expanded="false" hidden>${t.verOficina}</button></figcaption>
<div data-puertas hidden><ul class="puertas">${t.departamentos.map((nombre, i) => h`<li><button class="claro" type="button" data-puerta="${i}" data-estado="${i === 0 ? t.abierto : t.proximamente}" aria-pressed="${i === 0 ? "true" : "false"}">${nombre}</button></li>`)}</ul><p class="suave" data-puerta-texto aria-live="polite">${t.oficinaTexto}</p></div></figure></section>
<div class="dos"><section><h2>${t.decision}</h2>${pendientes.length ? h`<ul class="lista">${pendientes.map((d) => pendiente(d, idioma))}</ul>` : h`<p class="suave">${t.decisionVacio}</p>`}</section>
<div><section><h2>${t.quienDebe}</h2>${porCliente.length ? h`<ul class="lista">${porCliente.map((g) => h`<li><a class="renglon" href="${g.facturas.length === 1 ? `/factura/${g.facturas[0].factura_id}` : "/facturas"}"><strong>${g.cliente}</strong><strong class="num">${dinero(g.saldo, idioma)}</strong><span class="${g.desde < hoy ? "alerta" : "suave"}">${g.desde < hoy ? t.vencio : t.vence} ${fechaCorta(g.desde, idioma)}</span></a></li>`)}</ul>` : h`<p class="suave">${t.nadaDeben}.</p>`}</section>
<section><h2>${t.equipo}</h2><ul class="lista">${agentes.map((a, i) => h`<li class="renglon"><strong>${t.agentes[i]}</strong><span class="suave">${t.estados[a.estado]}</span></li>`)}</ul></section></div></div>
<section class="corta pila"><h2>${t.pedir}</h2><p class="suave">${t.pedirTexto}</p><ul class="lista">${pedidos.map((frase) => h`<li class="frase"><span>${frase}</span><button class="claro" type="button" data-copiar="${frase}" data-listo="${t.copiado}">${t.copiar}</button></li>`)}</ul></section>`;
}
