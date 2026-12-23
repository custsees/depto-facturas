// The office map in 3D. What moves or piles up here comes from real records: one sheet per decision that
// waits, one red folder per overdue invoice, and a parcel only right after something was saved.
import {
  AmbientLight, BoxGeometry, CanvasTexture, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group,
  HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, QuadraticBezierCurve3, Raycaster, Scene,
  ShadowMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "./three.js";

const PASO = 2.75;
// This department has the front corner. Nora is in the middle and the other tiles are doors to come.
const LUGARES = [[1, 1], [0, 1], [-1, 1], [1, 0], [-1, 0], [1, -1], [0, -1], [-1, -1]];
const C = {
  piso: "#efe8da", encendido: "#ff8a4f", apagado: "#ddd5c4", base: "#d9cfbd", madera: "#c79a6b", oscuro: "#2b2c29", papel: "#fffdf6",
  marca: "#e85a1f", verde: "#6f9473", azul: "#5f86a8", amarillo: "#e7b549", rojo: "#b3261e", mudo: "#cfc6b4",
};
const COLOR_ESTADO = { espera: C.marca, trabajo: C.verde, libre: C.mudo };

export function crearOficina({ lienzo, marco, datos, quieta, alElegir }) {
  const pintor = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "low-power" });
  pintor.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  pintor.shadowMap.enabled = true;
  pintor.shadowMap.type = PCFShadowMap;

  const mundo = new Scene();
  const camara = new PerspectiveCamera(26, 1, 0.1, 100);
  const oficina = new Group();
  mundo.add(oficina, new AmbientLight("#fff4e4", 0.7), new HemisphereLight("#ffffff", "#d8b893", 1.1));
  const sol = new DirectionalLight("#fff1da", 2.4);
  sol.position.set(6, 11, 4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0008;
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 });
  mundo.add(sol);

  const material = (color, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.82, ...extra });
  const m = Object.fromEntries(Object.entries(C).map(([nombre, color]) => [nombre, material(color)]));
  const poner = (padre, geometria, mat, x, y, z) => {
    const pieza = new Mesh(geometria, mat);
    pieza.position.set(x, y, z);
    pieza.castShadow = pieza.receiveShadow = true;
    padre.add(pieza);
    return pieza;
  };
  const caja = (padre, mat, medidas, lugar) => poner(padre, new BoxGeometry(...medidas), mat, ...lugar);

  function pantalla(ancho, alto, dibujar) {
    const hoja = document.createElement("canvas");
    hoja.width = ancho;
    hoja.height = alto;
    const pluma = hoja.getContext("2d");
    pluma.fillStyle = "#fff8ec";
    pluma.fillRect(0, 0, ancho, alto);
    dibujar(pluma);
    const textura = new CanvasTexture(hoja);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 4;
    return new MeshStandardMaterial({ map: textura, emissiveMap: textura, emissive: new Color("#ffffff"), emissiveIntensity: 0.55 });
  }

  function persona(camisa, piel) {
    const grupo = new Group();
    poner(grupo, new CapsuleGeometry(0.17, 0.3, 6, 14), camisa, 0, 0.62, 0);
    const cabeza = poner(grupo, new SphereGeometry(0.155, 20, 16), material(piel), 0, 1.06, 0);
    poner(grupo, new SphereGeometry(0.165, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), m.oscuro, 0, 1.085, -0.012).rotation.x = -0.32;
    return { grupo, cabeza };
  }

  function escritorio(padre, ancho, z) {
    caja(padre, m.madera, [ancho, 0.08, 0.8], [0, 0.72, z]);
    for (const x of [-1, 1]) for (const dz of [-0.32, 0.32]) caja(padre, m.oscuro, [0.06, 0.62, 0.06], [x * (ancho / 2 - 0.09), 0.4, z + dz]);
  }

  caja(oficina, m.base, [PASO * 3 + 0.35, 0.3, PASO * 3 + 0.35], [0, -0.22, 0]);
  const suelo = new Mesh(new CylinderGeometry(9, 9, 0.01, 48), new ShadowMaterial({ opacity: 0.16 }));
  suelo.position.y = -0.38;
  suelo.receiveShadow = true;
  oficina.add(suelo);

  const pisos = LUGARES.map(([columna, fila], n) => {
    const piso = new Group();
    piso.position.set(columna * PASO, 0, fila * PASO);
    piso.userData.n = n;
    const base = material(n ? C.apagado : C.piso);
    caja(piso, base, [PASO - 0.16, 0.2, PASO - 0.16], [0, 0, 0]);
    oficina.add(piso);
    // A department that isn't installed yet is an empty desk with a closed box.
    if (n) {
      escritorio(piso, 1.7, 0.1);
      caja(piso, m.mudo, [0.5, 0.34, 0.42], [0, 0.93, 0.1]);
      caja(piso, m.papel, [0.1, 0.345, 0.43], [0, 0.93, 0.1]);
    }
    return { piso, base, alto: 0 };
  });

  // Our department: two agents, their screens, the board with the real amount and today's papers.
  const mio = pisos[0].piso;
  escritorio(mio, 2.3, 0.35);
  const agentes = datos.agentes.map((estado, i) => {
    const x = i ? 0.58 : -0.58;
    const { grupo, cabeza } = persona(i ? m.azul : m.verde, i ? "#c98f66" : "#8d5a3b");
    grupo.position.set(x, 0.12, -0.25);
    mio.add(grupo);
    caja(mio, m.oscuro, [0.6, 0.38, 0.05], [x, 1.02, 0.42]);
    caja(mio, m.oscuro, [0.08, 0.14, 0.08], [x, 0.8, 0.4]);
    caja(
      mio,
      pantalla(128, 80, (p) => {
        p.fillStyle = C.marca;
        p.fillRect(10, 10, 44, 8);
        p.fillStyle = "#3d4a40";
        for (let k = 0; k < (i ? 6 : 4); k += 1) i ? p.fillRect(12 + k * 18, 70 - 12 - ((k * 17) % 32), 11, 12 + ((k * 17) % 32)) : p.fillRect(10, 28 + k * 12, 60 + ((k * 23) % 44), 5);
      }),
      [0.54, 0.32, 0.02],
      [x, 1.02, 0.45],
    );
    // A light over each agent: orange waits for the person, green worked minutes ago, grey is free.
    const luz = poner(mio, new SphereGeometry(0.07, 16, 12), material(COLOR_ESTADO[estado], { emissive: COLOR_ESTADO[estado], emissiveIntensity: estado === "libre" ? 0 : 0.6 }), x, 1.62, -0.25);
    return { grupo, cabeza, luz, estado };
  });
  const tablero = pantalla(512, 224, (p) => {
    p.fillStyle = "#5d5a51";
    p.font = "34px system-ui, sans-serif";
    p.fillText(datos.etiqueta, 32, 66, 448);
    p.fillStyle = "#1a1b18";
    p.font = "600 92px system-ui, sans-serif";
    p.fillText(datos.monto.replace(/\.00$/, ""), 30, 168, 452);
  });
  for (const x of [-0.85, 0.85]) caja(mio, m.oscuro, [0.05, 1.7, 0.05], [x, 0.9, -1.1]);
  caja(mio, m.oscuro, [2.1, 0.94, 0.05], [0, 2.05, -1.09]);
  caja(mio, tablero, [2.02, 0.86, 0.02], [0, 2.05, -1.055]);
  for (let hoja = 0; hoja < Math.min(datos.pendientes, 8); hoja += 1) caja(mio, m.papel, [0.32, 0.025, 0.42], [0, 0.775 + hoja * 0.032, 0.42]).rotation.y = Math.sin(hoja * 5) * 0.16;
  for (let carpeta = 0; carpeta < Math.min(datos.vencidas, 5); carpeta += 1) caja(mio, m.rojo, [0.09, 0.38, 0.3], [0.62 + carpeta * 0.12, 0.29, 0.98]);

  // Nora, at her round table in the middle.
  caja(oficina, material("#f8d9c2"), [PASO - 0.16, 0.2, PASO - 0.16], [0, 0, 0]);
  poner(oficina, new CylinderGeometry(0.62, 0.62, 0.09, 40), m.papel, -0.35, 0.72, -0.35);
  poner(oficina, new CylinderGeometry(0.1, 0.28, 0.62, 24), m.oscuro, -0.35, 0.38, -0.35);
  const nora = new Group();
  poner(nora, new CylinderGeometry(0.19, 0.33, 0.52, 28), m.marca, 0, 0.42, 0);
  poner(nora, new SphereGeometry(0.05, 14, 12), m.verde, 0, 0.54, 0.22);
  const cabezaNora = new Group();
  cabezaNora.position.y = 0.95;
  nora.add(cabezaNora);
  poner(cabezaNora, new SphereGeometry(0.34, 32, 24), m.marca, 0, 0, 0).scale.set(1.12, 0.84, 0.86);
  poner(cabezaNora, new SphereGeometry(0.28, 28, 20), m.papel, 0, -0.01, 0.075).scale.set(1.08, 0.72, 0.86);
  for (const x of [-0.11, 0.11]) {
    poner(cabezaNora, new SphereGeometry(0.036, 12, 10), m.oscuro, x, 0.01, 0.3).scale.set(0.8, 1.3, 0.6);
    poner(cabezaNora, new CylinderGeometry(0.12, 0.12, 0.1, 22), m.oscuro, x * 3.5, 0, 0).rotation.z = Math.PI / 2;
    poner(cabezaNora, new CapsuleGeometry(0.02, 0.1, 4, 8), m.verde, x * 0.7, 0.36, 0).rotation.z = x * -3;
    poner(nora, new CapsuleGeometry(0.055, 0.26, 4, 10), m.oscuro, x * 3, 0.46, 0.06).rotation.set(-0.5, 0, x * 5);
    poner(nora, new CapsuleGeometry(0.075, 0.06, 4, 10), m.oscuro, x, 0.1, 0.03);
  }
  nora.position.set(0.5, 0.12, 0.5);
  nora.rotation.y = 0.7;
  nora.scale.setScalar(1.15);
  oficina.add(nora);

  // The parcel that goes from our desk to Nora when the page opens after saving something.
  const paquete = caja(oficina, m.marca, [0.3, 0.06, 0.38], [0, 1, 0]);
  paquete.visible = false;
  const vuelo = new QuadraticBezierCurve3(new Vector3(PASO, 1.2, PASO), new Vector3(1.8, 3, 1.7), new Vector3(0.5, 1.7, 0.5));

  const VISTAS = { cerca: { centro: new Vector3(1.7, 0.85, 1.7), radio: 13.2 }, lejos: { centro: new Vector3(0, -0.1, 0), radio: 20.8 } };
  const centro = VISTAS.cerca.centro.clone();
  let radio = VISTAS.cerca.radio;
  let vista = VISTAS.cerca;
  let elegido = 0;
  let cuadro = 0;
  let corriendo = false;
  let inicio = null;
  const puntero = new Vector2();
  const giro = new Vector2();
  const direccion = new Vector3(0.62, 0.62, 0.95).normalize();
  const encendido = new Color(C.encendido);

  function dibujar(tiempo) {
    const s = tiempo / 1000;
    inicio ??= s;
    const suave = quieta ? 1 : 0.07;
    centro.lerp(vista.centro, suave);
    const distancia = vista.radio * Math.max(1, 1.25 / camara.aspect);
    radio += (distancia - radio) * suave;
    camara.position.copy(direccion).multiplyScalar(radio).add(centro);
    camara.lookAt(centro);
    pisos.forEach((p, n) => {
      p.alto += ((n === elegido ? 1 : 0) - p.alto) * (quieta ? 1 : 0.12);
      p.piso.position.y = p.alto * 0.3;
      p.base.color.set(n ? C.apagado : C.piso).lerp(encendido, p.alto);
    });
    if (!quieta) {
      agentes.forEach((a, i) => {
        a.cabeza.rotation.y = Math.sin(s * 0.7 + i * 2) * 0.35;
        a.grupo.position.y = 0.12 + Math.sin(s * 1.6 + i) * 0.012;
        if (a.estado === "espera") a.luz.scale.setScalar(1 + Math.sin(s * 3) * 0.14);
      });
      nora.rotation.y = 0.7 + Math.sin(s * 0.45) * 0.4;
      cabezaNora.rotation.z = Math.sin(s * 0.9) * 0.06;
      const avance = (s - inicio - 0.9) / 1.8;
      paquete.visible = datos.movio && avance > 0 && avance < 1;
      if (paquete.visible) {
        vuelo.getPoint(avance * avance * (3 - 2 * avance), paquete.position);
        paquete.rotation.y = s * 2;
      }
      giro.lerp(puntero, 0.05);
      oficina.rotation.y = giro.x * 0.12;
    }
    pintor.render(mundo, camara);
  }
  function ciclo(tiempo) {
    dibujar(tiempo);
    cuadro = requestAnimationFrame(ciclo);
  }
  const refrescar = () => corriendo || dibujar(performance.now());
  function correr(si) {
    if (quieta || si === corriendo) return;
    corriendo = si;
    if (si) cuadro = requestAnimationFrame(ciclo);
    else cancelAnimationFrame(cuadro);
  }

  const rayo = new Raycaster();
  function pisoEn(evento) {
    const caja = lienzo.getBoundingClientRect();
    rayo.setFromCamera(new Vector2(((evento.clientX - caja.left) / caja.width) * 2 - 1, 1 - ((evento.clientY - caja.top) / caja.height) * 2), camara);
    let pieza = rayo.intersectObjects(pisos.map((p) => p.piso), true)[0]?.object;
    while (pieza && pieza.userData.n === undefined) pieza = pieza.parent;
    return pieza?.userData.n;
  }
  lienzo.addEventListener("pointermove", (evento) => {
    if (evento.pointerType !== "mouse") return;
    const caja = lienzo.getBoundingClientRect();
    puntero.set(((evento.clientX - caja.left) / caja.width) * 2 - 1, 0);
    lienzo.style.cursor = pisoEn(evento) === undefined ? "" : "pointer";
  });
  lienzo.addEventListener("pointerleave", () => puntero.set(0, 0));
  lienzo.addEventListener("click", (evento) => {
    const n = pisoEn(evento);
    if (n !== undefined) alElegir(n);
  });

  new ResizeObserver(([entrada]) => {
    const { width, height } = entrada.contentRect;
    if (!width || !height) return;
    pintor.setSize(width, height, false);
    camara.aspect = width / height;
    camara.updateProjectionMatrix();
    refrescar();
  }).observe(marco);
  // It stops drawing when nobody can see it, to save battery.
  let visible = false;
  const revisar = () => correr(visible && !document.hidden);
  new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting;
    revisar();
  }).observe(marco);
  document.addEventListener("visibilitychange", revisar);

  return {
    elegir(n) {
      elegido = n;
      refrescar();
    },
    alejar(si) {
      vista = si ? VISTAS.lejos : VISTAS.cerca;
      refrescar();
    },
  };
}
