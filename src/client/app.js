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
  setTimeout(() => boton && (boton.disabled = true));
});
addEventListener("pageshow", (evento) => {
  if (evento.persisted) for (const boton of todos("button:disabled")) boton.disabled = false;
});

for (const boton of todos("[data-copiar]")) {
  const original = boton.textContent;
  boton.addEventListener("click", async () => {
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
  });
}

for (const boton of todos("[data-imprimir]")) {
  boton.hidden = false;
  boton.addEventListener("click", () => print());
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
    total.querySelector("strong").textContent = dinero.format((subtotal + impuesto) / 100);
  };
  agregar.hidden = total.hidden = false;
  agregar.addEventListener("click", () => {
    const nueva = grupo.querySelector("[data-linea]").cloneNode(true);
    for (const campo of todos("input", nueva)) {
      campo.value = campo.name === "cantidad" ? "1" : "";
      campo.required = false;
    }
    agregar.before(nueva);
    nueva.querySelector("input").focus();
  });
  forma.addEventListener("input", sumar);
  sumar();
}

// The amount of each day, with a mouse, a finger or the arrow keys.
for (const plano of todos("[data-grafica]")) {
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

// The 3D office. If it can't load, the page keeps the same information as text.
for (const figura of todos("[data-oficina]")) {
  const escena = figura.querySelector(".escena");
  const mapa = figura.querySelector("[data-mapa]");
  const puertas = figura.querySelector("[data-puertas]");
  const texto = figura.querySelector("[data-puerta-texto]");
  const botones = todos("[data-puerta]", figura);
  import("./oficina.js")
    .then(({ crearOficina }) => {
      escena.hidden = false;
      const elegir = (n) => {
        for (const b of botones) b.setAttribute("aria-pressed", String(b === botones[n]));
        texto.textContent = `${botones[n].textContent}: ${botones[n].dataset.estado}`;
        oficina.elegir(n);
      };
      const oficina = crearOficina({
        lienzo: figura.querySelector("canvas"),
        marco: escena,
        datos: JSON.parse(figura.dataset.oficina),
        quieta: matchMedia("(prefers-reduced-motion: reduce)").matches,
        alElegir: (n) => (puertas.hidden ? n === 0 || mapa.click() : elegir(n)),
      });
      const etiquetas = [mapa.textContent, mapa.dataset.otro];
      mapa.hidden = false;
      mapa.addEventListener("click", () => {
        const abrir = puertas.hidden;
        puertas.hidden = !abrir;
        mapa.setAttribute("aria-expanded", String(abrir));
        mapa.textContent = etiquetas[abrir ? 1 : 0];
        oficina.alejar(abrir);
        if (!abrir) elegir(0);
      });
      botones.forEach((boton, n) => boton.addEventListener("click", () => elegir(n)));
    })
    .catch((error) => {
      escena.hidden = true;
      console.warn("La oficina 3D no está disponible:", error.message);
    });
}
