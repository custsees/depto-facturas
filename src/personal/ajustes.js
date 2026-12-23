// Los cambios de este negocio. Una actualización nunca toca la carpeta src/personal/.
// Todo es opcional: lo que se deja vacío usa el diseño y los textos originales.
export default {
  // Colores en formato #RRGGBB: marca, boton, papel, facturas, cobros, pagos, cuentas, flujo.
  colores: {},
  // Los mismos nombres, para quien usa la pantalla oscura.
  coloresOscuros: {},
  // Nombres del equipo: { cobros: "Carmen" }.
  equipo: {},
  // Textos de src/textos.js que cambian: { hablarEj: "¿En qué te ayudo?" }.
  textos: { es: {}, en: {} },
  // Cómo debe trabajar el equipo en este negocio. No cambia sus límites.
  instrucciones: "",
  // Reglas de estilo que se agregan al final.
  css: "",
  // Tablas propias que deben entrar en la copia de seguridad: { mi_vehiculos: ["vehiculo_id", "placa"] }.
  tablas: {},
};
