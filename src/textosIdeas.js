// The words of "Ideas de Nora". Each idea says what it saw, what to do, and later what changed with the same records.
// "x" is what a rule in datos/ideas.js found, and "va" what happened since the owner started.
import { dinero } from "./dinero.js";

const es = (v) => dinero(v, "es").replace(/\.00$/, "");
const en = (v) => dinero(v, "en").replace(/\.00$/, "");
const y = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export const IDEAS = {
  es: {
    titulo: "Ideas de Nora", texto: "Miro tus números y te digo qué puedes hacer. Tú decides.", corto: "Ideas para mi negocio",
    numeros: "Con tus números", vi: "Lo que vi", haz: "Lo que puedes hacer",
    hacer: "La voy a hacer", noSirve: "No me sirve", mas: (n) => (n === 1 ? "Otra idea" : `Otras ${n} ideas`),
    nada: "Hoy no veo nada que cambiar en tus números. Los miro cada vez que abres esta página.",
    sinDatos: "Cuando tengas tus primeras facturas, aquí verás ideas con tus números. Mientras, empieza con un consejo.",
    haciendo: "Lo que estás haciendo", empezo: (dias) => (dias < 1 ? "Empezaste hoy" : dias === 1 ? "Empezaste ayer" : `Empezaste hace ${dias} días`),
    sinCambio: "Todavía no hay cambios. Abre esta página en unos días y te digo.", listo: "Listo", termine: "Ya terminé", dejar: "Mejor no",
    dicen: "Estos números dicen qué pasó, no por qué.",
    preparado: "Lo dejé preparado", mensajePara: (nombre) => `Mensaje para ${nombre}`, mensajeListo: "Mensaje listo para enviar", eligeEnWhatsapp: "WhatsApp te pregunta a quién enviarlo. Escribe el nombre en el mensaje.",
    acciones: { facturar: "Hacer la factura", cobrar: "Revisar y enviar", seguimiento: "Anotar su respuesta", precio: "Hacer una factura", deposito: "Hacer un estimado", depende: "Escribirle a otro cliente" },
    oficio: {
      titulo: "Para tu oficio", elige: "¿A qué te dedicas?", texto: "Elígelo una vez y te doy consejos para esta época del año.", otro: "Otro oficio", otroEj: "Por ejemplo, mecánica", guardar: "Guardar",
      cambiar: "Cambiar mi oficio", mas: (n) => (n === 1 ? "Otro consejo" : `Otros ${n} consejos`), generales: "No tengo consejos solo para tu oficio, pero estos sirven para casi cualquier negocio.", nada: "Ya viste los consejos de esta época. Vuelve el próximo mes.",
    },
    pregunta: {
      titulo: "Pregúntale a Nora", texto: "Contesta con tus números y con lo que encuentra en internet.", campo: "Tu pregunta", ejemplo: "¿Cómo consigo más clientes?",
      ejemplos: { limpieza: "¿Cómo consigo más clientes de limpieza?", construccion: "¿Cómo consigo más trabajos de construcción?", comida: "¿Cómo consigo más pedidos de comida?", guarderia: "¿Cómo lleno los lugares de mi guardería?", jardineria: "¿Cómo consigo más clientes de jardinería?", belleza: "¿Cómo lleno mi agenda de citas?" },
      otras: ["¿Cómo sé si mis precios están bien?", "¿Qué hago cuando hay poco trabajo?"],
      privado: "La búsqueda en internet nunca lleva nombres de tus clientes ni tus montos. Cada pregunta cuesta unos centavos en tu cuenta de OpenAI.",
      sinClave: "Pregúntale desde ChatGPT, sin costo extra. Copia esta frase y cámbiala como quieras:", frase: (pregunta) => `@Oficina de finanzas ${pregunta}`,
      conClave: "Para preguntar aquí mismo, conecta tu clave de OpenAI.", pensando: "Buscando. Puede tardar un minuto…",
    },
    fuentes: "Fuentes", fuente: (n, titulo) => `Fuente ${n}: ${titulo}`,
    noEs: "Son ideas, no promesas de resultados. Para impuestos, préstamos o temas legales, pregúntale a un profesional.",
    tipos: {
      facturar: {
        titulo: "Haz la factura de lo que ya te aceptaron",
        vi: (x) => (x.n === 1 ? `${x.nombre} aceptó tu estimado de ${es(x.monto)} y todavía no tiene factura.` : `Te aceptaron ${x.n} estimados por ${es(x.monto)} y todavía no tienen factura.`),
        haz: () => "Mándala hoy. Mientras más pronto llega la factura, más pronto te pueden pagar.",
        va: (r) => r.n > 0 && `${r.n === r.de ? "Ya hiciste todas las facturas" : `Ya hiciste ${r.n} de ${r.de} facturas`}. Te han pagado ${es(r.monto)}.`,
      },
      cobrar: {
        titulo: "Pide lo que ya venció",
        vi: (x) => (x.n === 1 ? `${x.nombre} te debe ${es(x.monto)}. Ya venció y no le has mandado un recordatorio.` : `Tienes ${x.n} facturas vencidas sin recordatorio. Son ${es(x.monto)}.`),
        haz: () => "Manda un mensaje amable. A veces solo se les olvidó. Te lo dejo escrito para que lo revises.",
        va: (r) => r.monto > 0 && (r.monto >= r.antes ? `Te pagaron todo: ${es(r.antes)}.` : `Desde que empezaste te pagaron ${es(r.monto)} de ${es(r.antes)}.`),
      },
      seguimiento: {
        titulo: "Pregunta por tus estimados",
        vi: (x) => (x.n === 1 ? `${x.nombre} no ha contestado tu estimado de ${es(x.monto)}.` : `${x.n} clientes no han contestado sus estimados. Son ${es(x.monto)}.`),
        haz: (x) => `${x.n === 1 ? "Pregúntale si tiene dudas o quiere" : "Pregúntales si tienen dudas o quieren"} cambiar algo. Te dejo el mensaje listo.`,
        va: (r) => (r.n > 0 || r.no > 0) && `${r.n ? `${r.n === 1 ? "Uno dijo" : `${r.n} dijeron`} que sí: ${es(r.monto)}.` : ""}${r.n && r.no ? " " : ""}${r.no ? `${r.no === 1 ? "Uno dijo" : `${r.no} dijeron`} que no.` : ""}`,
      },
      volver: {
        titulo: "Escríbeles a los que no han vuelto",
        vi: (x) => (x.n === 1 ? `${x.nombre} te compró ${es(x.monto)} y no ha vuelto en ${x.dias} días.` : `${x.n} clientes que ya te pagaron no han vuelto en más de ${x.dias} días.`),
        haz: (x) => `${x.n === 1 ? "Mándale un saludo y pregunta si necesita algo. Ya te conoce" : "Mándales un saludo y pregunta si necesitan algo. Ya te conocen"}, así que es más fácil que con alguien nuevo.`,
        va: (r) => r.n > 0 && `${r.de === 1 ? "Volvió a comprarte" : `${r.n} de ${r.de} ${r.n === 1 ? "volvió" : "volvieron"} a comprarte`}: ${es(r.monto)}.`,
      },
      repetir: {
        titulo: "Convierte a un buen cliente en cliente fijo",
        vi: (x) => `${x.nombre} te compró ${x.n} veces en los últimos 4 meses.`,
        haz: () => "Ofrécele un día fijo. Para tu cliente es más cómodo y tú sabes con qué trabajo cuentas.",
        va: (r) => r.n > 0 && `Desde que empezaste, ${r.nombre} te compró ${y(r.n, "vez más", "veces más")}: ${es(r.monto)}.`,
      },
      precio: {
        titulo: "Cobra tu precio completo",
        vi: (x) => `Tu precio para "${x.nombre.es}" es ${es(x.lista)}, pero en tus últimas ${x.n} facturas cobraste ${es(x.cobras)} en promedio. Son ${es(x.monto)} menos.`,
        haz: () => "Decide si quieres cobrar el precio de tu lista o cambiar la lista. Al hacer la factura, toca el servicio y el precio sale solo.",
        va: (r) => r.n > 0 && `Desde que empezaste lo cobras a ${es(r.monto)} en promedio. Antes, a ${es(r.antes)}.`,
      },
      deposito: {
        titulo: "Pide un depósito en los trabajos grandes",
        vi: (x) => `Hiciste ${x.n} trabajos de ${es(x.grande)} o más sin pedir depósito. Son ${es(x.monto)}.`,
        haz: () => "Pide una parte antes de empezar. Así no pagas tú el material mientras esperas.",
        va: (r) => r.de > 0 && `Pediste depósito en ${r.n} de ${y(r.de, "trabajo grande", "trabajos grandes")}.`,
      },
      depende: {
        titulo: "Busca que no todo venga de un solo cliente",
        vi: (x) => `De cada $100 que recibiste en 90 días, $${x.n} vinieron de ${x.nombre}.`,
        haz: () => "Si ese cliente para, lo vas a sentir. Escríbeles esta semana a dos clientes más.",
        va: (r) => r.n !== null && `Desde que empezaste, $${r.n} de cada $100 vienen de ${r.nombre}. Antes eran $${r.antes}.`,
      },
    },
    vaConsejo: (r) => `En estos ${r.dias} días hiciste ${y(r.ahora.n, "factura", "facturas")} por ${es(r.ahora.monto)}. En los ${r.dias} días de antes, ${r.antes.n} por ${es(r.antes.monto)}.`,
    enPocas: (v) => (v.vistas.length ? v.vistas.map((x) => `- ${IDEAS.es.tipos[x.tipo].titulo}. ${IDEAS.es.tipos[x.tipo].vi(x)}`).join("\n") : v.sinDatos ? IDEAS.es.sinDatos : IDEAS.es.nada),
  },
  en: {
    titulo: "Nora's ideas", texto: "I look at your numbers and tell you what you can do. You decide.", corto: "Ideas for my business",
    numeros: "From your numbers", vi: "What I saw", haz: "What you can do",
    hacer: "I'll do it", noSirve: "Not for me", mas: (n) => (n === 1 ? "Another idea" : `${n} more ideas`),
    nada: "I don't see anything to change in your numbers today. I check them every time you open this page.",
    sinDatos: "Once you have your first invoices, you'll see ideas from your numbers here. Meanwhile, start with a tip.",
    haciendo: "What you're doing", empezo: (dias) => (dias < 1 ? "You started today" : dias === 1 ? "You started yesterday" : `You started ${dias} days ago`),
    sinCambio: "No changes yet. Open this page in a few days and I'll tell you.", listo: "Done", termine: "I'm done", dejar: "Never mind",
    dicen: "These numbers say what happened, not why.",
    preparado: "I got it ready", mensajePara: (nombre) => `Message for ${nombre}`, mensajeListo: "Message ready to send", eligeEnWhatsapp: "WhatsApp asks who to send it to. Write their name in the message.",
    acciones: { facturar: "Make the invoice", cobrar: "Review and send", seguimiento: "Note their answer", precio: "Make an invoice", deposito: "Make an estimate", depende: "Write to another customer" },
    oficio: {
      titulo: "For your trade", elige: "What do you do?", texto: "Choose it once and I'll give you tips for this time of year.", otro: "Another trade", otroEj: "For example, auto repair", guardar: "Save",
      cambiar: "Change my trade", mas: (n) => (n === 1 ? "Another tip" : `${n} more tips`), generales: "I don't have tips just for your trade, but these work for almost any business.", nada: "You've seen the tips for this season. Come back next month.",
    },
    pregunta: {
      titulo: "Ask Nora", texto: "She answers with your numbers and what she finds on the internet.", campo: "Your question", ejemplo: "How do I get more customers?",
      ejemplos: { limpieza: "How do I get more cleaning customers?", construccion: "How do I get more construction jobs?", comida: "How do I get more food orders?", guarderia: "How do I fill the spots in my daycare?", jardineria: "How do I get more lawn care customers?", belleza: "How do I fill my appointment book?" },
      otras: ["How do I know if my prices are right?", "What do I do when work is slow?"],
      privado: "The internet search never includes your customers' names or your amounts. Each question costs a few cents on your OpenAI account.",
      sinClave: "Ask her from ChatGPT, at no extra cost. Copy this line and change it as you like:", frase: (pregunta) => `@Oficina de finanzas ${pregunta}`,
      conClave: "To ask right here, connect your OpenAI key.", pensando: "Looking. It can take a minute…",
    },
    fuentes: "Sources", fuente: (n, titulo) => `Source ${n}: ${titulo}`,
    noEs: "These are ideas, not promised results. For taxes, loans or legal matters, ask a professional.",
    tipos: {
      facturar: {
        titulo: "Invoice what they already accepted",
        vi: (x) => (x.n === 1 ? `${x.nombre} accepted your estimate for ${en(x.monto)} and it still has no invoice.` : `You have ${x.n} accepted estimates for ${en(x.monto)} without an invoice.`),
        haz: () => "Send it today. The sooner the invoice arrives, the sooner they can pay you.",
        va: (r) => r.n > 0 && `${r.n === r.de ? "You made all the invoices" : `You made ${r.n} of ${r.de} invoices`}. You've been paid ${en(r.monto)}.`,
      },
      cobrar: {
        titulo: "Ask for what's overdue",
        vi: (x) => (x.n === 1 ? `${x.nombre} owes you ${en(x.monto)}. It's overdue and you haven't sent a reminder.` : `You have ${x.n} overdue invoices without a reminder. They add up to ${en(x.monto)}.`),
        haz: () => "Send a friendly message. Sometimes they just forgot. I'll write it for you to review.",
        va: (r) => r.monto > 0 && (r.monto >= r.antes ? `They paid you everything: ${en(r.antes)}.` : `Since you started, they've paid you ${en(r.monto)} of ${en(r.antes)}.`),
      },
      seguimiento: {
        titulo: "Ask about your estimates",
        vi: (x) => (x.n === 1 ? `${x.nombre} hasn't answered your estimate for ${en(x.monto)}.` : `${x.n} customers haven't answered their estimates. They add up to ${en(x.monto)}.`),
        haz: () => "Ask if they have questions or want to change something. I'll leave the message ready.",
        va: (r) => (r.n > 0 || r.no > 0) && `${r.n ? `${r.n} said yes: ${en(r.monto)}.` : ""}${r.n && r.no ? " " : ""}${r.no ? `${r.no} said no.` : ""}`,
      },
      volver: {
        titulo: "Write to customers who haven't come back",
        vi: (x) => (x.n === 1 ? `${x.nombre} bought ${en(x.monto)} from you and hasn't come back in ${x.dias} days.` : `${x.n} customers who already paid you haven't come back in more than ${x.dias} days.`),
        haz: () => "Say hello and ask if they need anything. They already know you, so it's easier than with someone new.",
        va: (r) => r.n > 0 && `${r.de === 1 ? "They bought from you again" : `${r.n} of ${r.de} bought from you again`}: ${en(r.monto)}.`,
      },
      repetir: {
        titulo: "Turn a good customer into a regular one",
        vi: (x) => `${x.nombre} bought from you ${x.n} times in the last 4 months.`,
        haz: () => "Offer them a regular day. It's easier for your customer, and you know what work you can count on.",
        va: (r) => r.n > 0 && `Since you started, ${r.nombre} bought from you ${y(r.n, "more time", "more times")}: ${en(r.monto)}.`,
      },
      precio: {
        titulo: "Charge your full price",
        vi: (x) => `Your price for "${x.nombre.en}" is ${en(x.lista)}, but on your last ${x.n} invoices you charged ${en(x.cobras)} on average. That's ${en(x.monto)} less.`,
        haz: () => "Decide if you want to charge your list price or change the list. When you make the invoice, tap the service and the price fills in.",
        va: (r) => r.n > 0 && `Since you started, you charge ${en(r.monto)} on average. Before, ${en(r.antes)}.`,
      },
      deposito: {
        titulo: "Ask for a deposit on big jobs",
        vi: (x) => `You did ${x.n} jobs of ${en(x.grande)} or more without asking for a deposit. They add up to ${en(x.monto)}.`,
        haz: () => "Ask for a part before you start. That way you don't pay for materials while you wait.",
        va: (r) => r.de > 0 && `You asked for a deposit on ${r.n} of ${y(r.de, "big job", "big jobs")}.`,
      },
      depende: {
        titulo: "Don't let everything come from one customer",
        vi: (x) => `Of every $100 you received in 90 days, $${x.n} came from ${x.nombre}.`,
        haz: () => "If that customer stops, you'll feel it. Write to two more customers this week.",
        va: (r) => r.n !== null && `Since you started, $${r.n} of every $100 comes from ${r.nombre}. Before, it was $${r.antes}.`,
      },
    },
    vaConsejo: (r) => `In these ${r.dias} days you made ${y(r.ahora.n, "invoice", "invoices")} for ${en(r.ahora.monto)}. In the ${r.dias} days before, ${r.antes.n} for ${en(r.antes.monto)}.`,
    enPocas: (v) => (v.vistas.length ? v.vistas.map((x) => `- ${IDEAS.en.tipos[x.tipo].titulo}. ${IDEAS.en.tipos[x.tipo].vi(x)}`).join("\n") : v.sinDatos ? IDEAS.en.sinDatos : IDEAS.en.nada),
  },
};

// The messages an idea leaves ready, in the customer's language. The person sends them.
const escrito = ({ nombre, idioma, negocio }, enEspanol, enIngles) => [idioma === "en" ? `Hello, ${nombre}:` : `Hola, ${nombre}:`, idioma === "en" ? enIngles : enEspanol, negocio.nombre].join("\n\n");
export const MENSAJES = {
  seguimiento: (e, negocio) => escrito({ nombre: e.cliente, idioma: e.cliente_idioma, negocio },
    `Le escribo por el estimado ${e.codigo} de ${dinero(e.total_centavos, "es")}. ¿Tiene alguna pregunta o quiere cambiar algo? Con gusto lo ajustamos.`,
    `I'm writing about estimate ${e.codigo} for ${dinero(e.total_centavos, "en")}. Do you have any questions, or would you like to change something? We're happy to adjust it.`),
  volver: (c, negocio) => escrito({ ...c, negocio },
    "Hace tiempo que no nos vemos y quería saludarle. ¿Necesita ayuda con algo en estos días? Tengo espacio y con gusto le atiendo.",
    "It's been a while and I wanted to say hello. Do you need help with anything these days? I have openings and I'd be glad to help."),
  repetir: (c, negocio) => escrito({ ...c, negocio },
    "Gracias por llamarnos otra vez. ¿Le gustaría que le aparte un día fijo? Así siempre tiene su lugar y no tiene que llamar cada vez. Dígame cada cuánto le conviene.",
    "Thank you for calling us again. Would you like me to save you a regular day? That way your spot is always ready and you don't have to call each time. Tell me how often works for you."),
};
