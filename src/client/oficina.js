// The finance office in 3D. What piles up, lights up or flies here comes from real records: a sheet per draft,
// a red folder per overdue invoice, the 30 days on the walls, and an envelope when a task is done.
import {
  AmbientLight, BoxGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFShadowMap, PlaneGeometry, QuadraticBezierCurve3, Raycaster,
  RoundedBoxGeometry, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "./three.js";

const PASO = 2.7;
// Where each desk stands around Nora, and where its label goes: above the desk or to its right.
const MESAS = {
  facturas: { lugar: [-1, 0], color: "#3f7fd6", piso: "#cfe0f7", piel: "#c98f66", lado: 0 },
  cobros: { lugar: [0, -1], color: "#ee6a4d", piso: "#fbd8cf", piel: "#8d5a3b", lado: 0 },
  pagos: { lugar: [-1, 1], color: "#2f9e6b", piso: "#cdeadb", piel: "#e0ac85", lado: -0.35 },
  cuentas: { lugar: [1, -1], color: "#e0a126", piso: "#f8e6b9", piel: "#a86f4a", lado: 0.35 },
  flujo: { lugar: [1, 1], color: "#8467d7", piso: "#dfd6f7", piel: "#70452c", lado: "derecha" },
};
const C = { blanco: "#ffffff", gris: "#c5d0cb", oscuro: "#25332e", hoja: "#4c9b62", tallo: "#e9efec", rojo: "#c9352b", marca: "#ff6b3d", oro: "#f0b63a", papel: "#fffdf6" };

export function crearOficina({ lienzo, marco, etiquetas, datos, quieta, oscura, alElegir }) {
  const pintor = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "low-power" });
  pintor.setPixelRatio(Math.min(devicePixelRatio, 2));
  pintor.shadowMap.enabled = true;
  pintor.shadowMap.type = PCFShadowMap;

  const mundo = new Scene();
  const camara = new OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const direccion = new Vector3(1, 0.84, 1).normalize();
  const oficina = new Group();
  mundo.add(oficina, new AmbientLight("#ffffff", oscura ? 0.7 : 0.85), new HemisphereLight("#ffffff", "#cfdcd6", oscura ? 0.7 : 0.95));
  const sol = new DirectionalLight("#fff6e8", oscura ? 1.5 : 1.75);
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
        pluma.fillStyle = "#ffffff";
        pluma.fillRect(0, 0, ancho, alto);
        dibujar(pluma, ...valores);
        textura.needsUpdate = true;
      },
    };
  }
  const letra = (p, peso, tamano) => (p.font = `${peso} ${tamano}px Figtree, system-ui, sans-serif`);
  function barras(p, dias, x, y, ancho, alto) {
    const mayor = Math.max(...dias.map(Math.abs), 1);
    const [sobre, bajo] = [Math.max(...dias, 0) / mayor, Math.max(...dias.map((d) => -d), 0) / mayor];
    const unidad = alto / (sobre + bajo || 1);
    const base = y + sobre * unidad;
    dias.forEach((d, i) => {
      const largo = Math.max((Math.abs(d) / mayor) * unidad, 2);
      p.fillStyle = d < 0 ? C.rojo : "#8467d7";
      p.fillRect(x + (i * ancho) / dias.length, d < 0 ? base : base - largo, (ancho / dias.length) * 0.68, largo);
    });
    p.fillStyle = "#9aa8a2";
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
  caja(oficina, material(oscura ? "#33443d" : "#dbe8e2"), [LARGO, 0.34, LARGO], [0, -0.19, 0], 0.16);
  caja(oficina, material(oscura ? "#22302a" : "#b3c8be"), [LARGO - 0.12, 0.3, LARGO - 0.12], [0, -0.42, 0], 0.14);
  const raya = material(oscura ? "#3d5048" : "#c6d6ce");
  for (const lado of [-0.5, 0.5]) {
    poner(oficina, new BoxGeometry(LARGO - 0.7, 0.006, 0.03), raya, 0, -0.017, lado * PASO).castShadow = false;
    poner(oficina, new BoxGeometry(0.03, 0.006, LARGO - 0.7), raya, lado * PASO, -0.017, 0).castShadow = false;
  }

  const mesas = Object.entries(MESAS).map(([area, { lugar, color: original, piso: claro, piel, lado }], i) => {
    // The owner can choose the color of each area. The floor follows it.
    const color = datos.colores?.[area] ?? original;
    const piso = datos.colores?.[area] ? new Color(color).lerp(new Color("#ffffff"), 0.72) : claro;
    const grupo = new Group();
    grupo.position.set(lugar[0] * PASO, 0, lugar[1] * PASO);
    grupo.userData.area = area;
    oficina.add(grupo);
    const suyo = material(color);
    const suelo = material(oscura ? new Color(piso).lerp(new Color(color), 0.45).multiplyScalar(0.7) : piso, { emissive: color, emissiveIntensity: 0 });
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
    for (const x of [-1, 1]) poner(persona, new CapsuleGeometry(0.06, 0.26, 6, 12), suyo, x * 0.23, 0.86, 0.14).rotation.x = -1.05;
    const cabeza = new Group();
    cabeza.position.y = 1.31;
    poner(cabeza, new SphereGeometry(0.2, 26, 20), material(piel), 0, 0, 0);
    const pelo = material(["#2a201b", "#1d1a19", "#6b3f22", "#33302e", "#1f1716"][i]);
    poner(cabeza, new SphereGeometry(0.213, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), pelo, 0, 0.02, -0.025).rotation.x = -0.32;
    if (i % 2 === 0) poner(cabeza, new SphereGeometry(0.11, 16, 12), pelo, 0, 0.17, -0.15);
    for (const x of [-0.07, 0.07]) poner(cabeza, new SphereGeometry(0.021, 10, 8), m.oscuro, x, 0.005, 0.19);
    persona.add(cabeza);
    persona.position.set(-0.2, 0, -0.34);
    grupo.add(persona);
    const luz = poner(grupo, new SphereGeometry(0.075, 18, 14), new MeshBasicMaterial({ color: C.gris }), 0.72, 1.0, 0.42);
    luz.castShadow = false;
    const cosas = new Group();
    grupo.add(cosas);
    return { area, grupo, suelo, persona, cabeza, luz, cosas, lado, alto: 0, estado: "libre", punto: new Vector3() };
  });
  const mesa = (area) => mesas.find((x) => x.area === area);

  // Things on each desk that say what it does.
  const tabla = mesa("flujo");
  const grafica = pintura(320, 200, (p, dias) => barras(p, dias, 22, 24, 276, 150));
  caja(tabla.grupo, m.oscuro, [1.24, 0.8, 0.05], [0.2, 1.62, -1.02], 0.03);
  poner(tabla.grupo, new PlaneGeometry(1.16, 0.72), grafica.mat, 0.2, 1.62, -0.99).castShadow = false;
  for (const x of [-0.3, 0.7]) caja(tabla.grupo, m.gris, [0.05, 1.25, 0.05], [x, 0.65, -1.03]);
  const hojaMes = pintura(160, 160, (p) => {
    p.fillStyle = MESAS.cuentas.color;
    p.fillRect(0, 0, 160, 38);
    p.fillStyle = "#c9d3ce";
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
  caja(sala, material(oscura ? "#5a3a2c" : "#ffe7dc"), [PASO - 0.1, 0.16, PASO - 0.1], [0, 0.06, 0], 0.1);
  const vidrio = new MeshStandardMaterial({ color: "#dff1ea", transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });
  const borde = PASO / 2 - 0.12;
  for (const [medidas, lugar] of [[[borde * 2, 1.9, 0.04], [0, 1.08, -borde]], [[0.04, 1.9, borde * 2], [-borde, 1.08, 0]]]) {
    poner(sala, new BoxGeometry(...medidas), vidrio, ...lugar).castShadow = false;
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1]]) caja(sala, m.blanco, [0.07, 2.0, 0.07], [x * borde, 1.1, z * borde], 0.02);
  const tablero = pintura(640, 330, (p, d) => {
    p.fillStyle = "#56635e";
    letra(p, 600, 46);
    p.fillText(d.etiqueta, 36, 84, 568);
    p.fillStyle = "#15211d";
    letra(p, 800, 132);
    p.fillText(d.monto.replace(/\.00$/, ""), 32, 232, 576);
    p.fillStyle = C.marca;
    p.fillRect(36, 274, 120, 14);
  });
  caja(sala, m.oscuro, [1.94, 1.04, 0.05], [0.05, 1.42, -borde + 0.06], 0.03);
  poner(sala, new PlaneGeometry(1.86, 0.96), tablero.mat, 0.05, 1.42, -borde + 0.092).castShadow = false;
  const muro = pintura(560, 300, (p, dias) => barras(p, dias, 30, 30, 500, 240));
  caja(sala, m.oscuro, [0.05, 0.92, 1.66], [-borde + 0.06, 1.42, 0.05], 0.03);
  const plano = poner(sala, new PlaneGeometry(1.58, 0.84), muro.mat, -borde + 0.092, 1.42, 0.05);
  plano.rotation.y = Math.PI / 2;
  plano.castShadow = false;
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

  const LUZ = { espera: C.rojo, atencion: C.oro, trabajo: "#2fae72", libre: "#aebbb5" };
  function vaciar(grupo) {
    for (const pieza of grupo.children) pieza.geometry.dispose();
    grupo.clear();
  }
  let elegida = null;
  function actualizar(d, primera = false) {
    elegida = d.elegida;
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
    const [margenX, arriba, abajo] = grande ? [56, 112, 60] : [8, 34, 6];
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
      x.suelo.emissiveIntensity = Math.max(pulso, x.alto * 0.45);
      if (quieta) continue;
      x.cabeza.rotation.y = Math.sin(s * 0.6 + i * 2.1) * 0.35;
      x.cabeza.rotation.x = x.estado === "trabajo" ? 0.12 + Math.sin(s * 5 + i) * 0.03 : 0;
      x.persona.position.y = Math.sin(s * 1.7 + i) * 0.012;
    }
    for (const punto of ideas) {
      punto.visible = pensando;
      const a = (quieta ? 0 : s * 2.6) + (punto.userData.i * Math.PI * 2) / 3;
      punto.position.set(-0.32 + Math.cos(a) * 0.36, 2.12, -0.3 + Math.sin(a) * 0.36);
    }
    if (!quieta) {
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
  function areaEn(evento) {
    const orilla = lienzo.getBoundingClientRect();
    donde.set(((evento.clientX - orilla.left) / orilla.width) * 2 - 1, 1 - ((evento.clientY - orilla.top) / orilla.height) * 2);
    rayo.setFromCamera(donde, camara);
    let pieza = rayo.intersectObjects([...mesas.map((x) => x.grupo), sala], true)[0]?.object;
    while (pieza && !pieza.userData.area) pieza = pieza.parent;
    return pieza?.userData.area;
  }
  lienzo.addEventListener("pointermove", (evento) => {
    if (evento.pointerType === "mouse") lienzo.style.cursor = areaEn(evento) ? "pointer" : "";
  });
  lienzo.addEventListener("click", (evento) => {
    const area = areaEn(evento);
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

  actualizar(datos, true);
  // The boards use the page's own letters, which can arrive a moment later.
  document.fonts?.load("800 40px Figtree").then(() => {
    tablero.pintar(datos);
    etiquetar();
    refrescar();
  });
  return {
    actualizar,
    etiquetar,
    pensar(si) {
      pensando = si;
      refrescar();
    },
  };
}
