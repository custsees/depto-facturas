export const ESTILO = `
:root{color-scheme:light dark;--papel:#f3f0e9;--hoja:#fffdf8;--tinta:#1a1b18;--suave:#5d5a51;--linea:#d8d1c2;--marca:#b8431a;--boton:#1a1b18;--sobre:#fffdf8;--alerta:#a3281c;--bien:#2f6847;--tenue:#e9e3d6}
@media(prefers-color-scheme:dark){:root{--papel:#171815;--hoja:#20211e;--tinta:#f3f0e9;--suave:#b9b5aa;--linea:#3b3c36;--marca:#ff8a54;--boton:#f3f0e9;--sobre:#171815;--alerta:#ff9b8c;--bien:#93cfa9;--tenue:#2b2d28}}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--papel);color:var(--tinta);font:1.0625rem/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-text-size-adjust:100%}
a{color:inherit;text-underline-offset:.2em}h1,h2,h3,p,ul,ol,dl,dd,figure,fieldset{margin:0;padding:0}fieldset{border:0;min-width:0}legend{padding:0}ul,ol{list-style:none}
h1{font-size:clamp(1.9rem,5vw,2.6rem);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}h2{font-size:1.35rem;line-height:1.25;letter-spacing:-.01em}h3{font-size:1.0625rem}
h1 em,.serif{font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-style:italic;letter-spacing:-.01em}
.saltar{position:absolute;left:-99rem}.saltar:focus{left:1rem;top:.5rem;z-index:9;background:var(--hoja);padding:.5rem 1rem}
.ancho{width:min(100% - 2rem,68rem);margin-inline:auto}
.tope{border-bottom:1px solid var(--linea)}.tope .ancho{display:flex;flex-wrap:wrap;align-items:center;gap:0 1.5rem;padding-block:.35rem}
.tope strong{font-weight:600;margin-right:auto;padding-block:.6rem;overflow-wrap:anywhere}.tope nav{display:flex;gap:1.25rem}
.tope nav a{padding:.6rem 0;text-decoration:none;color:var(--suave);border-bottom:2px solid transparent;white-space:nowrap}.tope nav a[aria-current]{color:var(--tinta);border-color:var(--marca)}
.tope form button{background:none;border:0;color:var(--suave);padding:.6rem 0;font-weight:400;text-decoration:underline;text-underline-offset:.2em}
@media(max-width:44rem){.tope nav{order:3;width:100%;justify-content:space-between}}
.ejemplo{background:var(--tenue)}.ejemplo .ancho{display:flex;flex-wrap:wrap;gap:.25rem 1rem;padding-block:.6rem;align-items:center}
.aviso{margin-top:1.25rem;padding:.8rem 1rem;border-radius:.5rem;background:var(--hoja);border:1px solid var(--bien)}.aviso.mal{border-color:var(--alerta)}
main{padding-block:0 4rem}section{margin-top:3rem}.suave{color:var(--suave)}.num{font-variant-numeric:tabular-nums}.alerta{color:var(--alerta)}
.corta{max-width:38rem}.pila>*+*{margin-top:.75rem}
button,.boton{display:inline-flex;align-items:center;justify-content:center;min-height:2.75rem;padding:.55rem 1.15rem;font:inherit;font-weight:600;text-decoration:none;color:var(--sobre);background:var(--boton);border:1px solid var(--boton);border-radius:.5rem;cursor:pointer}
button.claro,.boton.claro{background:transparent;color:var(--tinta);border-color:var(--suave)}button.texto{background:none;border:0;color:var(--tinta);padding-inline:0;text-decoration:underline;text-underline-offset:.2em;font-weight:400}
button:hover,.boton:hover{opacity:.86}button:disabled{opacity:.5;cursor:default}:focus-visible{outline:3px solid var(--marca);outline-offset:2px}
.fila{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}.fila form{display:contents}
label,.etiqueta{display:block;font-weight:600}label small,.etiqueta small{display:block;font-weight:400;color:var(--suave);font-size:.9375rem}
input,select,textarea{display:block;width:100%;min-height:2.75rem;margin-top:.3rem;padding:.55rem .7rem;font:inherit;font-weight:400;color:inherit;background:var(--hoja);border:1px solid #8c877a;border-radius:.5rem}
textarea{min-height:13rem;resize:vertical}input[type=radio]{width:1.25rem;min-height:1.25rem;height:1.25rem;margin:.15rem 0 0;flex:none;accent-color:var(--marca)}
.campos{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));align-items:end}
.opcion{display:flex;gap:.7rem;padding:.7rem 0;border-top:1px solid var(--linea);font-weight:600;cursor:pointer}.opcion span span{display:block;font-weight:400;color:var(--suave)}
.portada{display:grid;gap:1rem;align-items:center;margin-top:0;padding-top:2rem}
.portada h1{font-size:clamp(3rem,9vw,5rem);line-height:1;letter-spacing:-.04em}.portada h1 em{display:block;font-size:.55em;line-height:1.1;letter-spacing:-.01em;margin-bottom:.1em}
.portada p{font-size:1.15rem;margin-top:1rem;max-width:26rem}.acciones{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;margin-top:1.5rem;max-width:27rem}.acciones .boton{text-align:center;line-height:1.2}
.escena{position:relative;aspect-ratio:1.18;min-width:0}.escena canvas{-webkit-mask:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent),linear-gradient(transparent,#000 6%,#000 92%,transparent);-webkit-mask-composite:source-in;mask:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent) intersect,linear-gradient(transparent,#000 6%,#000 92%,transparent);display:block;width:100%;height:100%;touch-action:pan-y}.oficina figcaption{display:flex;flex-wrap:wrap;gap:.25rem 1rem;align-items:center;justify-content:center;min-height:2.75rem}
.puertas{display:flex;flex-wrap:wrap;gap:.4rem;justify-content:center}.puertas button{min-height:2.75rem;padding:.3rem .8rem;font-weight:400;font-size:.9375rem}.puertas button[aria-pressed=true]{background:var(--boton);color:var(--sobre)}
@media(min-width:56rem){.portada{grid-template-columns:minmax(0,5fr) minmax(0,7fr)}.dos{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:4rem;align-items:start}.dos>section{margin-top:3rem}}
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
