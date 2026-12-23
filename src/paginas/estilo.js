export const ESTILO = `
:root{color-scheme:light dark;--papel:#f4f6f5;--hoja:#ffffff;--tinta:#15211d;--suave:#56635e;--linea:#dde4e1;--marca:#c93f1c;--boton:#15211d;--sobre:#ffffff;--alerta:#b3261e;--bien:#1f6b47;--tenue:#e8eeeb;--sombra:0 1px 2px #15211d14,0 6px 20px #15211d12;--facturas:#2563b8;--cobros:#c2402a;--pagos:#1c7a50;--cuentas:#8f6100;--flujo:#6a4fc0;--nora:#c93f1c}
@media(prefers-color-scheme:dark){:root{--papel:#131917;--hoja:#1d2522;--tinta:#eef3f1;--suave:#a9b6b1;--linea:#33403b;--marca:#ff8a66;--boton:#eef3f1;--sobre:#131917;--alerta:#ff9b8c;--bien:#8fd4ae;--tenue:#26302c;--sombra:0 1px 2px #0006,0 6px 20px #0005;--facturas:#8ab6f5;--cobros:#ff9c88;--pagos:#7fd3a8;--cuentas:#eec066;--flujo:#bdaaf7;--nora:#ff8a66}}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--papel);color:var(--tinta);font:1.0625rem/1.5 Figtree,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-text-size-adjust:100%}
a{color:inherit;text-underline-offset:.2em}h1,h2,h3,p,ul,ol,dl,dd,figure,fieldset{margin:0;padding:0}fieldset{border:0;min-width:0}legend{padding:0}ul,ol{list-style:none}
h1{font-size:clamp(1.9rem,5vw,2.6rem);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}h2{font-size:1.35rem;line-height:1.25;letter-spacing:-.01em}h3{font-size:1.0625rem}
.saltar{position:absolute;left:-99rem}.saltar:focus{left:1rem;top:.5rem;z-index:9;background:var(--hoja);padding:.5rem 1rem}
.ancho{width:min(100% - 2rem,68rem);margin-inline:auto}
.tope{background:var(--hoja);border-bottom:1px solid var(--linea)}.tope .ancho{display:flex;flex-wrap:wrap;align-items:center;gap:0 1.5rem;padding-block:.5rem}
.tope strong{font-weight:700;overflow-wrap:anywhere;margin-right:auto}.tope nav{display:flex;gap:.15rem}
.tope nav a{display:flex;align-items:center;min-height:2.75rem;padding:0 .9rem;text-decoration:none;color:var(--suave);font-weight:600;border-radius:.7rem;white-space:nowrap}.tope nav a:hover{color:var(--tinta)}.tope nav a[aria-current]{color:var(--sobre);background:var(--boton)}
.tope form button{background:none;border:0;color:var(--suave);padding:.6rem 0;font-weight:500;text-decoration:underline;text-underline-offset:.2em}
@media(min-width:56rem){.tope strong{margin-right:1rem}.tope form{margin-left:auto}}
@media(max-width:56rem){.tope nav{order:3;width:calc(100% + 1rem);margin-inline:-.5rem;justify-content:space-between}.tope nav a{padding:0 .55rem;font-size:.9375rem}}
.ejemplo{background:var(--tenue)}.ejemplo .ancho{display:flex;flex-wrap:wrap;gap:.25rem 1rem;padding-block:.6rem;align-items:center}
.aviso{margin-top:1.25rem;padding:.8rem 1rem;border-radius:.7rem;background:var(--hoja);border:1px solid var(--bien)}.aviso.mal{border-color:var(--alerta)}
main{padding-block:0 4rem}section{margin-top:3rem}.suave{color:var(--suave)}.num{font-variant-numeric:tabular-nums}.alerta{color:var(--alerta)}
.corta{max-width:38rem}.pila>*+*{margin-top:.75rem}
button,.boton{display:inline-flex;align-items:center;justify-content:center;min-height:2.75rem;padding:.55rem 1.15rem;font:inherit;font-weight:600;text-decoration:none;color:var(--sobre);background:var(--boton);border:1px solid var(--boton);border-radius:.7rem;cursor:pointer}
button.claro,.boton.claro{background:transparent;color:var(--tinta);border-color:var(--suave)}button.texto{background:none;border:0;color:var(--tinta);padding-inline:0;text-decoration:underline;text-underline-offset:.2em;font-weight:400}
button:hover,.boton:hover{opacity:.86}button:disabled{opacity:.5;cursor:default}:focus-visible{outline:3px solid var(--marca);outline-offset:2px}
.fila{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}.fila form{display:contents}
label,.etiqueta{display:block;font-weight:600}label small,.etiqueta small{display:block;font-weight:400;color:var(--suave);font-size:.9375rem}
input,select,textarea{display:block;width:100%;min-height:2.75rem;margin-top:.3rem;padding:.55rem .7rem;font:inherit;font-weight:400;color:inherit;background:var(--hoja);border:1px solid #7d8a85;border-radius:.7rem}
textarea{min-height:13rem;resize:vertical}input[type=radio]{width:1.25rem;min-height:1.25rem;height:1.25rem;margin:.15rem 0 0;flex:none;accent-color:var(--marca)}
.campos{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));align-items:end}
.opcion{display:flex;gap:.7rem;padding:.7rem 0;border-top:1px solid var(--linea);font-weight:600;cursor:pointer}.opcion span span{display:block;font-weight:400;color:var(--suave)}
@media(min-width:56rem){.dos{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:4rem;align-items:start}.dos>section{margin-top:3rem}}
.de-facturas{--c:var(--facturas)}.de-cobros{--c:var(--cobros)}.de-pagos{--c:var(--pagos)}.de-cuentas{--c:var(--cuentas)}.de-flujo{--c:var(--flujo)}.de-nora{--c:var(--nora)}
.llena main{width:100%;padding:0}.llena .tope .ancho,.llena .ejemplo .ancho{width:calc(100% - 2rem)}.llena .aviso{margin:.75rem 1rem 0}
.sala{margin:0;position:relative;display:flex;flex-direction:column;min-width:0}.lado{padding:1rem}.lado h2{display:flex;gap:.5rem;align-items:center}.lado h3{margin-top:1.4rem}
.cifra{padding:1rem 1rem 0}.cifra h1{font-size:clamp(1.6rem,3.2vw,2.3rem);font-weight:700}.cifra h1 span{font-weight:500}.cifra a{display:inline-block;padding:.15rem 0}
.cuenta,.parati{background:var(--alerta);color:var(--hoja);border-radius:9rem;padding:.05rem .55rem;font-size:.8125rem;line-height:1.45;font-weight:700;white-space:nowrap}
.escena{position:relative;min-width:0}.escena canvas{display:block;width:100%;height:100%;touch-action:pan-y}
.areas{display:grid;gap:.6rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,13rem),1fr));padding:1rem}
.areas a{position:relative;display:block;padding:.6rem .75rem .65rem;text-decoration:none;background:var(--hoja);border:1px solid var(--linea);border-radius:.9rem;box-shadow:var(--sombra);line-height:1.3}.areas a:hover,.areas a[aria-current]{border-color:var(--c)}.areas a[aria-current]{box-shadow:0 0 0 1px var(--c),var(--sombra)}
.placa,.marca-area{display:inline-flex;align-items:center;gap:.35rem;color:var(--c);font-weight:700;font-size:.9375rem}.placa svg,.marca-area svg{flex:none}.areas .parati{position:absolute;top:-.55rem;right:.6rem}
.persona{display:flex;align-items:center;gap:.5rem;justify-content:space-between;margin-top:.2rem;font-size:.9375rem}.persona strong{font-weight:600}.resumen{display:block;font-size:.875rem;color:var(--suave)}.resumen.alerta{color:var(--alerta)}
.estado{display:inline-flex;align-items:center;gap:.3rem;font-size:.8125rem;color:var(--suave);white-space:nowrap}.estado:before{content:"";width:.5rem;height:.5rem;border-radius:50%;background:#94a19c}.estado.atencion:before{background:var(--alerta)}.estado.trabajo:before{background:var(--bien)}
.con3d .escena{height:min(28rem,84vw)}.con3d .areas{display:block;padding:0}.con3d .areas li{position:absolute;left:0;top:0;width:11.5rem;will-change:transform}
@media(max-width:80rem),(max-height:54rem){.con3d .areas li{width:auto}.con3d .areas a{padding:.35rem .55rem;border-radius:.7rem}.con3d .persona,.con3d .resumen{display:none}.con3d .placa{font-size:.8125rem;gap:.25rem}.con3d .placa svg{width:14px;height:14px}.con3d .parati{top:-.7rem;right:-.3rem;font-size:.75rem;padding-inline:.4rem}}
.charla{padding:0 1rem 1rem;display:grid;gap:.6rem}.caja{display:flex;gap:.5rem;align-items:end;background:var(--hoja);border:1px solid var(--linea);border-radius:1rem;padding:.55rem;box-shadow:var(--sombra)}.caja:focus-within{border-color:var(--marca)}
.caja label{flex:1;min-width:0;padding-left:.45rem;font-size:.875rem;color:var(--suave)}.caja textarea{min-height:1.75rem;height:1.9rem;max-height:9rem;margin:0;padding:.1rem 0;border:0;background:none;resize:none;color:var(--tinta);font-size:1.0625rem}.caja textarea:focus{outline:0}
.fichas{display:flex;flex-wrap:wrap;gap:.45rem}.ficha{background:var(--hoja);color:var(--tinta);border-color:var(--linea);font-weight:500;font-size:.9375rem;line-height:1.25;text-align:left;padding:.45rem .8rem;border-radius:.9rem}.ficha:hover{border-color:var(--suave);opacity:1}.lado .fichas{margin-top:.6rem}
@media(max-width:64rem){.charla .fichas{flex-wrap:nowrap;overflow-x:auto;margin-inline:-1rem;padding-inline:1rem;scrollbar-width:none}.charla .ficha{white-space:nowrap}}
.conversacion{background:var(--hoja);border:1px solid var(--linea);border-radius:1rem;box-shadow:var(--sombra);overflow:hidden}.charla-tope{display:flex;flex-wrap:wrap;gap:.25rem 1rem;justify-content:space-between;align-items:center;padding:.35rem 1rem;border-bottom:1px solid var(--linea)}.charla-tope a{padding:.5rem 0;font-size:.9375rem}.conversacion ul{max-height:min(22rem,40vh);overflow:auto;padding:1rem;display:grid;gap:1.1rem}
.tarea{display:grid;gap:.5rem}.pide{justify-self:end;max-width:88%;background:var(--tenue);padding:.55rem .85rem;border-radius:1rem 1rem .25rem 1rem;overflow-wrap:anywhere}.dice{border-left:3px solid var(--c);padding:.1rem 0 .1rem .85rem;display:grid;gap:.5rem;max-width:40rem}.respuesta{white-space:pre-line;overflow-wrap:anywhere}.chica{font-size:.875rem}
.todas{margin-top:1.75rem;max-width:46rem}.todas .tarea{padding-top:1.25rem;border-top:1px solid var(--linea)}.todas .quitar{padding-bottom:.5rem;padding-left:1.05rem}.todas .pide{justify-self:start;background:none;padding:0;font-weight:700;max-width:none}
.puntos{animation:pulso 1.4s ease-in-out infinite}@keyframes pulso{50%{opacity:.45}}@media(prefers-reduced-motion:reduce){.puntos{animation:none}}
code{font:.9375rem ui-monospace,Consolas,monospace;overflow-wrap:anywhere}
.tarjetas{display:grid;gap:.75rem;margin-top:.9rem}.tarjeta{background:var(--hoja);border:1px solid var(--linea);border-radius:1rem;padding:.9rem;box-shadow:var(--sombra)}.tarjeta .renglon{margin-top:.35rem}.tarjeta .fila{margin-top:.8rem}.tarjeta .fila button,.tarjeta .fila .boton{padding-inline:.9rem}.mensaje summary{font-size:.9375rem;padding:.4rem 0 0}
.volver{display:inline-block;padding:.35rem 0;color:var(--suave)}.ficha-area{display:flex;gap:.8rem;align-items:center;margin:.5rem 0 .9rem}.icono{display:grid;place-items:center;width:3rem;height:3rem;border-radius:.9rem;color:var(--c);background:color-mix(in srgb,var(--c) 14%,var(--hoja))}.icono svg{width:24px;height:24px}
.datos{display:grid;grid-template-columns:1fr 1fr;gap:.6rem;margin:1rem 0}.datos dt{color:var(--suave);font-size:.9375rem}.datos dd{font-size:1.35rem;font-weight:700}.pila-botones{display:grid;gap:.5rem}
.version{margin-top:1.25rem}.ficha-tipo{align-self:start;font-size:.8125rem;font-weight:600;padding:.1rem .55rem;border-radius:1rem;background:var(--tenue)}.ficha-tipo.importante{background:var(--alerta);color:var(--hoja)}.amplia{gap:1.25rem}.amplia p+p{margin-top:.6rem}article .pasos-lista{list-style:disc;margin:.6rem 0}
.pasos-lista{list-style:decimal;padding-left:1.3rem;display:grid;gap:.4rem}
@media(min-width:64rem){.llena{height:100dvh;display:flex;flex-direction:column}.llena main{flex:1;min-height:36rem;display:flex;flex-direction:column}.edificio{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 23.5rem}
.sala{overflow:hidden}.cifra{position:absolute;z-index:2;left:.5rem;top:.25rem}.sala .escena{flex:1;min-height:0}.sala:not(.x) .escena{height:auto}.lado{overflow:auto;border-left:1px solid var(--linea);background:color-mix(in srgb,var(--hoja) 55%,var(--papel));padding:1.25rem}.edificio:not(.con3d) .escena{padding-top:6rem;overflow:auto}
.charla{position:absolute;z-index:3;left:.5rem;bottom:0;width:min(34rem,calc(100% - 1rem))}.con3d .areas{position:absolute;inset:0;pointer-events:none}.con3d .areas a{pointer-events:auto}}
.lista{margin-top:1rem;border-bottom:1px solid var(--linea)}.lista>li{border-top:1px solid var(--linea);padding:1rem 0}
.renglon{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.1rem 1rem;text-decoration:none}.renglon strong{overflow-wrap:anywhere}.renglon>:nth-child(even){text-align:right}a.renglon:hover strong:first-child{text-decoration:underline}
.pendiente .fila{margin-top:.75rem}.cita{margin-top:.6rem;padding-left:.9rem;border-left:2px solid var(--linea);white-space:pre-line;overflow-wrap:anywhere}
.filtros{display:flex;flex-wrap:wrap;gap:.35rem 1.25rem;margin-top:1.25rem}.filtros a{padding:.5rem 0;color:var(--suave);text-decoration:none;border-bottom:2px solid transparent}.filtros a[aria-current]{color:var(--tinta);border-color:var(--marca)}
.cabeza{display:flex;flex-wrap:wrap;gap:1rem;justify-content:space-between;align-items:end;margin-top:2rem}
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
