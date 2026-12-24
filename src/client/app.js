// Small helpers for the pages. Every page also works without this file.
const todos = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

// Time zone of this computer, as a first suggestion.
const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
if (zona) {
  for (const campo of todos("[data-zona]")) campo.value = zona;
  for (const lista of todos("select[data-detectar]")) {
    if (![...lista.options].some((o) => o.value === zona)) lista.add(new Option(zona.replaceAll("_", " "), zona));
    lista.value = zona;
    lista.closest("[data-paso]")?.setAttribute("data-recomendado", zona);
  }
}

// A second click on a slow connection must not send the form twice.
addEventListener("submit", (evento) => {
  const boton = evento.submitter;
  setTimeout(() => {
    if (!boton) return;
    boton.disabled = true;
    if (boton.dataset.espera) boton.textContent = boton.dataset.espera;
  });
});
addEventListener("pageshow", (evento) => {
  if (evento.persisted) for (const boton of todos("button:disabled")) boton.disabled = false;
});

async function copiar(boton) {
  const original = boton.textContent;
  try {
    await navigator.clipboard.writeText(boton.dataset.copiar);
  } catch {
    const area = Object.assign(document.createElement("textarea"), { value: boton.dataset.copiar });
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    boton.focus();
  }
  boton.textContent = boton.dataset.listo;
  setTimeout(() => (boton.textContent = original), 2000);
}
document.querySelector("main").addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-copiar]");
  if (boton) copiar(boton);
});

for (const boton of todos("[data-imprimir]")) {
  boton.hidden = false;
  boton.addEventListener("click", () => {
    // Some apps ignore the order to print and say nothing. Then the person gets the file instead.
    let abrio = false;
    addEventListener("beforeprint", () => (abrio = true), { once: true });
    window.print?.();
    setTimeout(() => abrio || document.querySelector("[data-pdf]")?.click(), 1000);
  });
}

// Nora's questions, one at a time.
for (const forma of todos("[data-pasos]")) {
  const pasos = todos("[data-paso]", forma);
  const cuentas = JSON.parse(forma.dataset.pasos);
  const parte = (nombre) => forma.querySelector(`[data-${nombre}]`);
  const [cuenta, antes, despues, fin, nose] = ["cuenta", "antes", "despues", "fin", "nose"].map(parte);
  let actual = 0;
  const mostrar = (n, enfocar = true) => {
    actual = n;
    pasos.forEach((paso, i) => (paso.hidden = i !== n));
    const ultimo = n === pasos.length - 1;
    cuenta.textContent = cuentas[n];
    cuenta.hidden = nose.hidden = false;
    antes.hidden = n === 0;
    despues.hidden = ultimo;
    fin.hidden = !ultimo;
    if (enfocar) pasos[n].querySelector("input:checked, input, select").focus();
  };
  const avanzar = () => {
    const malo = todos("input, select", pasos[actual]).find((campo) => !campo.reportValidity());
    if (!malo) mostrar(actual + 1);
  };
  antes.addEventListener("click", () => mostrar(actual - 1));
  despues.addEventListener("click", avanzar);
  nose.addEventListener("click", () => {
    const valor = pasos[actual].dataset.recomendado;
    const opcion = pasos[actual].querySelector(`input[type=radio][value="${valor}"]`);
    if (opcion) opcion.checked = true;
    else pasos[actual].querySelector("input, select").value = valor;
    if (actual < pasos.length - 1) mostrar(actual + 1);
    else fin.focus();
  });
  forma.addEventListener("keydown", (evento) => {
    if (evento.key !== "Enter" || evento.target.matches("button") || actual === pasos.length - 1) return;
    evento.preventDefault();
    avanzar();
  });
  forma.classList.add("conpasos");
  mostrar(0, false);
}

// Invoice lines and a running total. The site calculates the real one again when it saves.
for (const grupo of todos("[data-lineas]")) {
  const forma = grupo.closest("form");
  const total = forma.querySelector("[data-total]");
  const agregar = grupo.querySelector("[data-agregar]");
  const centavos = (texto) => {
    const limpio = texto.trim().replace(/^\$\s*/, "");
    return /^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(limpio) ? Math.round(Number(limpio.replaceAll(",", "")) * 100) : 0;
  };
  const dinero = new Intl.NumberFormat(total.dataset.total === "en" ? "en-US" : "es-US", { style: "currency", currency: "USD" });
  const sumar = () => {
    const campo = (linea, nombre) => centavos(linea.querySelector(`[name=${nombre}]`).value);
    const subtotal = todos("[data-linea]", grupo).reduce((s, l) => s + Math.round((campo(l, "cantidad") * campo(l, "precio")) / 100), 0);
    const impuesto = Math.round((subtotal * centavos(forma.elements.impuesto.value)) / 10_000);
    const suma = subtotal + impuesto;
    total.querySelector("strong").textContent = dinero.format(suma / 100);
    const escrito = forma.elements.deposito.value.trim();
    const parte = /^(\d{1,3}(?:\.\d{1,2})?)\s*%$/.exec(escrito);
    const pedido = parte ? Math.round((suma * Number(parte[1])) / 100) : centavos(escrito);
    const deposito = total.querySelector("[data-deposito]");
    deposito.hidden = !pedido || pedido > suma;
    deposito.querySelector("strong").textContent = dinero.format(pedido / 100);
  };
  agregar.hidden = total.hidden = false;
  const otraLinea = () => {
    const nueva = grupo.querySelector("[data-linea]").cloneNode(true);
    for (const campo of todos("input", nueva)) {
      campo.value = campo.name === "cantidad" ? "1" : "";
      campo.required = false;
    }
    agregar.before(nueva);
    return nueva;
  };
  agregar.addEventListener("click", () => otraLinea().querySelector("input").focus());
  // Tapping a service fills the first empty line with its price, and its name in the customer's language.
  const servicios = grupo.querySelector("[data-servicios]");
  if (servicios) {
    servicios.hidden = false;
    servicios.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-precio]");
      if (!boton) return;
      const cliente = forma.elements.cliente.value.trim().toLowerCase();
      const conocido = todos("#clientes option").find((o) => o.value.toLowerCase() === cliente);
      const idioma = forma.elements.idioma.value || conocido?.dataset.idioma || document.documentElement.lang;
      const campo = (linea, nombre) => linea.querySelector(`[name=${nombre}]`);
      const linea = todos("[data-linea]", grupo).find((l) => !campo(l, "descripcion").value.trim() && !campo(l, "precio").value.trim()) ?? otraLinea();
      campo(linea, "descripcion").value = boton.dataset[idioma === "en" ? "en" : "es"];
      campo(linea, "precio").value = boton.dataset.precio;
      sumar();
    });
  }
  forma.addEventListener("input", sumar);
  sumar();
}

// A list that takes the person to their choice, without a second button.
for (const lista of todos("select[data-mandar]")) {
  lista.form.querySelector("button").hidden = true;
  lista.addEventListener("change", () => lista.form.requestSubmit());
}

// A photo from a phone is far too large to send, so the browser makes it small first.
const MAX_SEGUNDOS = 120;
const ANCHO_LOGO = 480;
const ALTO_LOGO = 240;
const leerComo = (archivo) =>
  new Promise((listo, mal) => {
    const lector = new FileReader();
    lector.onload = () => listo(lector.result);
    lector.onerror = mal;
    lector.readAsDataURL(archivo);
  });
// Leaves the field with a smaller JPEG of the picture. If the browser can't open it, the site checks the original.
async function achicar(campo, ancho, alto, calidad) {
  const [archivo] = campo.files;
  try {
    const imagen = new Image();
    imagen.src = await leerComo(archivo);
    await imagen.decode();
    const escala = Math.min(1, ancho / imagen.width, alto / imagen.height);
    const lienzo = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(imagen.width * escala)), height: Math.max(1, Math.round(imagen.height * escala)) });
    const pincel = lienzo.getContext("2d");
    // JPEG has no transparency. On white, a logo also fits in the PDF file.
    pincel.fillStyle = "#fff";
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.imageSmoothingQuality = "high";
    pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const hecho = await new Promise((listo) => lienzo.toBlob(listo, "image/jpeg", calidad));
    const caja = new DataTransfer();
    caja.items.add(new File([hecho], "imagen.jpg", { type: "image/jpeg" }));
    campo.files = caja.files;
  } catch (error) {
    console.warn("La imagen se manda como está:", error?.message);
  }
}
for (const campo of todos("[data-logo]")) {
  campo.addEventListener("change", async () => {
    if (!campo.files.length) return;
    const boton = campo.form.querySelector("button");
    boton.disabled = true;
    await achicar(campo, ANCHO_LOGO, ALTO_LOGO, 0.92);
    boton.disabled = false;
  });
}

// The amount of each day, with a mouse, a finger or the arrow keys.
function prepararGrafica(plano) {
  if (plano.querySelector(".guia")) return;
  const dias = JSON.parse(plano.dataset.grafica);
  const guia = Object.assign(document.createElement("i"), { className: "guia", hidden: true });
  const globo = Object.assign(document.createElement("span"), { className: "globo num", hidden: true });
  globo.setAttribute("role", "status");
  plano.append(guia, globo);
  plano.tabIndex = 0;
  let actual = 0;
  const mostrar = (i) => {
    actual = Math.max(0, Math.min(dias.length - 1, i));
    const x = ((actual + 0.5) / dias.length) * 100;
    guia.hidden = globo.hidden = false;
    guia.style.left = `${x}%`;
    globo.textContent = `${dias[actual][0]}: ${dias[actual][1]}`;
    const medio = (globo.offsetWidth / 2 / plano.offsetWidth) * 100;
    globo.style.left = `${Math.max(medio, Math.min(100 - medio, x))}%`;
  };
  const ocultar = () => (guia.hidden = globo.hidden = true);
  plano.addEventListener("pointermove", (e) => {
    const marco = plano.getBoundingClientRect();
    mostrar(Math.floor(((e.clientX - marco.left) / marco.width) * dias.length));
  });
  plano.addEventListener("pointerleave", ocultar);
  plano.addEventListener("focus", () => plano.matches(":focus-visible") && mostrar(actual));
  plano.addEventListener("blur", ocultar);
  plano.addEventListener("keydown", (e) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (paso) {
      e.preventDefault();
      mostrar(actual + paso);
    }
  });
}
todos("[data-grafica]").forEach(prepararGrafica);

// The office changes in place: asking, approving or opening a desk brings the new page and swaps its parts.
// Without this, every form and link still works as a normal page.
for (const edificio of todos("[data-oficina]")) {
  const PARTES = ["cifra", "areas", "corrientes", "charla", "lado", "pizarra"];
  const quieta = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // On a phone the answer or the desk can be off screen.
  const angosta = matchMedia("(max-width: 64rem)");
  const acercar = (id) => angosta.matches && document.getElementById(id).scrollIntoView({ behavior: quieta ? "auto" : "smooth", block: id === "charla" ? "nearest" : "start" });
  let escena = null;
  let ocupada = false;
  // The conversation as it was, in case the question can't be sent.
  let previa = null;
  // A normal visit, for whatever can't be swapped here.
  const visitar = (ruta) => {
    const enlace = Object.assign(document.createElement("a"), { href: ruta });
    edificio.append(enlace);
    enlace.click();
  };
  const alFinal = () => {
    const lista = edificio.querySelector("[data-charla]");
    if (lista) lista.scrollTop = lista.lastElementChild.offsetTop - lista.offsetTop - 12;
  };

  async function traer(ruta, opciones) {
    const r = await fetch(ruta, opciones);
    const { pathname, search, hash } = new URL(r.url, location.href);
    const pagina = new DOMParser().parseFromString(await r.text(), "text/html");
    const nueva = pagina.querySelector("[data-oficina]");
    if (!nueva) {
      // An approved reminder, for example, continues on its invoice.
      if (r.redirected || !opciones) return visitar(pathname + search + hash);
      const problema = pagina.querySelector(".aviso.mal");
      if (problema) {
        previa?.();
        return avisar(problema);
      }
      return visitar("/");
    }
    for (const id of PARTES) document.getElementById(id).replaceWith(pagina.getElementById(id));
    avisar(pagina.querySelector(".aviso"));
    escena?.actualizar(JSON.parse(nueva.dataset.oficina));
    history.pushState(null, "", pathname + search);
    preparar();
  }
  function avisar(aviso) {
    for (const viejo of todos("main > .aviso")) viejo.remove();
    if (aviso) edificio.before(aviso);
  }
  async function hacer(ruta, opciones) {
    if (ocupada) return;
    ocupada = true;
    try {
      await traer(ruta, opciones);
    } catch (error) {
      console.warn("Se abre la página completa:", error.message);
      visitar("/");
    } finally {
      ocupada = false;
      previa = null;
      escena?.pensar(false);
    }
  }

  edificio.addEventListener("click", (evento) => {
    const enlace = evento.target.closest("a[data-suave]");
    if (!enlace || evento.metaKey || evento.ctrlKey || evento.shiftKey) return;
    evento.preventDefault();
    const aLado = enlace.closest("#areas, #cifra, #pizarra");
    hacer(enlace.getAttribute("href")).then(() => aLado && acercar("lado"));
  });
  // The money of every area, big. It grows out of the board or the button that opened it.
  function abrirPizarra(vista, desde) {
    const pizarra = document.getElementById("pizarra");
    if (pizarra.open) return;
    pizarra.dataset.vista = vista;
    pizarra.showModal();
    pizarra.scrollTop = 0;
    if (quieta) return;
    const { left, top, width, height } = pizarra.getBoundingClientRect();
    const [dx, dy] = [desde.left + desde.width / 2 - (left + width / 2), desde.top + desde.height / 2 - (top + height / 2)];
    pizarra.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${desde.width / width}, ${desde.height / height})`, opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  edificio.addEventListener("click", (evento) => {
    const boton = evento.target.closest("button[data-pizarra]");
    if (boton) abrirPizarra(boton.dataset.pizarra, boton.getBoundingClientRect());
    if (evento.target.closest("[data-decir]")) document.getElementById("decir").showModal();
    // A click outside an open window closes it.
    if (evento.target.matches("dialog")) evento.target.close();
  });
  edificio.addEventListener("submit", (evento) => {
    if (evento.target.method === "dialog") return;
    evento.preventDefault();
    const forma = evento.target;
    if (ocupada) return;
    const llenos = new FormData(forma);
    const voz = forma.voz;
    if (voz) llenos.set("voz", voz);
    const datos = voz || llenos.get("foto")?.size ? llenos : new URLSearchParams([...llenos].filter(([, valor]) => typeof valor === "string"));
    const pregunta = /^\/(preguntar|tarea\/repetir)$/.test(forma.getAttribute("action"));
    if (pregunta) {
      const { quees } = forma.dataset;
      mostrarEspera((voz ? "" : forma.querySelector("textarea")?.value) || (datos.has("rapida") ? forma.textContent : quees ?? ""));
      escena?.pensar(true, evento.submitter?.dataset.area ?? datos.get("area") ?? "nora");
    }
    hacer(evento.submitter?.getAttribute("formaction") ?? forma.getAttribute("action"), { method: "POST", body: datos }).then(() => pregunta && acercar("charla"));
  });
  // The question shows at once, while the team works on it.
  function mostrarEspera(texto) {
    const charla = document.getElementById("charla");
    const [antes, estaban] = [[...charla.childNodes], todos("textarea, button", charla).filter((x) => !x.disabled)];
    let lista = charla.querySelector("[data-charla]");
    if (!lista) {
      const caja = Object.assign(document.createElement("div"), { className: "conversacion" });
      lista = document.createElement("ul");
      lista.dataset.charla = "";
      caja.append(lista);
      charla.prepend(caja);
      charla.querySelector(":scope > .fichas")?.remove();
    }
    const fila = Object.assign(document.createElement("li"), { className: "tarea" });
    if (texto.trim()) fila.append(Object.assign(document.createElement("p"), { className: "pide", textContent: texto.trim() }));
    const dice = Object.assign(document.createElement("div"), { className: "dice de-nora" });
    dice.setAttribute("role", "status");
    dice.append(Object.assign(document.createElement("p"), { className: "puntos", textContent: charla.querySelector("[data-pensando]").dataset.pensando }));
    fila.append(dice);
    lista.append(fila);
    alFinal();
    for (const campo of estaban) campo.disabled = true;
    previa = () => {
      fila.remove();
      charla.replaceChildren(...antes);
      for (const campo of estaban) campo.disabled = false;
    };
  }

  // A photo or a voice note, in the same box as the questions.
  function prepararMedios(forma) {
    const parte = (nombre) => forma.querySelector(`[data-${nombre}]`);
    for (const boton of todos("[data-decir]", forma)) boton.hidden = false;
    const [foto, grabar, texto] = [parte("foto"), parte("grabar"), forma.elements.texto];
    if (!foto) return;
    const ver = (nombre, si) => {
      const x = parte(nombre);
      if (x) x.hidden = !si;
    };
    const conFoto = (si) => {
      ver("adjunto", si);
      ver("permitir", si);
      texto.required = !si;
      if (!si) foto.value = "";
      forma.dataset.quees = si ? foto.closest("label").title : "";
    };
    foto.addEventListener("change", async () => {
      if (!foto.files.length) return conFoto(false);
      const [vista, aviso] = [parte("adjunto").querySelector("img"), parte("aviso")];
      // A big photo takes a moment to shrink, so the box says what it is doing.
      conFoto(true);
      vista.hidden = parte("enviar").disabled = true;
      aviso.textContent = aviso.dataset.preparando;
      await achicar(foto, 2000, 2000, 0.85);
      parte("enviar").disabled = false;
      // Removed while it was getting ready.
      if (parte("adjunto").hidden) return conFoto(false);
      vista.src = await leerComo(foto.files[0]);
      vista.hidden = false;
      aviso.textContent = aviso.dataset.lista;
      texto.focus();
    });
    parte("quitar").addEventListener("click", () => conFoto(false));

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return;
    grabar.hidden = false;
    let grabadora = null;
    const terminar = (mandar) => {
      if (!grabadora) return;
      grabadora.mandar = mandar;
      grabadora.stop();
    };
    grabar.addEventListener("click", async () => {
      ver("sinmicro", false);
      let microfono;
      try {
        microfono = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (error) {
        console.warn("Sin micrófono:", error?.name);
        return ver("sinmicro", true);
      }
      const trozos = [];
      grabadora = new MediaRecorder(microfono, { audioBitsPerSecond: 32_000 });
      const [empezo, tiempo] = [Date.now(), parte("tiempo")];
      const reloj = setInterval(() => {
        const segundos = Math.floor((Date.now() - empezo) / 1000);
        tiempo.textContent = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
        if (segundos >= MAX_SEGUNDOS) terminar(true);
      }, 250);
      grabadora.addEventListener("dataavailable", (evento) => trozos.push(evento.data));
      grabadora.addEventListener("stop", () => {
        clearInterval(reloj);
        for (const pista of microfono.getTracks()) pista.stop();
        const { mandar, mimeType } = grabadora;
        grabadora = null;
        ver("grabando", false);
        forma.classList.remove("grabando");
        tiempo.textContent = "0:00";
        if (!mandar || !forma.isConnected) return;
        forma.voz = new File(trozos, "voz", { type: mimeType });
        forma.dataset.quees = grabar.title;
        texto.required = false;
        forma.requestSubmit(parte("enviar"));
        forma.voz = null;
        texto.required = !foto.files.length;
      });
      grabadora.start();
      forma.classList.add("grabando");
      ver("grabando", true);
      ver("permitir", true);
      parte("listo").focus();
    });
    parte("cancelar").addEventListener("click", () => {
      terminar(false);
      ver("permitir", foto.files.length > 0);
      grabar.focus();
    });
    parte("listo").addEventListener("click", () => terminar(true));
  }
  function preparar() {
    const campo = edificio.querySelector(".caja textarea");
    const crecer = () => {
      campo.style.height = "auto";
      campo.style.height = `${Math.min(campo.scrollHeight, 144)}px`;
    };
    campo.addEventListener("input", crecer);
    campo.addEventListener("keydown", (evento) => {
      if (evento.key !== "Enter" || evento.shiftKey || evento.isComposing) return;
      evento.preventDefault();
      if (campo.value.trim()) campo.form.requestSubmit();
    });
    prepararMedios(campo.form);
    for (const boton of todos("button[data-pizarra]", edificio)) boton.hidden = false;
    todos("[data-grafica]", edificio).forEach(prepararGrafica);
    alFinal();
    escena?.etiquetar();
  }
  preparar();
  addEventListener("popstate", () => edificio.isConnected && location.reload());

  // The 3D office. If it can't load, the desks stay as a list with the same information.
  const lienzo = edificio.querySelector("canvas");
  import("./oficina.js")
    .then(({ crearOficina }) => {
      edificio.classList.add("con3d");
      lienzo.hidden = false;
      escena = crearOficina({
        lienzo,
        marco: edificio.querySelector(".escena"),
        etiquetas: () => todos("#areas > li", edificio),
        corrientes: () => todos("#corrientes > button", edificio),
        datos: JSON.parse(edificio.dataset.oficina),
        quieta,
        oscura: (document.documentElement.dataset.tema ?? (matchMedia("(prefers-color-scheme: dark)").matches && "oscuro")) === "oscuro",
        alAbrir: abrirPizarra,
        alElegir: (area) => edificio.querySelector(`#areas [data-area="${area}"] a`).click(),
      });
    })
    .catch((error) => {
      edificio.classList.remove("con3d");
      lienzo.hidden = true;
      console.warn("La oficina 3D no está disponible:", error.message);
    });
}
