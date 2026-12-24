// The starter packs: for each trade, services with a price to begin with and the messages it sends most. The prices
// are round examples near the middle of U.S. price guides from 2026. The owner sees each one before it is saved.
// Services: [Spanish, English, dollars]. Messages: [title, title in English, Spanish, English].
export const PAQUETES = {
  limpieza: {
    icono: "M14 3l-4 9M7 12h7l3 9H4zM9 16v5M13 16v5",
    servicios: [
      ["Limpieza regular de casa (por visita)", "Regular house cleaning (per visit)", "180"],
      ["Limpieza profunda", "Deep cleaning", "320"],
      ["Limpieza por mudanza", "Move-in or move-out cleaning", "350"],
      ["Limpieza de oficina (por hora)", "Office cleaning (per hour)", "45"],
      ["Limpieza después de construcción", "Post-construction cleaning", "500"],
      ["Horno por dentro", "Inside of the oven", "40"],
      ["Refrigerador por dentro", "Inside of the refrigerator", "40"],
      ["Ventana por dentro (cada una)", "Inside window (each)", "8"],
    ],
    mensajes: [
      ["Confirmar la visita de mañana", "Confirm tomorrow's visit", "Hola, {cliente}:\n\nLe recordamos que mañana vamos a limpiar. ¿Hay alguien en casa para abrirnos? Si tiene mascotas, díganos dónde van a estar.\n\n{negocio}", "Hello, {cliente}:\n\nThis is a reminder that we're cleaning tomorrow. Will someone be home to let us in? If you have pets, please tell us where they'll be.\n\n{negocio}"],
      ["Vamos en camino", "We're on our way", "Hola, {cliente}:\n\nYa vamos en camino para su limpieza.\n\n{negocio}", "Hello, {cliente}:\n\nWe're on our way to your cleaning.\n\n{negocio}"],
      ["Terminamos", "We're done", "Hola, {cliente}:\n\nYa terminamos la limpieza. Si algo no quedó como esperaba, díganos hoy y lo arreglamos. Si le gustó, una reseña nos ayuda mucho.\n\n{negocio}", "Hello, {cliente}:\n\nWe finished the cleaning. If anything isn't the way you expected, tell us today and we'll fix it. If you liked it, a review helps us a lot.\n\n{negocio}"],
      ["Ofrecer limpieza fija", "Offer regular cleaning", "Hola, {cliente}:\n\n¿Le gustaría que limpiemos su casa cada semana o cada dos semanas? Así siempre tiene su lugar apartado. Dígame y le mando el precio.\n\n{negocio}", "Hello, {cliente}:\n\nWould you like us to clean your home every week or every two weeks? That way your spot is always saved. Let me know and I'll send you the price.\n\n{negocio}"],
    ],
  },
  construccion: {
    icono: "M14 4l6 6-3 3-6-6zM12 9L4 17l3 3 8-8",
    servicios: [
      ["Mano de obra (por hora)", "Labor (per hour)", "65"],
      ["Visita para revisar el trabajo", "Visit to look at the job", "95"],
      ["Pintura de un cuarto", "Painting of one room", "500"],
      ["Reparación de drywall", "Drywall repair", "350"],
      ["Instalación de una puerta", "Door installation", "400"],
      ["Instalación de piso (por pie cuadrado)", "Flooring installation (per square foot)", "6"],
      ["Instalación de azulejo (por pie cuadrado)", "Tile installation (per square foot)", "15"],
      ["Reparación de cerca", "Fence repair", "400"],
    ],
    mensajes: [
      ["Confirmar la visita de mañana", "Confirm tomorrow's visit", "Hola, {cliente}:\n\nLe confirmo que mañana paso a ver el trabajo. Si tiene fotos o medidas, mándemelas por aquí y llego más preparado.\n\n{negocio}", "Hello, {cliente}:\n\nI'm confirming that I'll come by tomorrow to look at the job. If you have photos or measurements, send them here so I arrive better prepared.\n\n{negocio}"],
      ["Mañana empezamos", "We start tomorrow", "Hola, {cliente}:\n\nMañana empezamos su trabajo. Por favor deje libre el área y mueva lo que se pueda romper. Vamos a hacer ruido durante el día.\n\n{negocio}", "Hello, {cliente}:\n\nWe're starting your job tomorrow. Please clear the area and move anything that could break. We'll be making noise during the day.\n\n{negocio}"],
      ["El cliente pidió un cambio", "The customer asked for a change", "Hola, {cliente}:\n\nRecibimos el cambio que nos pidió. Le voy a mandar un estimado nuevo con el precio. Empezamos esa parte cuando usted lo acepte por aquí.\n\n{negocio}", "Hello, {cliente}:\n\nWe got the change you asked for. I'll send you a new estimate with the price. We'll start that part once you accept it here.\n\n{negocio}"],
      ["Terminamos", "We're done", "Hola, {cliente}:\n\nYa terminamos el trabajo. ¿Cuándo puede verlo con nosotros? Si algo falta, lo anotamos y lo arreglamos. Si quedó contento, una reseña nos ayuda mucho.\n\n{negocio}", "Hello, {cliente}:\n\nWe finished the job. When can you walk through it with us? If anything is missing, we'll write it down and fix it. If you're happy with it, a review helps us a lot.\n\n{negocio}"],
    ],
  },
  comida: {
    icono: "M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16 3c-2 2-2 7 0 9v9",
    servicios: [
      ["Comida para eventos (por persona)", "Event catering (per person)", "23"],
      ["Barra de tacos (por persona)", "Taco bar (per person)", "18"],
      ["Charola para 10 personas", "Tray for 10 people", "120"],
      ["Tamales (docena)", "Tamales (dozen)", "30"],
      ["Pastel para 20 personas", "Cake for 20 people", "120"],
      ["Mesero (por hora)", "Server (per hour)", "35"],
      ["Montaje y limpieza", "Setup and cleanup", "100"],
      ["Entrega", "Delivery", "35"],
    ],
    mensajes: [
      ["Preguntar por el evento", "Ask about the event", "Hola, {cliente}:\n\nGracias por escribirnos. Para darle el precio necesito saber: la fecha y la hora, cuántas personas van, la dirección y si alguien tiene alergias a algún alimento.\n\n{negocio}", "Hello, {cliente}:\n\nThanks for writing. To give you a price I need to know: the date and time, how many people are coming, the address, and whether anyone has food allergies.\n\n{negocio}"],
      ["Confirmar el pedido de mañana", "Confirm tomorrow's order", "Hola, {cliente}:\n\nSu pedido de mañana está en marcha. ¿Siguen siendo las mismas personas y la misma dirección? Avísenos hoy si algo cambió.\n\n{negocio}", "Hello, {cliente}:\n\nYour order for tomorrow is under way. Is it still the same number of people and the same address? Let us know today if anything changed.\n\n{negocio}"],
      ["Vamos en camino", "We're on our way", "Hola, {cliente}:\n\nYa vamos en camino con su comida. ¿Quién nos recibe al llegar?\n\n{negocio}", "Hello, {cliente}:\n\nWe're on our way with your food. Who will meet us when we arrive?\n\n{negocio}"],
      ["Dar las gracias", "Say thank you", "Hola, {cliente}:\n\nGracias por dejarnos cocinar para ustedes. Si les gustó, una reseña nos ayuda mucho. Aquí estamos para la próxima.\n\n{negocio}", "Hello, {cliente}:\n\nThank you for letting us cook for you. If you enjoyed it, a review helps us a lot. We're here for the next one.\n\n{negocio}"],
    ],
  },
  guarderia: {
    icono: "M4 11l8-7 8 7v9H4zM9 20v-5h6v5M12 9v2",
    servicios: [
      ["Semana completa, bebé", "Full week, infant", "320"],
      ["Semana completa, 1 a 2 años", "Full week, ages 1 to 2", "300"],
      ["Semana completa, 3 a 5 años", "Full week, ages 3 to 5", "260"],
      ["Medio día (por semana)", "Half days (per week)", "170"],
      ["Después de la escuela (por semana)", "After school (per week)", "130"],
      ["Un día suelto", "Single day", "65"],
      ["Hora extra", "Extra hour", "20"],
      ["Inscripción del año", "Yearly registration", "75"],
    ],
    mensajes: [
      ["Bienvenida", "Welcome", "Hola, {cliente}:\n\nGracias por su confianza. Antes del primer día le voy a dar en papel el horario, lo que hay que traer y las reglas de la guardería. Escríbame si tiene preguntas.\n\n{negocio}", "Hello, {cliente}:\n\nThank you for trusting us. Before the first day I'll give you the schedule, what to bring and the daycare rules on paper. Write to me if you have questions.\n\n{negocio}"],
      ["Día cerrado", "Closed day", "Hola, {cliente}:\n\nLe aviso con tiempo que vamos a cerrar un día este mes. Le confirmo la fecha por aquí para que pueda planear.\n\n{negocio}", "Hello, {cliente}:\n\nI'm letting you know early that we'll be closed one day this month. I'll confirm the date here so you can plan.\n\n{negocio}"],
      ["Recogida tarde", "Late pickup", "Hola, {cliente}:\n\nHoy recogieron después de la hora de cierre. Entiendo que a veces pasa. Le recuerdo que la hora extra tiene un costo y aparece en su próxima factura.\n\n{negocio}", "Hello, {cliente}:\n\nToday's pickup was after closing time. I understand it happens sometimes. A reminder that the extra hour has a cost and appears on your next invoice.\n\n{negocio}"],
      ["Hay un lugar disponible", "A spot is open", "Hola, {cliente}:\n\nTenemos un lugar disponible. Si todavía lo necesita, dígame y buscamos un día para que conozca la guardería.\n\n{negocio}", "Hello, {cliente}:\n\nWe have an open spot. If you still need it, let me know and we'll find a day for you to visit the daycare.\n\n{negocio}"],
    ],
  },
  jardineria: {
    icono: "M12 21v-9M12 12c0-5 3-8 8-8 0 5-3 8-8 8M12 15c0-4-3-6-8-6 0 4 3 6 8 6",
    servicios: [
      ["Corte de pasto (por visita)", "Lawn mowing (per visit)", "55"],
      ["Poda de arbustos", "Shrub and hedge trimming", "200"],
      ["Recoger hojas", "Leaf removal", "200"],
      ["Limpieza de patio", "Yard cleanup", "250"],
      ["Fertilizante (por aplicación)", "Fertilizer (per treatment)", "80"],
      ["Aireación del pasto", "Lawn aeration", "150"],
      ["Mulch instalado (por yarda cúbica)", "Mulch, installed (per cubic yard)", "60"],
      ["Pasto nuevo instalado (por pie cuadrado)", "New sod, installed (per square foot)", "1.75"],
    ],
    mensajes: [
      ["Mañana vamos", "We're coming tomorrow", "Hola, {cliente}:\n\nMañana pasamos a trabajar en su jardín. Por favor deje abierta la entrada, guarde a sus mascotas y recoja mangueras y juguetes.\n\n{negocio}", "Hello, {cliente}:\n\nWe're coming tomorrow to work on your yard. Please leave the gate open, keep pets inside and pick up hoses and toys.\n\n{negocio}"],
      ["Cambio por lluvia", "Change because of rain", "Hola, {cliente}:\n\nPor la lluvia no podemos ir hoy. Pasamos en cuanto se seque el pasto y le avisamos antes de llegar.\n\n{negocio}", "Hello, {cliente}:\n\nBecause of the rain we can't come today. We'll come as soon as the grass dries and let you know before we arrive.\n\n{negocio}"],
      ["Terminamos", "We're done", "Hola, {cliente}:\n\nYa quedó su jardín. Si ve algo que falta, mándenos una foto hoy. Si le gustó, una reseña nos ayuda mucho.\n\n{negocio}", "Hello, {cliente}:\n\nYour yard is done. If you see anything missing, send us a photo today. If you liked it, a review helps us a lot.\n\n{negocio}"],
      ["Ofrecer trabajo de temporada", "Offer seasonal work", "Hola, {cliente}:\n\nEstamos apartando fechas para la limpieza de temporada: hojas, poda y mulch. ¿Quiere que le mande un estimado?\n\n{negocio}", "Hello, {cliente}:\n\nWe're booking dates for the seasonal cleanup: leaves, trimming and mulch. Would you like me to send you an estimate?\n\n{negocio}"],
    ],
  },
  belleza: {
    icono: "M8 8a3 3 0 1 0-6 0 3 3 0 0 0 6 0M8 17a3 3 0 1 0-6 0 3 3 0 0 0 6 0M7.5 9.5L21 18M7.5 15.5L21 7",
    servicios: [
      ["Corte de mujer", "Women's haircut", "50"],
      ["Corte de hombre", "Men's haircut", "30"],
      ["Secado y peinado", "Blowout", "35"],
      ["Tinte", "Hair color", "95"],
      ["Balayage", "Balayage", "180"],
      ["Manicure con gel", "Gel manicure", "35"],
      ["Pedicure", "Pedicure", "45"],
      ["Maquillaje para evento", "Event makeup", "120"],
    ],
    mensajes: [
      ["Confirmar la cita de mañana", "Confirm tomorrow's appointment", "Hola, {cliente}:\n\nLe recuerdo su cita de mañana. ¿Me confirma que viene? Si necesita cambiarla, avíseme hoy, por favor.\n\n{negocio}", "Hello, {cliente}:\n\nThis is a reminder of your appointment tomorrow. Can you confirm you're coming? If you need to change it, please let me know today.\n\n{negocio}"],
      ["Se abrió un espacio", "A spot opened up", "Hola, {cliente}:\n\nSe me abrió un espacio esta semana. ¿Le gustaría venir? El primero que conteste lo aparta.\n\n{negocio}", "Hello, {cliente}:\n\nA spot opened up this week. Would you like to come in? The first person to answer gets it.\n\n{negocio}"],
      ["Dar las gracias", "Say thank you", "Hola, {cliente}:\n\nGracias por venir. Si le gustó cómo quedó, una reseña o una foto nos ayuda mucho.\n\n{negocio}", "Hello, {cliente}:\n\nThank you for coming in. If you like how it turned out, a review or a photo helps us a lot.\n\n{negocio}"],
      ["Ya toca otra cita", "Time for another visit", "Hola, {cliente}:\n\nYa pasaron unas semanas desde su última cita. ¿Quiere que le aparte un espacio?\n\n{negocio}", "Hello, {cliente}:\n\nIt's been a few weeks since your last visit. Would you like me to save you a spot?\n\n{negocio}"],
    ],
  },
};
export const OFICIOS = Object.keys(PAQUETES);
