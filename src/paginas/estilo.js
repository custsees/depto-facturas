// The base is black and white. The strong colors belong to the areas: each one has a fill (--facturas) and the
// letters that can be read on top of it (--en-facturas).
const CLARO =
  "color-scheme:light;--papel:#ffffff;--hoja:#ffffff;--tinta:#0c0c0c;--suave:#595959;--linea:#dcdcdc;--marca:#c2410c;--boton:#0c0c0c;--sobre:#ffffff;--alerta:#b3121d;--bien:#12805a;--tenue:#f1f1f1;--sombra:0 1px 2px #0000001a,0 6px 18px #00000014;--facturas:#0a74d6;--en-facturas:#ffffff;--cobros:#d4144a;--en-cobros:#ffffff;--pagos:#12805a;--en-pagos:#ffffff;--cuentas:#ffc21a;--en-cuentas:#0c0c0c;--flujo:#6d28d9;--en-flujo:#ffffff;--nora:#ff7a1a;--en-nora:#0c0c0c";
const OSCURO =
  "color-scheme:dark;--papel:#0c0c0c;--hoja:#191919;--tinta:#f7f7f7;--suave:#b4b4b4;--linea:#3a3a3a;--marca:#ff8a3d;--boton:#f7f7f7;--sobre:#0c0c0c;--alerta:#ff8d94;--bien:#4fd39b;--tenue:#262626;--sombra:0 1px 2px #000,0 6px 18px #0008;--facturas:#4aa8ff;--en-facturas:#0c0c0c;--cobros:#ff5c86;--en-cobros:#0c0c0c;--pagos:#35c48a;--en-pagos:#0c0c0c;--cuentas:#ffc93c;--en-cuentas:#0c0c0c;--flujo:#ab86ff;--en-flujo:#0c0c0c;--nora:#ff8f3f;--en-nora:#0c0c0c";
// The page follows the device until the person picks white or black. Paper is always white.
export const porTema = (claro, oscuro) =>
  `${claro && `:root{${claro}}`}${oscuro && `@media(prefers-color-scheme:dark){:root:not([data-tema=claro]){${oscuro}}}:root[data-tema=oscuro]{${oscuro}}`}`;
export const COLORES_DE_PAGINA = porTema(CLARO, OSCURO);
const COLORES = ["facturas", "cobros", "pagos", "cuentas", "flujo", "nora"].map((area) => `.de-${area}{--c:var(--${area});--en:var(--en-${area})}`).join("");

export const ESTILO = `
${COLORES_DE_PAGINA}@media print{:root:root{${CLARO}}}
${COLORES}.de-negocio{--c:var(--tinta);--en:var(--papel)}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--papel);color:var(--tinta);font:1.0625rem/1.5 Figtree,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-text-size-adjust:100%}
a{color:inherit;text-underline-offset:.2em}h1,h2,h3,p,ul,ol,dl,dd,figure,fieldset{margin:0;padding:0}fieldset{border:0;min-width:0}legend{padding:0}ul,ol{list-style:none}
h1{font-size:clamp(1.9rem,5vw,2.6rem);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}h2{font-size:1.35rem;line-height:1.25;letter-spacing:-.01em}h3{font-size:1.0625rem}
.saltar{position:absolute;left:-99rem}.saltar:focus{left:1rem;top:.5rem;z-index:9;background:var(--hoja);padding:.5rem 1rem}
.ancho{width:min(100% - 2rem,68rem);margin-inline:auto}
.tope{background:var(--hoja);border-bottom:1px solid var(--linea)}.tope .ancho{display:flex;flex-wrap:wrap;align-items:center;gap:0 1.5rem;padding-block:.5rem}
.tope strong{font-weight:700;overflow-wrap:anywhere;margin-right:auto}.tope nav{display:flex;gap:.15rem}
.tope nav a{position:relative;display:flex;align-items:center;min-height:2.75rem;padding:0 .9rem;text-decoration:none;color:var(--suave);font-weight:600;border-radius:.7rem;white-space:nowrap}.tope nav a:hover{color:var(--tinta)}.tope nav a:after{content:"";position:absolute;left:.9rem;right:.9rem;bottom:.3rem;height:3px;border-radius:3px;background:var(--c)}.tope nav a[aria-current]{color:var(--en);background:var(--c)}
.tope form button{background:none;border:0;color:var(--suave);padding:.6rem 0;font-weight:500;text-decoration:underline;text-underline-offset:.2em}.ajustes{display:flex;align-items:center;gap:1rem}
.temas{display:flex;border:1px solid var(--suave);border-radius:.7rem;overflow:hidden}.tope .temas button{gap:.35rem;min-height:2.4rem;padding:.3rem .7rem;text-decoration:none;border-radius:0}.tope .temas button[aria-pressed=true]{background:var(--boton);color:var(--sobre)}.temas button:focus-visible{outline-offset:-3px}
@media(min-width:56rem){.tope strong{margin-right:1rem}.ajustes{margin-left:auto}}
@media(max-width:56rem){.tope nav{order:3;width:calc(100% + 1rem);margin-inline:-.5rem;justify-content:space-between}.tope nav a{padding:0 .55rem;font-size:.9375rem}.tope nav a:after{left:.55rem;right:.55rem}.tope .temas button{padding:.3rem .7rem;font-size:.875rem}.temas span{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}}
.ejemplo{background:var(--tenue)}.ejemplo .ancho{display:flex;flex-wrap:wrap;gap:.25rem 1rem;padding-block:.6rem;align-items:center}
.aviso{margin-top:1.25rem;padding:.8rem 1rem;border-radius:.7rem;background:var(--hoja);border:1px solid var(--bien)}.aviso.mal{border-color:var(--alerta)}
main{padding-block:0 4rem}section{margin-top:3rem}.suave{color:var(--suave)}.num{font-variant-numeric:tabular-nums}.alerta{color:var(--alerta)}
.corta{max-width:38rem}.pila>*+*{margin-top:.75rem}
button,.boton{display:inline-flex;align-items:center;justify-content:center;min-height:2.75rem;padding:.55rem 1.15rem;font:inherit;font-weight:600;text-decoration:none;color:var(--sobre);background:var(--boton);border:1px solid var(--boton);border-radius:.7rem;cursor:pointer}
button.claro,.boton.claro{background:transparent;color:var(--tinta);border-color:var(--suave)}button.texto{background:none;border:0;color:var(--tinta);padding-inline:0;text-decoration:underline;text-underline-offset:.2em;font-weight:400}
button:hover,.boton:hover{opacity:.86}button:disabled{opacity:.5;cursor:default}:focus-visible{outline:3px solid var(--tinta);outline-offset:2px}
.fila{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}.fila form{display:contents}
label,.etiqueta{display:block;font-weight:600}label small,.etiqueta small{display:block;font-weight:400;color:var(--suave);font-size:.9375rem}
input,select,textarea{display:block;width:100%;min-height:2.75rem;margin-top:.3rem;padding:.55rem .7rem;font:inherit;font-weight:400;color:inherit;background:var(--hoja);border:1px solid #808080;border-radius:.7rem}
textarea{min-height:13rem;resize:vertical}input[type=radio]{width:1.25rem;min-height:1.25rem;height:1.25rem;margin:.15rem 0 0;flex:none;accent-color:var(--marca)}
.campos{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));align-items:end}
.opcion{display:flex;gap:.7rem;padding:.7rem 0;border-top:1px solid var(--linea);font-weight:600;cursor:pointer}.opcion span span{display:block;font-weight:400;color:var(--suave)}
@media(min-width:56rem){.dos{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:4rem;align-items:start}.dos>section{margin-top:3rem}}
.llena main{width:100%;padding:0}.llena .tope .ancho,.llena .ejemplo .ancho{width:calc(100% - 2rem)}.llena .aviso{margin:.75rem 1rem 0}
.sala{margin:0;position:relative;display:flex;flex-direction:column;min-width:0}.lado{padding:1rem}.lado>section{margin-top:1.75rem}.lado>section:first-child{margin-top:0}.lado h2{display:flex;gap:.5rem;align-items:center}.lado h3{margin-top:1.4rem}
.cifra{padding:1rem 1rem 0}.cifra h1{font-size:clamp(1.6rem,3.2vw,2.3rem);font-weight:700}.cifra h1 span{font-weight:500}.cifra a{display:inline-block;padding:.15rem 0}
.cuenta,.parati{background:var(--tinta);color:var(--papel);border-radius:9rem;padding:.05rem .55rem;font-size:.8125rem;line-height:1.45;font-weight:700;white-space:nowrap}
.escena{position:relative;min-width:0}.escena canvas{display:block;width:100%;height:100%;touch-action:pan-y}
.areas{display:grid;gap:.6rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,13rem),1fr));padding:1rem}
.areas a{position:relative;display:block;padding:0 .75rem .6rem;text-decoration:none;background:var(--hoja);border:2px solid var(--c);border-radius:.9rem;box-shadow:var(--sombra);line-height:1.3}.areas a[aria-current]{box-shadow:0 0 0 3px var(--papel),0 0 0 6px var(--c)}
.placa,.marca-area{display:flex;align-items:center;gap:.4rem;color:var(--en);background:var(--c);font-weight:700;font-size:.9375rem}.placa{margin:0 -.75rem;padding:.35rem .75rem;border-radius:.7rem .7rem 0 0}.placa svg,.marca-area svg{flex:none}.areas .parati{position:absolute;top:-.7rem;right:.5rem;box-shadow:0 0 0 2px var(--papel)}
.persona{display:flex;align-items:center;gap:.5rem;justify-content:space-between;margin-top:.35rem;font-size:.9375rem}.persona strong{font-weight:600}.resumen{display:block;font-size:.875rem;color:var(--suave)}.resumen.alerta{color:var(--alerta)}
.estado{display:inline-flex;align-items:center;gap:.3rem;font-size:.8125rem;white-space:nowrap}.estado:before{content:"✓";font-weight:700}.estado.espera:before{content:"●"}.estado.atencion:before{content:"!"}.estado.trabajo:before{content:"↻"}.estado.espera,.estado.atencion{font-weight:700}
.con3d .escena{height:min(28rem,84vw)}.con3d .areas{display:block;padding:0}.con3d .areas li{position:absolute;left:0;top:0;width:11.5rem;will-change:transform}
@media(max-width:80rem),(max-height:54rem){.con3d .areas li{width:auto}.con3d .areas a{padding:0;border-radius:.7rem}.con3d .persona,.con3d .resumen{display:none}.con3d .placa{margin:0;padding:.3rem .5rem;font-size:.8125rem;gap:.25rem;border-radius:.55rem}.con3d .placa svg{width:14px;height:14px}.con3d .parati{top:-1.1rem;right:-.6rem;font-size:.75rem;padding-inline:.4rem}}
.charla{padding:0 1rem 1rem;display:grid;gap:.6rem}.caja{display:flex;gap:.5rem;align-items:end;background:var(--hoja);border:2px solid var(--c);border-radius:1rem;padding:.55rem;box-shadow:var(--sombra)}.caja:focus-within{box-shadow:0 0 0 2px var(--c),var(--sombra)}.caja button{background:var(--c);border-color:var(--c);color:var(--en)}.afuera{justify-self:start;font-size:.875rem;color:var(--suave);padding:.15rem .5rem}
.caja label{flex:1;min-width:0;padding-left:.45rem;font-size:.875rem;color:var(--suave)}.caja textarea{min-height:1.75rem;height:1.9rem;max-height:9rem;margin:0;padding:.1rem 0;border:0;background:none;resize:none;color:var(--tinta);font-size:1.0625rem}.caja textarea:focus{outline:0}
.fichas{display:flex;flex-wrap:wrap;gap:.45rem}.ficha{background:var(--hoja);color:var(--tinta);border-color:var(--linea);font-weight:500;font-size:.9375rem;line-height:1.25;text-align:left;padding:.45rem .8rem;border-radius:.9rem}.ficha:hover{border-color:var(--suave);opacity:1}.lado .fichas{margin-top:.6rem}
@media(max-width:64rem){.charla .fichas{flex-wrap:nowrap;overflow-x:auto;margin-inline:-1rem;padding-inline:1rem;scrollbar-width:none}.charla .ficha{white-space:nowrap}}
.conversacion{background:var(--hoja);border:1px solid var(--linea);border-radius:1rem;box-shadow:var(--sombra);overflow:hidden}.charla-tope{display:flex;flex-wrap:wrap;gap:.25rem 1rem;justify-content:space-between;align-items:center;padding:.35rem 1rem;border-bottom:1px solid var(--linea)}.charla-tope a{padding:.5rem 0;font-size:.9375rem}.conversacion ul{max-height:min(22rem,40vh);overflow:auto;padding:1rem;display:grid;gap:1.1rem}
.tarea{display:grid;gap:.5rem}.pide{justify-self:end;max-width:88%;background:var(--tenue);padding:.55rem .85rem;border-radius:1rem 1rem .25rem 1rem;overflow-wrap:anywhere}.dice{border-left:5px solid var(--c);padding:.1rem 0 .1rem .85rem;display:grid;gap:.5rem;max-width:40rem}.respuesta{white-space:pre-line;overflow-wrap:anywhere}.chica{font-size:.875rem}.sello{display:inline-flex;align-items:center;gap:.25rem;margin-right:.25rem;padding:.05rem .5rem;border-radius:1rem;background:var(--c);color:var(--en);font-weight:600}.sello svg{width:14px;height:14px}
.todas{margin-top:1.75rem;max-width:46rem}.todas .tarea{padding-top:1.25rem;border-top:1px solid var(--linea)}.todas .quitar{padding-bottom:.5rem;padding-left:1.05rem}.todas .pide{justify-self:start;background:none;padding:0;font-weight:700;max-width:none}
.puntos{animation:pulso 1.4s ease-in-out infinite}@keyframes pulso{50%{opacity:.45}}@media(prefers-reduced-motion:reduce){.puntos{animation:none}}
code{font:.9375rem ui-monospace,Consolas,monospace;overflow-wrap:anywhere}
.tarjetas{display:grid;gap:.75rem;margin-top:.9rem}.tarjeta{background:var(--hoja);border:1px solid var(--linea);border-radius:1rem;padding:.9rem;box-shadow:var(--sombra);overflow:hidden}.tarjeta>.marca-area{margin:-.9rem -.9rem .6rem;padding:.4rem .9rem}.tarjeta .renglon{margin-top:.35rem}.tarjeta .fila{margin-top:.8rem}.tarjeta .fila button,.tarjeta .fila .boton{padding-inline:.9rem}.mensaje summary{font-size:.9375rem;padding:.4rem 0 0}
.volver{display:inline-block;padding:.35rem 0;color:var(--suave)}.ficha-area{margin:.5rem 0 1rem;padding:1rem;border-radius:1rem;background:var(--c);color:var(--en);display:grid;gap:.6rem}.ficha-area .renglon{align-items:center}
.icono{display:grid;place-items:center;flex:none;width:2.25rem;height:2.25rem;border-radius:.65rem;color:var(--en);background:var(--c)}
.datos{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}.datos dt{font-size:.9375rem}.datos dd{font-size:1.35rem;font-weight:700}
.dia{background:var(--c);color:var(--en);border-radius:1rem;padding:.9rem}.dia ul{display:grid;gap:.4rem;margin-top:.7rem}.dia p{margin-top:.4rem}.dia a{display:flex;gap:.7rem;align-items:center;padding:.5rem;border-radius:.75rem;background:var(--hoja);color:var(--tinta);text-decoration:none;font-size:.9375rem;line-height:1.35}.dia a:hover span:last-child,.equipo a:hover strong{text-decoration:underline}
.equipo ul{margin-top:.6rem}.equipo li+li{border-top:1px solid var(--linea)}.equipo a{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.2rem .7rem;align-items:center;padding:.6rem 0;text-decoration:none;font-size:.9375rem;line-height:1.3}.hizo{display:block;color:var(--suave);font-size:.875rem;overflow-wrap:anywhere}
.rotulo{display:flex;align-items:center;gap:.7rem}.situacion{display:inline-block;padding:.05rem .55rem;border-radius:1rem;font-size:.8125rem;font-weight:600;color:var(--tinta);border:1px solid var(--suave)}.situacion[class*=" de-"]{background:var(--c);color:var(--en);border-color:var(--c)}
.acto{display:flex;gap:.8rem;align-items:flex-start}.frases{display:grid;gap:.6rem}
.pila-botones{display:grid;gap:.5rem;margin-top:.6rem}
.version .marca-area{color:var(--sobre);background:var(--boton)}.ficha-tipo{align-self:start;font-size:.8125rem;font-weight:600;padding:.1rem .55rem;border-radius:1rem;background:var(--tenue)}.ficha-tipo.importante{background:var(--alerta);color:var(--hoja)}.amplia{gap:1.25rem}.amplia p+p{margin-top:.6rem}article .pasos-lista{list-style:disc;margin:.6rem 0}
.fotos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.75rem;margin-top:.9rem}.fotos img{display:block;width:100%;height:auto;border:1px solid var(--linea);border-radius:.6rem;background:var(--tenue)}.fotos figcaption{margin-top:.35rem;font-size:.875rem}
.pasos-lista{list-style:decimal;padding-left:1.3rem;display:grid;gap:.4rem}
@media(min-width:64rem){.llena{height:100dvh;display:flex;flex-direction:column}.llena main{flex:1;min-height:36rem;display:flex;flex-direction:column}.edificio{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 23.5rem}
.sala{overflow:hidden}.cifra{position:absolute;z-index:2;left:.5rem;top:.25rem}.sala .escena{flex:1;min-height:0}.sala:not(.x) .escena{height:auto}.lado{overflow:auto;border-left:1px solid var(--linea);padding:1.25rem}.edificio:not(.con3d) .escena{padding-top:6rem;overflow:auto}
.charla{position:absolute;z-index:3;left:.5rem;bottom:0;width:min(34rem,calc(100% - 1rem))}.con3d .areas{position:absolute;inset:0;pointer-events:none}.con3d .areas a{pointer-events:auto}}
.lista{margin-top:1rem;border-bottom:1px solid var(--linea)}.lista>li{border-top:1px solid var(--linea);padding:1rem 0}
.renglon{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.1rem 1rem;text-decoration:none}.renglon strong{overflow-wrap:anywhere}.renglon>:nth-child(even){text-align:right}a.renglon:hover strong:first-child{text-decoration:underline}
.pendiente .fila{margin-top:.75rem}.cita{margin-top:.6rem;padding-left:.9rem;border-left:2px solid var(--linea);white-space:pre-line;overflow-wrap:anywhere}
.filtros{display:flex;flex-wrap:wrap;gap:.35rem 1.25rem;margin-top:1.25rem}.filtros a{padding:.5rem 0;color:var(--suave);text-decoration:none;border-bottom:2px solid transparent}.filtros a[aria-current]{color:var(--tinta);font-weight:600;border-color:var(--c)}
.cabeza{display:flex;flex-wrap:wrap;gap:1rem;justify-content:space-between;align-items:end;margin-top:2rem}
.banda{padding:1.4rem 1.5rem;border-radius:1.2rem;background:var(--c);color:var(--en);align-items:center;margin-top:1.5rem}.banda .suave,.banda .alerta{color:inherit}.banda h1+p{margin-top:.5rem;font-size:1.0625rem}.banda .boton{background:var(--en);border-color:var(--en);color:var(--c)}
table{width:100%;border-collapse:collapse;margin-top:1rem}th{text-align:left;font-weight:400;color:var(--suave);font-size:.9375rem}th,td{padding:.6rem .5rem .6rem 0;border-bottom:1px solid var(--linea);vertical-align:top}td.n,th.n{text-align:right;padding-right:0;padding-left:.5rem;font-variant-numeric:tabular-nums}td.n,.movimientos td:first-child{white-space:nowrap}td{overflow-wrap:anywhere}@media(max-width:30rem){table{font-size:.9375rem}}
.totales{margin:1rem 0 0 auto;max-width:20rem}.totales div{display:flex;justify-content:space-between;gap:1rem;padding:.25rem 0;font-variant-numeric:tabular-nums}.totales .grande{font-size:1.25rem;font-weight:600;border-top:1px solid var(--tinta);margin-top:.35rem;padding-top:.5rem}
.linea{display:grid;gap:.5rem;grid-template-columns:minmax(0,1fr) minmax(0,1fr);padding:.75rem 0;border-top:1px solid var(--linea)}.linea label:first-child{grid-column:1/-1}
@media(min-width:40rem){.linea{grid-template-columns:minmax(0,1fr) 7rem 9rem}.linea label:first-child{grid-column:auto}}
details summary{cursor:pointer;padding:.6rem 0;text-decoration:underline;text-underline-offset:.2em}details>div{padding-bottom:1rem}
.cifras{display:flex;flex-wrap:wrap;gap:1rem 2.75rem;margin-top:1.75rem}.cifras dt{color:var(--suave)}.cifras dd{font-size:1.5rem;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.grafica{margin-top:2rem}.plano{position:relative;height:13rem;margin-top:.75rem}.plano svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.plano .tope-y,.plano .base-y{position:absolute;left:0;font-size:.875rem;color:var(--suave);background:var(--papel);padding-right:.4rem;transform:translateY(-50%)}
.guia{position:absolute;top:0;bottom:0;width:1px;background:var(--suave);pointer-events:none}.globo{position:absolute;top:-.5rem;transform:translate(-50%,-100%);padding:.3rem .6rem;border-radius:.35rem;background:var(--tinta);color:var(--papel);font-size:.9375rem;white-space:nowrap;pointer-events:none}
.eje{display:flex;justify-content:space-between;color:var(--suave);font-size:.875rem;margin-top:.4rem}
.frase{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1rem;align-items:center}
.nora{padding-top:2.5rem}.paso{max-width:34rem;margin-top:2rem}.paso+.paso{margin-top:2.25rem}.conpasos .paso{margin-top:2rem}.pasos-pie{margin-top:1.5rem}
@media print{.tope,.ejemplo,.noimprime{display:none!important}body{background:#fff;color:#000;font-size:11pt}}
.papel{max-width:46rem;margin-top:2rem}.papel header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:1.5rem;margin-bottom:2rem}.papel header>:last-child{text-align:right}
@media(prefers-reduced-motion:no-preference){.boton,button{transition:opacity .15s}}
`;
