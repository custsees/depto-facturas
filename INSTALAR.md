# Instalar la Oficina de finanzas

Guía para ChatGPT. La persona que instala no programa: háblale en su idioma, con frases cortas y sin pedirle comandos.

El código ya está terminado. **Cópialo tal como está. No lo escribas de nuevo, no lo rediseñes y no agregues paquetes.** Ya es compatible con Sites y con MCP 2026-07-28: no cambies código por precaución. Si un error real te obliga a cambiar algo, haz solo ese cambio y anota el error en el informe.

## Parte 1. Crear el sitio

1. Di en una frase qué vas a hacer: crear un sitio privado con una oficina de finanzas: facturas, cobros, pagos, cuentas y flujo de efectivo.
2. Descomprime el archivo ZIP que adjuntó la persona y copia su contenido en un proyecto nuevo, menos `anteriores.json`, que solo sirve para actualizar. No lo busques en GitHub. Si no ves el ZIP, detente y pide que lo adjunte: se descarga en https://comunidad.nuestraoferta.online/mis-departamentos. `src/client/three.js` es un archivo grande de una biblioteca: cópialo, no lo leas ni lo resumas.
3. Comprueba el código con `npm test`. Todas las pruebas deben pasar. No hace falta instalar paquetes.
4. Construye con `npm run build`. El resultado queda en `dist/`.
5. Usa Sites para crear un **sitio nuevo** llamado **Oficina de finanzas**. No uses ni cambies ningún otro sitio de la persona. Si un intento anterior de esta guía dejó uno sin publicar, pregunta si quiere continuar en ese. `.openai/hosting.json` pide una base de datos con el nombre `DB`; las tablas están en `drizzle/`.
6. Deja el acceso **solo para la persona dueña**.
7. Publica y da la dirección. Pide a la persona que la abra y toque **Prefiero ver un ejemplo primero**. Debe aparecer **Te deben $2,740** y el dibujo de la oficina con cinco áreas. Pide que toque **¿Quién me debe?**: debe salir una respuesta en la misma página. Si falta el dibujo, la oficina funciona igual: anótalo en el informe.

## Parte 2. Conectar el asistente de ChatGPT

Empieza solo cuando la Parte 1 funcione. No tiene costo extra: la persona pide trabajo desde un chat y lo aprueba en su página.

1. El sitio ya responde como servidor MCP en `/mcp`, con veintidós herramientas y una tarjeta. `.openai/hosting.json` ya lo declara. Si Sites todavía no creó el plugin, complétalo según sus instrucciones actuales y publica otra vez.
2. Muestra la tarjeta del plugin y pide a la persona que toque **Install**. Si Sites responde que ya está instalado, díselo y sigue.
3. Pide a la persona que abra **Mi negocio** en el sitio, elija **Borradores** y guarde. Al principio el equipo solo puede leer, y solo la persona puede cambiarlo.
4. Pide a la persona que abra un chat nuevo, escriba `@`, elija **Oficina de finanzas** y envíe: *Prepara un recordatorio amable para la factura EJ-003 y guárdalo.*
5. Pide a la persona que actualice su oficina. Debe aparecer un recordatorio nuevo en **Necesita tu decisión**. Solo la persona puede aprobarlo, y ella misma lo envía.
6. Pide que escriba en otro chat: *@Oficina de finanzas ¿Qué está pasando en mi oficina?* Debe contar qué hay para hoy y cómo va cada área. En **Mi negocio** hay más frases listas para copiar.

## Parte 3. Conectar OpenAI (opcional)

Con esto la persona pregunta con sus palabras y pide tareas dentro de su sitio. Se cobra por uso, aparte de ChatGPT. Pregunta si quiere hacerlo ahora o después. Si dice que después, termina aquí: todo lo demás ya funciona.

La clave es secreta. **Nunca pidas que la pegue en el chat**, y no la escribas en el código ni en `.openai/hosting.json`.

1. Pide a la persona que abra **Mi negocio** en su sitio y toque **Conectar mi clave**. Esa página la guía en cuatro pasos, con los enlaces. Acompáñala si se detiene en alguno.
2. Los tres primeros son suyos: revisar su saldo en OpenAI, crear la clave con un límite mensual, y guardarla en ChatGPT, en **Sites**, este sitio, **Más acciones** (More actions), **Configuración** (Settings), **Variables de entorno**, **Agregar variable**. En la columna **Clave** va el nombre exacto, `OPENAI_API_KEY`; en **Valor** va la clave, y **Secreto** queda encendido. Pídele que te avise cuando la guarde, sin decirte la clave.
3. **Publica el sitio otra vez**, sin cambiar nada. El sitio no ve un secreto nuevo hasta que se publica de nuevo.
4. Pide que toque **Ya publiqué, revisar**. Debe decir **Tu clave funciona** y mostrar una respuesta. Si dice otra cosa, la misma página explica qué arreglar.
5. Pide que siga con **Qué hacer ahora**, en esa misma página.

El sitio usa el modelo `gpt-6.1-terra`. Para usar otro, la persona agrega una variable con el nombre `OPENAI_MODEL`.

## Antes de usarlo con datos reales

Dile esto a la persona, con tus palabras:

- No guardes números de tarjeta, datos de salud, números de Seguro Social ni información de niños.
- Descarga una copia cada semana en **Mi negocio**. Sites no hace copias por ti.
- Esto lleva cuentas, pero no da consejo de impuestos, legal ni financiero.
- Cuando quieras empezar, toca **Empezar con mi negocio**. Los ejemplos se quitan solos.

## Actualizar una oficina que ya existe

No uses esta guía. Sigue [ACTUALIZAR.md](ACTUALIZAR.md), que conserva los datos y los cambios de la persona.

## Si algo falla

**`Could not resolve host`:** este chat no tiene conexión con el servidor de Sites. Repetir no ayuda. Si estás en la aplicación de escritorio, di a la persona que pegue la misma línea en un chat nuevo de https://chatgpt.com, en su navegador.

Con cualquier otro error, detente después de dos intentos iguales. No borres nada, no hagas público el sitio y no inventes que funcionó. Copia el mensaje exacto en el informe.

## Informe final

Termina con esta lista, completa:

- Parte 1: funcionó o no, y la dirección del sitio
- Se ve el dibujo de la oficina: sí o no
- Parte 2: funcionó o no
- Parte 3: funcionó, no funcionó o quedó para después
- Minutos que tomó
- Qué tuvo que hacer la persona a mano
- Qué archivos cambiaste y por qué
- Cuántas veces publicaste y cuántas fallaron
- Mensajes de error exactos
