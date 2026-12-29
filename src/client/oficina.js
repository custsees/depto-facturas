// The finance office in 3D. What piles up, lights up or flies here comes from real records: a sheet per draft,
// a red folder per overdue invoice, the 30 days on the walls, an envelope when a task is done, coins for the money
// that comes in and goes out in 30 days, and people who get up only when there is something to check.
import {
  AmbientLight, BoxGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFShadowMap, PlaneGeometry, PointLight, QuadraticBezierCurve3, Raycaster,
  RoundedBoxGeometry, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "./three.js";

const PASO = 2.7;
// Where each desk stands around Nora, its color, the same as on the page, and where its label goes: above the desk or to its right.
const MESAS = {
  facturas: { lugar: [-1, 0], color: "#0a74d6", piel: "#c98f66", lado: 0 },
  cobros: { lugar: [0, -1], color: "#d4144a", piel: "#8d5a3b", lado: 0 },
  pagos: { lugar: [-1, 1], color: "#12805a", piel: "#e0ac85", lado: -0.35 },
  cuentas: { lugar: [1, -1], color: "#ffc21a", piel: "#a86f4a", lado: 0.35 },
  flujo: { lugar: [1, 1], color: "#6d28d9", piel: "#70452c", lado: "derecha" },
};
// Where each person walks to check something, from their chair, on their own floor: Nora's table, the safe or their board.
const PASEOS = {
  facturas: { puntos: [[-1.05, -0.36], [-1.05, 1.32], [2.9, 1.32], [2.95, 1.2]], mira: Math.PI },
  cobros: { puntos: [[-0.72, -0.36], [-0.72, -0.98], [1.14, -0.98], [1.3, 1.6], [1.38, 3.0]], mira: -Math.PI / 2 },
  pagos: { puntos: [[-1.05, -0.36], [-1.05, 1.05], [2.16, 1.08]], mira: Math.PI },
  cuentas: { puntos: [[-0.72, -0.36], [-0.72, -0.8], [0.1, -0.8]], mira: Math.PI },
  flujo: { puntos: [[-0.72, -0.36], [-0.72, -0.8], [0.05, -0.8]], mira: Math.PI },
};
const SILLA = [-0.2, -0.34];
const CAMINA = 1.9;
const REVISA = 2.2;
const CADA = 7;
const LAMPARA = 4.5;
const C = { blanco: "#ffffff", gris: "#cfcfcf", oscuro: "#262626", hoja: "#4c9b62", tallo: "#efefef", rojo: "#c9152b", marca: "#ff7a1a", oro: "#f0b63a", papel: "#fffdf6" };

export function crearOficina({ lienzo, marco, etiquetas, datos, corrientes, quieta, oscura, alElegir, alAbrir }) {
  const pintor = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "low-power" });
  pintor.setPixelRatio(Math.min(devicePixelRatio, 2));
  pintor.shadowMap.enabled = true;
  pintor.shadowMap.type = PCFShadowMap;

  const mundo = new Scene();
  const camara = new OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const direccion = new Vector3(1, 0.84, 1).normalize();
  const oficina = new Group();
  mundo.add(oficina, new AmbientLight(oscura ? "#8fa6e8" : "#ffffff", oscura ? 0.5 : 0.85), new HemisphereLight(oscura ? "#7f95d8" : "#ffffff", oscura ? "#ff9a4a" : "#d8d8d8", oscura ? 0.45 : 0.95));
  // By day, the sun. By night, the moon, and a warm lamp over each desk.
  const sol = new DirectionalLight(oscura ? "#a9bcff" : "#fff6e8", oscura ? 0.85 : 1.75);
  sol.position.set(3, 10, -4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 4;
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 });
  mundo.add(sol);

  const material = (color, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.75, ...extra });
  const m = Object.fromEntries(Object.entries(C).map(([nombre, color]) => [nombre, material(color)]));
  const poner = (padre, geometria, mat, x, y, z) => {
    const pieza = new Mesh(geometria, mat);
    pieza.position.set(x, y, z);
    pieza.castShadow = pieza.receiveShadow = true;
    padre.add(pieza);
    return pieza;
  };
  const caja = (padre, mat, [ancho, alto, fondo], lugar, radio = 0.04) =>
    poner(padre, new RoundedBoxGeometry(ancho, alto, fondo, 3, Math.min(radio, Math.min(ancho, alto, fondo) / 2.01)), mat, ...lugar);
  const tubo = (padre, mat, arriba, abajo, alto, lugar) => poner(padre, new CylinderGeometry(arriba, abajo, alto, 28), mat, ...lugar);

  // A drawn surface, for the boards and the screens.
  function pintura(ancho, alto, dibujar) {
    const hoja = document.createElement("canvas");
    hoja.width = ancho;
    hoja.height = alto;
    const textura = new CanvasTexture(hoja);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 8;
    const pluma = hoja.getContext("2d");
    return {
      mat: new MeshBasicMaterial({ map: textura }),
      pintar(...valores) {
        pluma.fillStyle = oscura ? "#111b36" : "#ffffff";
        pluma.fillRect(0, 0, ancho, alto);
        dibujar(pluma, ...valores);
        textura.needsUpdate = true;
      },
    };
  }
  // What the boards are written with: bright letters on a dark screen by night.
  const TIZA = oscura ? { fuerte: "#ffffff", suave: "#bcc6de", menos: "#ff5c70", mas: "#ab86ff" } : { fuerte: "#0c0c0c", suave: "#595959", menos: C.rojo, mas: MESAS.flujo.color };
  // The arrows that say a board can be opened.
  function flechas(p, x, y, lado) {
    p.strokeStyle = TIZA.suave;
    p.lineWidth = lado / 7;
    p.lineCap = p.lineJoin = "round";
    p.beginPath();
    for (const [de, a, b] of [[1, 1, 0], [0, 0, 1]]) {
      const [px, py] = [x + a * lado, y + b * lado];
      const s = de ? -1 : 1;
      p.moveTo(px + s * lado * 0.42, py);
      p.lineTo(px, py);
      p.lineTo(px, py - s * lado * 0.42);
      p.moveTo(px, py);
      p.lineTo(px + s * lado * 0.4, py - s * lado * 0.4);
    }
    p.stroke();
  }
  // A board on a wall. It grows a little under the pointer, and opens when clicked.
  const pizarras = [];
  function pizarra(padre, vista, [w, h], pintada, lugar, giro = 0) {
    const grupo = new Group();
    grupo.position.set(...lugar);
    grupo.rotation.y = giro;
    grupo.userData.pizarra = { vista, w, h };
    padre.add(grupo);
    caja(grupo, m.oscuro, [w + 0.08, h + 0.08, 0.05], [0, 0, 0], 0.03);
    poner(grupo, new PlaneGeometry(w, h), pintada.mat, 0, 0, 0.032).castShadow = false;
    pizarras.push(grupo);
  }
  const letra = (p, peso, tamano) => (p.font = `${peso} ${tamano}px Figtree, system-ui, sans-serif`);
  function barras(p, dias, x, y, ancho, alto) {
    const mayor = Math.max(...dias.map(Math.abs), 1);
    const [sobre, bajo] = [Math.max(...dias, 0) / mayor, Math.max(...dias.map((d) => -d), 0) / mayor];
    const unidad = alto / (sobre + bajo || 1);
    const base = y + sobre * unidad;
    dias.forEach((d, i) => {
      const largo = Math.max((Math.abs(d) / mayor) * unidad, 2);
      p.fillStyle = d < 0 ? TIZA.menos : TIZA.mas;
      p.fillRect(x + (i * ancho) / dias.length, d < 0 ? base : base - largo, (ancho / dias.length) * 0.68, largo);
    });
    p.fillStyle = "#9a9a9a";
    p.fillRect(x, base, ancho, 2);
  }

  function planta(padre, x, z, escala = 1) {
    const grupo = new Group();
    tubo(grupo, m.tallo, 0.2, 0.15, 0.32, [0, 0.16, 0]);
    for (const [dx, y, dz, r] of [[0, 0.62, 0, 0.27], [0.15, 0.45, 0.1, 0.19], [-0.15, 0.47, -0.05, 0.2]]) poner(grupo, new SphereGeometry(r, 18, 14), m.hoja, dx, y, dz);
    grupo.position.set(x, 0.05, z);
    grupo.scale.setScalar(escala);
    padre.add(grupo);
  }

  // The floor, with a soft line between the desks.
  const LARGO = PASO * 3 + 0.5;
  caja(oficina, material(oscura ? "#39456b" : "#ececec"), [LARGO, 0.34, LARGO], [0, -0.19, 0], 0.16);
  caja(oficina, material(oscura ? "#222c4b" : "#c4c4c4"), [LARGO - 0.12, 0.3, LARGO - 0.12], [0, -0.42, 0], 0.14);
  const raya = material(oscura ? "#55638f" : "#d2d2d2");
  for (const lado of [-0.5, 0.5]) {
    poner(oficina, new BoxGeometry(LARGO - 0.7, 0.006, 0.03), raya, 0, -0.017, lado * PASO).castShadow = false;
    poner(oficina, new BoxGeometry(0.03, 0.006, LARGO - 0.7), raya, lado * PASO, -0.017, 0).castShadow = false;
  }

  // The office is the top floor of the owner's building, with its name on the front.
  const ALTURA = 12;
  function fachada(encendidas) {
    const [columnas, pisos, u] = [14, 18, 32];
    const hoja = document.createElement("canvas");
    hoja.width = columnas * u;
    hoja.height = pisos * u;
    const p = hoja.getContext("2d");
    p.fillStyle = oscura ? "#1d2745" : "#eef2f8";
    p.fillRect(0, 0, hoja.width, hoja.height);
    for (let y = 0; y < pisos; y += 1) {
      for (let x = 0; x < columnas; x += 1) {
        const prendida = oscura && (x * 7 + y * 13 + x * y * encendidas) % 5 < 2;
        p.fillStyle = prendida ? ["#ffc266", "#ffb04a", "#ffd894"][(x + y * 2) % 3] : oscura ? "#101830" : "#b9cbe0";
        p.fillRect(x * u + 7, y * u + 7, u - 14, u - 12);
      }
    }
    const textura = new CanvasTexture(hoja);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 8;
    return oscura ? new MeshBasicMaterial({ map: textura }) : new MeshStandardMaterial({ map: textura, roughness: 0.9 });
  }
  const muros = [fachada(3), fachada(4)];
  const torre = poner(oficina, new BoxGeometry(LARGO - 0.5, ALTURA, LARGO - 0.5), [muros[0], muros[0], muros[1], muros[1], muros[1], muros[1]], 0, -0.55 - ALTURA / 2, 0);
  torre.castShadow = torre.receiveShadow = false;
  const letrero = pintura(624, 120, (p) => {
    p.fillStyle = oscura ? "#0b1224" : "#17203a";
    p.fillRect(0, 0, 624, 120);
    letra(p, 800, 64);
    p.fillStyle = oscura ? "#ffd894" : "#ffffff";
    p.textAlign = "center";
    p.fillText(datos.nombre, 312, 83, 584);
  });
  const placa = poner(oficina, new PlaneGeometry(2.6, 0.5), letrero.mat, (LARGO - 0.5) / 2 + 0.03, -1.0, -2.62);
  placa.rotation.y = Math.PI / 2;
  placa.castShadow = placa.receiveShadow = false;

  const mesas = Object.entries(MESAS).map(([area, { lugar, color: original, piel, lado }], i) => {
    // The owner can choose the color of each area. The floor follows it.
    const color = datos.colores?.[area] ?? original;
    const piso = new Color(color).lerp(new Color("#ffffff"), 0.55);
    const grupo = new Group();
    grupo.position.set(lugar[0] * PASO, 0, lugar[1] * PASO);
    grupo.userData.area = area;
    oficina.add(grupo);
    const suyo = material(color);
    const suelo = material(oscura ? piso.lerp(new Color(color), 0.6).multiplyScalar(0.6) : piso, { emissive: color, emissiveIntensity: 0 });
    caja(grupo, suelo, [PASO - 0.3, 0.12, PASO - 0.3], [0, 0.04, 0], 0.1);
    // An L-shaped desk in the color of the area.
    caja(grupo, m.blanco, [1.75, 0.09, 0.72], [0, 0.78, 0.28]);
    caja(grupo, suyo, [1.62, 0.62, 0.08], [0, 0.42, 0.56]);
    caja(grupo, m.blanco, [0.62, 0.09, 0.95], [0.565, 0.78, -0.42]);
    caja(grupo, suyo, [0.5, 0.62, 0.7], [0.58, 0.42, -0.48]);
    caja(grupo, suyo, [0.08, 0.62, 0.55], [-0.78, 0.42, 0.28]);
    // Screen, seen from behind, and its keyboard.
    caja(grupo, m.oscuro, [0.62, 0.4, 0.045], [-0.2, 1.14, 0.38], 0.03);
    caja(grupo, suyo, [0.12, 0.12, 0.02], [-0.2, 1.14, 0.41], 0.01);
    caja(grupo, m.gris, [0.07, 0.16, 0.05], [-0.2, 0.89, 0.38]);
    caja(grupo, m.gris, [0.42, 0.02, 0.15], [-0.2, 0.835, 0.12], 0.01);
    // The person of the area, on their chair.
    caja(grupo, m.oscuro, [0.52, 0.08, 0.5], [-0.2, 0.46, -0.36], 0.04);
    caja(grupo, m.oscuro, [0.5, 0.6, 0.08], [-0.2, 0.85, -0.62], 0.04);
    tubo(grupo, m.gris, 0.04, 0.04, 0.36, [-0.2, 0.26, -0.36]);
    const persona = new Group();
    poner(persona, new CapsuleGeometry(0.2, 0.28, 8, 20), suyo, 0, 0.82, 0);
    const brazos = [-1, 1].map((x) => poner(persona, new CapsuleGeometry(0.06, 0.26, 6, 12), suyo, x * 0.23, 0.86, 0.14));
    for (const brazo of brazos) brazo.rotation.x = -1.05;
    // The legs and the magnifying glass show only when they get up.
    const piernas = [-1, 1].map((x) => {
      const pierna = new Group();
      pierna.position.set(x * 0.1, 0.56, 0);
      poner(pierna, new CapsuleGeometry(0.075, 0.32, 6, 12), m.oscuro, 0, -0.24, 0);
      persona.add(pierna);
      return pierna;
    });
    const lupa = new Group();
    poner(lupa, new TorusGeometry(0.115, 0.026, 10, 24), m.oro, 0, 0, 0);
    tubo(lupa, m.oscuro, 0.024, 0.024, 0.2, [0, -0.22, 0]);
    lupa.position.set(0.3, 1.24, 0.3);
    lupa.rotation.z = -0.4;
    persona.add(lupa);
    for (const pieza of [...piernas, lupa]) pieza.visible = false;
    const cabeza = new Group();
    cabeza.position.y = 1.31;
    poner(cabeza, new SphereGeometry(0.2, 26, 20), material(piel), 0, 0, 0);
    const pelo = material(["#2a201b", "#1d1a19", "#6b3f22", "#33302e", "#1f1716"][i]);
    poner(cabeza, new SphereGeometry(0.213, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), pelo, 0, 0.02, -0.025).rotation.x = -0.32;
    if (i % 2 === 0) poner(cabeza, new SphereGeometry(0.11, 16, 12), pelo, 0, 0.17, -0.15);
    for (const x of [-0.07, 0.07]) poner(cabeza, new SphereGeometry(0.021, 10, 8), m.oscuro, x, 0.005, 0.19);
    persona.add(cabeza);
    persona.position.set(SILLA[0], 0, SILLA[1]);
    grupo.add(persona);
    const luz = poner(grupo, new SphereGeometry(0.075, 18, 14), new MeshBasicMaterial({ color: C.gris }), 0.72, 1.0, 0.42);
    luz.castShadow = false;
    let lampara = null;
    if (oscura) {
      lampara = new PointLight("#ffc98a", LAMPARA, 4.2, 1.6);
      lampara.position.set(0.1, 1.95, 0.25);
      grupo.add(lampara);
    }
    const cosas = new Group();
    grupo.add(cosas);
    return { area, grupo, lampara, suelo, persona, cabeza, brazos, piernas, lupa, viaje: null, luz, cosas, lado, alto: 0, estado: "libre", punto: new Vector3() };
  });
  const mesa = (area) => mesas.find((x) => x.area === area);

  // Things on each desk that say what it does.
  const tabla = mesa("flujo");
  const grafica = pintura(320, 200, (p, dias) => {
    barras(p, dias, 22, 24, 276, 150);
    flechas(p, 286, 14, 20);
  });
  pizarra(tabla.grupo, "dias", [1.16, 0.72], grafica, [0.2, 1.62, -1.02]);
  for (const x of [-0.3, 0.7]) caja(tabla.grupo, m.gris, [0.05, 1.25, 0.05], [x, 0.65, -1.03]);
  const hojaMes = pintura(160, 160, (p) => {
    p.fillStyle = MESAS.cuentas.color;
    p.fillRect(0, 0, 160, 38);
    p.fillStyle = oscura ? "#5b6b99" : "#d0d0d0";
    for (let k = 0; k < 20; k += 1) p.fillRect(14 + (k % 5) * 28, 52 + Math.floor(k / 5) * 26, 19, 17);
  });
  hojaMes.pintar();
  caja(mesa("cuentas").grupo, m.oscuro, [0.8, 0.8, 0.05], [0.3, 1.62, -1.02], 0.03);
  poner(mesa("cuentas").grupo, new PlaneGeometry(0.73, 0.73), hojaMes.mat, 0.3, 1.62, -0.99).castShadow = false;
  caja(mesa("cuentas").grupo, m.gris, [0.05, 1.25, 0.05], [0.3, 0.65, -1.03]);
  for (const [x, z, n] of [[0.42, -0.62, 5], [0.62, -0.72, 3], [0.68, -0.5, 7]]) {
    for (let k = 0; k < n; k += 1) tubo(mesa("pagos").grupo, m.oro, 0.085, 0.085, 0.032, [x, 0.845 + k * 0.036, z]);
  }
  const telefono = mesa("cobros").grupo;
  caja(telefono, m.oscuro, [0.26, 0.08, 0.24], [0.6, 0.86, -0.72], 0.03);
  caja(telefono, m.rojo, [0.3, 0.07, 0.08], [0.6, 0.95, -0.72], 0.03);

  // Corners without a desk.
  planta(oficina, -PASO * 1.2, -PASO * 1.2, 1.25);
  planta(oficina, -PASO * 0.72, -PASO * 1.25, 0.9);
  planta(oficina, PASO * 1.24, PASO * 0.28, 1.05);
  planta(oficina, PASO * 0.24, PASO * 1.24, 1.05);
  const fuerte = new Group();
  caja(fuerte, m.gris, [0.9, 0.95, 0.75], [0, 0.48, 0], 0.08);
  caja(fuerte, m.oscuro, [0.7, 0.75, 0.04], [0, 0.48, 0.38], 0.03);
  poner(fuerte, new TorusGeometry(0.13, 0.025, 10, 28), m.oro, 0.08, 0.5, 0.42);
  fuerte.position.set(-PASO * 0.2, 0, PASO * 1.12);
  oficina.add(fuerte);

  // Nora's glass room, in the middle, with what customers owe on the wall.
  const sala = new Group();
  sala.userData.area = "nora";
  oficina.add(sala);
  caja(sala, material(oscura ? "#a35a22" : "#ffd3ad"), [PASO - 0.1, 0.16, PASO - 0.1], [0, 0.06, 0], 0.1);
  const vidrio = new MeshStandardMaterial({ color: "#dff1ea", transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });
  const borde = PASO / 2 - 0.12;
  for (const [medidas, lugar] of [[[borde * 2, 1.9, 0.04], [0, 1.08, -borde]], [[0.04, 1.9, borde * 2], [-borde, 1.08, 0]]]) {
    poner(sala, new BoxGeometry(...medidas), vidrio, ...lugar).castShadow = false;
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1]]) caja(sala, m.blanco, [0.07, 2.0, 0.07], [x * borde, 1.1, z * borde], 0.02);
  const tablero = pintura(640, 330, (p, d) => {
    p.fillStyle = TIZA.suave;
    letra(p, 600, 46);
    p.fillText(d.etiqueta, 36, 84, 568);
    p.fillStyle = TIZA.fuerte;
    letra(p, 800, 132);
    p.fillText(d.monto.replace(/\.00$/, ""), 32, 232, 576);
    p.fillStyle = C.marca;
    p.fillRect(36, 274, 120, 14);
    flechas(p, 574, 30, 34);
  });
  pizarra(sala, "dinero", [1.86, 0.96], tablero, [0.05, 1.42, -borde + 0.06]);
  const muro = pintura(560, 300, (p, dias) => {
    barras(p, dias, 30, 30, 500, 240);
    flechas(p, 506, 22, 32);
  });
  pizarra(sala, "dias", [1.58, 0.84], muro, [-borde + 0.06, 1.42, 0.05], Math.PI / 2);
  if (oscura) {
    const luzNora = new PointLight("#ff9a4a", 9, 5.5, 1.5);
    luzNora.position.set(0.2, 2.2, 0.2);
    sala.add(luzNora);
  }
  tubo(sala, m.blanco, 0.66, 0.66, 0.08, [0.42, 0.74, 0.42]);
  tubo(sala, m.gris, 0.08, 0.3, 0.6, [0.42, 0.42, 0.42]);

  const nora = new Group();
  tubo(nora, m.marca, 0.2, 0.34, 0.52, [0, 0.42, 0]);
  poner(nora, new SphereGeometry(0.05, 14, 12), m.oro, 0, 0.54, 0.23);
  const cabezaNora = new Group();
  cabezaNora.position.y = 0.97;
  nora.add(cabezaNora);
  caja(cabezaNora, m.marca, [0.78, 0.58, 0.56], [0, 0, 0], 0.24);
  caja(cabezaNora, m.papel, [0.6, 0.38, 0.1], [0, -0.01, 0.255], 0.05);
  for (const x of [-0.13, 0.13]) {
    poner(cabezaNora, new SphereGeometry(0.045, 14, 12), m.oscuro, x, 0.01, 0.305).scale.set(0.85, 1.35, 0.4);
    tubo(cabezaNora, m.oscuro, 0.12, 0.12, 0.09, [x * 3.2, 0, 0]).rotation.z = Math.PI / 2;
    poner(nora, new CapsuleGeometry(0.06, 0.24, 6, 12), m.marca, x * 2.5, 0.47, 0.09).rotation.set(-0.7, 0, x * 3.5);
  }
  tubo(cabezaNora, m.oscuro, 0.018, 0.018, 0.2, [0, 0.38, 0]);
  const antena = poner(cabezaNora, new SphereGeometry(0.065, 16, 12), m.oro, 0, 0.5, 0);
  nora.position.set(-0.32, 0.14, -0.3);
  nora.rotation.y = 0.75;
  nora.scale.setScalar(1.12);
  sala.add(nora);
  // Three dots over Nora while a question is being answered.
  const ideas = [0, 1, 2].map((i) => {
    const punto = poner(sala, new SphereGeometry(0.085, 16, 12), m.marca, -0.32, 2.2, -0.3);
    punto.visible = false;
    punto.castShadow = false;
    punto.userData.i = i;
    return punto;
  });

  const sobre = new Group();
  caja(sobre, m.papel, [0.46, 0.05, 0.32], [0, 0, 0], 0.02);
  caja(sobre, m.marca, [0.1, 0.06, 0.1], [0, 0.005, 0], 0.02);
  sobre.visible = false;
  oficina.add(sobre);
  let vuelo = null;

  // The money of the next 30 days: it comes in through Payments to the safe, and goes out from the safe through Bills.
  const v = (...lugar) => new Vector3(...lugar);
  const caja3d = v(-0.54, 1.15, 3.0);
  const RUTAS = {
    entra: [[v(-4.5, 0.35, 4.5), v(-3.7, 2.3, 3.6), v(-2.2, 1.1, 2.4)], [v(-2.2, 1.1, 2.4), v(-1.3, 2.7, 2.8), caja3d]],
    sale: [[caja3d, v(3.4, 4.3, 2.4), v(3.1, 1.1, -2.4)], [v(3.1, 1.1, -2.4), v(3.8, 2.3, -3.6), v(4.5, 0.35, -4.5)]],
  };
  const MONEDAS = 6;
  const monedas = Object.entries(RUTAS).flatMap(([sentido, tramos]) => {
    const curvas = tramos.map((puntos) => new QuadraticBezierCurve3(...puntos));
    return Array.from({ length: MONEDAS }, (_, i) => {
      const moneda = new Group();
      tubo(moneda, m.oro, 0.13, 0.13, 0.045, [0, 0, 0]).rotation.x = Math.PI / 2;
      tubo(moneda, m.marca, 0.075, 0.075, 0.052, [0, 0, 0]).rotation.x = Math.PI / 2;
      for (const pieza of moneda.children) pieza.castShadow = false;
      moneda.visible = false;
      oficina.add(moneda);
      return { moneda, sentido, curvas, i };
    });
  });
  // More coins on the side with more money. None if nothing is expected.
  const cuantas = { entra: 0, sale: 0 };
  function moverMonedas(s) {
    for (const { moneda, sentido, curvas, i } of monedas) {
      moneda.visible = i < cuantas[sentido];
      if (!moneda.visible) continue;
      const avance = (s / 9 + i / cuantas[sentido]) % 1;
      const tramo = Math.min(1, Math.floor(avance * 2));
      const t = avance * 2 - tramo;
      curvas[tramo].getPoint(t * t * (3 - 2 * t), moneda.position);
      moneda.rotation.y = s * 2.6 + i;
      moneda.scale.setScalar(Math.max(0.001, Math.min(1, avance * 9, (1 - avance) * 9)));
    }
  }

  // A person gets up, walks to what they have to check, looks at it and goes back to the chair.
  function levantar(x) {
    if (quieta || x.viaje) return;
    const puntos = [SILLA, ...PASEOS[x.area].puntos];
    const tramos = puntos.slice(1).map(([a, b], i) => ({ de: puntos[i], a: [a, b], largo: Math.hypot(a - puntos[i][0], b - puntos[i][1]) }));
    const ida = tramos.reduce((suma, tramo) => suma + tramo.largo, 0) / CAMINA;
    x.viaje = { tramos, ida, desde: null, hasta: REVISA };
  }
  const hacia = (angulo, meta, cuanto) => angulo + Math.atan2(Math.sin(meta - angulo), Math.cos(meta - angulo)) * cuanto;
  function mover(x, s, i) {
    const { persona, viaje } = x;
    const tecleando = x.estado === "trabajo" || trabajando(x.area);
    if (!viaje) {
      persona.rotation.y = hacia(persona.rotation.y, 0, 0.2);
      x.cabeza.rotation.y = Math.sin(s * 0.6 + i * 2.1) * (tecleando ? 0.12 : 0.35);
      x.cabeza.rotation.x = tecleando ? 0.12 + Math.sin(s * 5 + i) * 0.03 : 0;
      persona.position.y = Math.sin(s * 1.7 + i) * 0.012;
      x.brazos.forEach((brazo, k) => (brazo.rotation.x = -1.05 + (tecleando ? Math.sin(s * 15 + k * 2.4 + i) * 0.13 : 0)));
      return;
    }
    viaje.desde ??= s;
    const pasa = s - viaje.desde;
    const { ida, tramos } = viaje;
    // They keep looking until the answer arrives.
    if (pasa > ida && trabajando(x.area)) viaje.hasta = Math.max(viaje.hasta, pasa - ida + 0.6);
    const fin = ida + viaje.hasta;
    if (pasa >= fin + ida) {
      x.viaje = null;
      persona.position.set(SILLA[0], 0, SILLA[1]);
      for (const pieza of [...x.piernas, x.lupa]) pieza.visible = false;
      return;
    }
    const vuelve = pasa > fin;
    const mirando = pasa > ida && !vuelve;
    let queda = (vuelve ? fin + ida - pasa : Math.min(pasa, ida)) * CAMINA;
    const tramo = tramos.find((uno) => (queda <= uno.largo ? true : ((queda -= uno.largo), false))) ?? tramos.at(-1);
    const parte = Math.min(1, queda / tramo.largo);
    const [dx, dz] = [tramo.a[0] - tramo.de[0], tramo.a[1] - tramo.de[1]];
    persona.position.set(tramo.de[0] + dx * parte, mirando ? 0 : Math.abs(Math.sin(s * 9)) * 0.03, tramo.de[1] + dz * parte);
    persona.rotation.y = hacia(persona.rotation.y, mirando ? PASEOS[x.area].mira : Math.atan2(dx, dz) + (vuelve ? Math.PI : 0), 0.3);
    x.lupa.visible = mirando;
    x.lupa.position.x = 0.12 + Math.sin(s * 2.6) * 0.18;
    x.cabeza.rotation.set(mirando ? -0.12 : 0, mirando ? Math.sin(s * 2.6) * 0.3 : 0, 0);
    x.piernas.forEach((pierna, k) => {
      pierna.visible = true;
      pierna.rotation.x = mirando ? 0 : Math.sin(s * 9 + k * Math.PI) * 0.6;
    });
    x.brazos.forEach((brazo, k) => (brazo.rotation.x = mirando ? -1.5 : -0.5 + Math.sin(s * 9 + k * Math.PI) * 0.4));
  }

  const LUZ = { espera: C.rojo, atencion: C.oro, trabajo: "#2fae72", libre: "#b5b5b5" };
  function vaciar(grupo) {
    for (const pieza of grupo.children) pieza.geometry.dispose();
    grupo.clear();
  }
  let elegida = null;
  function actualizar(d, primera = false) {
    const abre = !primera && d.elegida && d.elegida !== elegida;
    elegida = d.elegida;
    if (abre) levantar(mesa(elegida));
    const mayor = Math.max(d.entra, d.sale, 1);
    for (const sentido of ["entra", "sale"]) cuantas[sentido] = d[sentido] > 0 && !quieta ? Math.max(1, Math.round((d[sentido] / mayor) * MONEDAS)) : 0;
    for (const x of mesas) {
      const { estado, paraTi } = d.areas.find((a) => a.area === x.area);
      x.estado = estado;
      x.luz.material.color.set(LUZ[estado]);
      vaciar(x.cosas);
      for (let k = 0; k < Math.min(paraTi, 8); k += 1) caja(x.cosas, m.papel, [0.32, 0.02, 0.24], [0.42, 0.84 + k * 0.028, 0.3], 0.008).rotation.y = Math.sin(k * 5) * 0.2;
    }
    for (let k = 0; k < Math.min(d.vencidas, 7); k += 1) caja(mesa("cobros").cosas, m.rojo, [0.07, 0.3, 0.26], [0.36 + k * 0.085, 0.98, -0.42], 0.015);
    tablero.pintar(d);
    grafica.pintar(d.dias);
    muro.pintar(d.dias);
    if (d.llega && !quieta) {
      const { x, z } = mesa(d.llega).grupo.position;
      vuelo = { desde: performance.now() / 1000 + (primera ? 0.8 : 0.1), curva: new QuadraticBezierCurve3(new Vector3(0.1, 1.7, 0.1), new Vector3(x / 2, 3.4, z / 2), new Vector3(x, 1.2, z)) };
    }
    refrescar();
  }

  // The view fits the whole floor and leaves room for the labels.
  let ancho = 1;
  let alto = 1;
  let porUnidad = 1;
  function encuadrar() {
    const grande = ancho > 640;
    // On a computer the numbers and the box to write float over the drawing. On a low screen they cover more of it.
    const encima = matchMedia("(min-width:64rem)").matches;
    const [margenX, arriba, abajo] = encima ? [56, 136, alto < 640 ? 110 : 60] : grande ? [64, 48, 24] : [8, 34, 6];
    porUnidad = Math.min((ancho - margenX * 2) / 12.4, (alto - arriba - abajo) / 8.1);
    const [w, h] = [ancho / porUnidad / 2, alto / porUnidad / 2];
    const sube = (arriba - abajo) / 2 / porUnidad;
    Object.assign(camara, { left: -w, right: w, top: h + sube, bottom: -h + sube });
    camara.position.copy(direccion).multiplyScalar(24);
    camara.position.y += 0.62;
    camara.lookAt(0, 0.62, 0);
    camara.updateProjectionMatrix();
    camara.updateMatrixWorld();
    pintor.setSize(ancho, alto, false);
  }
  const enPantalla = new Vector3();
  function etiquetar() {
    for (const etiqueta of etiquetas()) {
      const { grupo, lado } = mesa(etiqueta.dataset.area);
      const [w, h] = [etiqueta.offsetWidth, etiqueta.offsetHeight];
      const derecha = lado === "derecha";
      // Above the head of the person, or beside the desk in the front corner.
      enPantalla.set(grupo.position.x + (derecha ? 1.15 : -0.2), derecha ? 0.2 : 1.72, grupo.position.z + (derecha ? -0.55 : -0.3)).project(camara);
      let x = ((enPantalla.x + 1) / 2) * ancho;
      let y = ((1 - enPantalla.y) / 2) * alto;
      x = derecha ? x + 4 : x - w / 2 + lado * w * (ancho > 640 ? 1 : 0.5);
      y = derecha ? y : y - h - 6;
      x = Math.max(4, Math.min(ancho - w - 4, x));
      y = Math.max(8, Math.min(alto - h - 4, y));
      etiqueta.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
    // The money that comes in and goes out, over the left and right corners of the floor.
    for (const corriente of corrientes()) {
      const entra = corriente.dataset.sentido === "entra";
      enPantalla.set(entra ? -4.3 : 4.3, 0, entra ? 4.3 : -4.3).project(camara);
      const x = ((enPantalla.x + 1) / 2) * ancho - corriente.offsetWidth / 2;
      const y = ((1 - enPantalla.y) / 2) * alto - corriente.offsetHeight - (ancho > 640 ? 14 : 2);
      corriente.style.transform = `translate(${Math.round(Math.max(4, Math.min(ancho - corriente.offsetWidth - 4, x)))}px, ${Math.round(Math.min(alto - corriente.offsetHeight - 4, y))}px)`;
    }
  }

  // Who is working on the person's question: one desk, or all of them if it is for Nora.
  let encargo = null;
  const trabajando = (area) => pensando && (encargo === area || encargo === "nora");
  // Now and then, someone with something pending gets up to check it. Nobody pretends if all is up to date.
  let turno = 0;
  let siguiente = null;
  function rondar(s) {
    siguiente ??= s + 2.5;
    if (s < siguiente || mesas.some((x) => x.viaje)) return;
    siguiente = s + CADA;
    const pendientes = mesas.filter((x) => x.estado !== "libre");
    if (pendientes.length) levantar(pendientes[turno++ % pendientes.length]);
  }

  let pensando = false;
  let corriendo = false;
  let cuadro = 0;
  let anterior = 0;
  function dibujar(tiempo) {
    const s = tiempo / 1000;
    for (const [i, x] of mesas.entries()) {
      const meta = x.area === elegida ? 1 : 0;
      x.alto += (meta - x.alto) * (quieta ? 1 : 0.16);
      x.grupo.position.y = x.alto * 0.22;
      const pulso = x.estado === "espera" && !quieta ? 0.1 + Math.sin(s * 2.4) * 0.06 : 0;
      // The lamp of the open area shines brighter.
      if (x.lampara) x.lampara.intensity = LAMPARA * (1 + x.alto * 1.2);
      x.suelo.emissiveIntensity = Math.max(pulso, x.alto * 0.45);
      if (!quieta) mover(x, s, i);
    }
    for (const grupo of pizarras) grupo.scale.setScalar(grupo.scale.x + ((grupo === apuntada ? 1.12 : 1) - grupo.scale.x) * (quieta ? 1 : 0.25));
    for (const punto of ideas) {
      punto.visible = pensando;
      const a = (quieta ? 0 : s * 2.6) + (punto.userData.i * Math.PI * 2) / 3;
      punto.position.set(-0.32 + Math.cos(a) * 0.36, 2.12, -0.3 + Math.sin(a) * 0.36);
    }
    if (!quieta) {
      rondar(s);
      moverMonedas(s);
      nora.rotation.y = 0.75 + Math.sin(s * 0.5) * 0.35;
      cabezaNora.rotation.z = Math.sin(s * (pensando ? 3 : 0.9)) * 0.06;
      antena.scale.setScalar(pensando ? 1.15 + Math.sin(s * 8) * 0.25 : 1);
      const avance = vuelo ? (s - vuelo.desde) / 1.7 : 2;
      sobre.visible = avance > 0 && avance < 1;
      if (sobre.visible) {
        vuelo.curva.getPoint(avance * avance * (3 - 2 * avance), sobre.position);
        sobre.rotation.y = s * 2.4;
      }
    }
    pintor.render(mundo, camara);
  }
  // About 30 frames a second is enough for an office, and easier on the battery.
  function ciclo(tiempo) {
    if (!lienzo.isConnected) return cerrar();
    cuadro = requestAnimationFrame(ciclo);
    if (tiempo - anterior < 30) return;
    anterior = tiempo;
    dibujar(tiempo);
  }
  const refrescar = () => corriendo || dibujar(performance.now());
  function correr(si) {
    if (quieta || si === corriendo) return;
    corriendo = si;
    if (si) cuadro = requestAnimationFrame(ciclo);
    else cancelAnimationFrame(cuadro);
  }

  const rayo = new Raycaster();
  const donde = new Vector2();
  let apuntada = null;
  function piezaEn(evento) {
    const orilla = lienzo.getBoundingClientRect();
    donde.set(((evento.clientX - orilla.left) / orilla.width) * 2 - 1, 1 - ((evento.clientY - orilla.top) / orilla.height) * 2);
    rayo.setFromCamera(donde, camara);
    let pieza = rayo.intersectObjects([...mesas.map((x) => x.grupo), sala], true)[0]?.object;
    while (pieza && !pieza.userData.area && !pieza.userData.pizarra) pieza = pieza.parent;
    return pieza;
  }
  // Where a board is on the screen, so the page can open it from there.
  function orillaDe(grupo) {
    const { w, h } = grupo.userData.pizarra;
    const marcoLienzo = lienzo.getBoundingClientRect();
    const esquinas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => grupo.localToWorld(new Vector3((a * w) / 2, (b * h) / 2, 0)).project(camara));
    const xs = esquinas.map((e) => marcoLienzo.left + ((e.x + 1) / 2) * marcoLienzo.width);
    const ys = esquinas.map((e) => marcoLienzo.top + ((1 - e.y) / 2) * marcoLienzo.height);
    return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  }
  function apuntar(pieza) {
    const antes = apuntada;
    apuntada = pieza?.userData.pizarra ? pieza : null;
    lienzo.style.cursor = apuntada ? "zoom-in" : pieza ? "pointer" : "";
    if (antes !== apuntada) refrescar();
  }
  lienzo.addEventListener("pointermove", (evento) => evento.pointerType === "mouse" && apuntar(piezaEn(evento)));
  lienzo.addEventListener("pointerleave", () => apuntar(null));
  lienzo.addEventListener("click", (evento) => {
    const pieza = piezaEn(evento);
    if (pieza?.userData.pizarra) return alAbrir(pieza.userData.pizarra.vista, orillaDe(pieza));
    const area = pieza?.userData.area;
    if (area === "nora") document.querySelector(".caja textarea").focus();
    else if (area) alElegir(area);
  });

  const tamano = new ResizeObserver(([entrada]) => {
    const { width, height } = entrada.contentRect;
    if (!width || !height) return;
    [ancho, alto] = [width, height];
    encuadrar();
    etiquetar();
    refrescar();
  });
  tamano.observe(marco);
  // It stops drawing when nobody can see it, to save battery.
  let visible = false;
  const revisar = () => correr(visible && !document.hidden);
  const vista = new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting;
    revisar();
  });
  vista.observe(marco);
  document.addEventListener("visibilitychange", revisar);
  function cerrar() {
    correr(false);
    tamano.disconnect();
    vista.disconnect();
    document.removeEventListener("visibilitychange", revisar);
    pintor.dispose();
    pintor.forceContextLoss();
  }

  letrero.pintar();
  actualizar(datos, true);
  // The boards use the page's own letters, which can arrive a moment later.
  document.fonts?.load("800 40px Figtree").then(() => {
    tablero.pintar(datos);
    letrero.pintar();
    etiquetar();
    refrescar();
  });
  return {
    actualizar,
    etiquetar,
    // "area" is the desk that has to answer, or Nora, who asks everyone.
    pensar(si, area = "nora") {
      pensando = si;
      if (si) {
        encargo = area;
        for (const x of mesas) if (trabajando(x.area)) levantar(x);
      }
      refrescar();
    },
  };
}
