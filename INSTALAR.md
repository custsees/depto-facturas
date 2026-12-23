# Instalar Facturas y cobros

Guía para ChatGPT. La persona que instala no programa: háblale en su idioma, con frases cortas y sin pedirle comandos.

El código ya está terminado. **Cópialo tal como está. No lo escribas de nuevo, no lo rediseñes y no agregues paquetes.** Ya es compatible con Sites y con MCP 2026-07-28: no cambies código por precaución. Si un error real te obliga a cambiar algo, haz solo ese cambio y anota el error en el informe.

## Parte 1. Crear el sitio

1. Di en una frase qué vas a hacer: crear un sitio privado para llevar facturas y cobros.
2. Copia este repositorio completo en un proyecto nuevo. Si no puedes leerlo desde GitHub, detente y pide a la persona que descargue el ZIP (botón **Code**, luego **Download ZIP**) y te lo adjunte. `src/client/three.js` es un archivo grande de una biblioteca: cópialo, no lo leas ni lo resumas.
3. Comprueba el código con `npm test`. Todas las pruebas deben pasar. No hace falta instalar paquetes.
4. Construye con `npm run build`. El resultado queda en `dist/`.
5. Usa Sites para crear un **sitio nuevo** llamado **Facturas y cobros**. No uses ni cambies ningún otro sitio de la persona. Si un intento anterior de esta guía dejó uno sin publicar, pregunta si quiere continuar en ese. `.openai/hosting.json` pide una base de datos con el nombre `DB`; las tablas están en `drizzle/`.
6. Deja el acceso **solo para la persona dueña**.
7. Publica y da la dirección. Pide a la persona que la abra y toque **Prefiero ver un ejemplo primero**. Debe aparecer **Te deben $2,740** y el dibujo de la oficina. Si falta el dibujo, el departamento funciona igual: anótalo en el informe.

## Parte 2. Conectar el asistente

Empieza solo cuando la Parte 1 funcione.

1. El sitio ya responde como servidor MCP en `/mcp`, con siete herramientas. `.openai/hosting.json` ya lo declara. Si Sites todavía no creó el plugin, complétalo según sus instrucciones actuales y publica otra vez.
2. Muestra la tarjeta del plugin y pide a la persona que toque **Install**. Si Sites responde que ya está instalado, díselo y sigue.
3. Pide a la persona que abra **Mi negocio** en el sitio, elija **Borradores** y guarde. Al principio el asistente solo puede leer, y solo la persona puede cambiarlo.
4. Pide a la persona que abra un chat nuevo, escriba `@`, elija **Facturas y cobros** y envíe: *Prepara un recordatorio amable para la factura EJ-003 y guárdalo.*
5. Pide a la persona que actualice la página de inicio. Debe aparecer un recordatorio nuevo en **Necesita tu decisión**. Solo la persona puede aprobarlo, y ella misma lo envía.

## Antes de usarlo con datos reales

Dile esto a la persona, con tus palabras:

- No guardes números de tarjeta, datos de salud, números de Seguro Social ni información de niños.
- Descarga una copia cada semana en **Mi negocio**. Sites no hace copias por ti.
- Esto lleva cuentas, pero no da consejo de impuestos, legal ni financiero.
- Cuando quieras empezar, toca **Empezar con mi negocio**. Los ejemplos se quitan solos.

## Actualizar un departamento que ya existe

1. Pide a la persona que descargue su copia en **Mi negocio** y confirme que la tiene. No sigas sin eso.
2. Copia el código nuevo en el mismo proyecto. Conserva `project_id` en `.openai/hosting.json`.
3. Ejecuta `npm test` y `npm run build`, y publica en el **mismo** sitio. Las tablas nuevas de `drizzle/` se agregan; nunca borres ni cambies las anteriores.
4. Para volver atrás, publica otra vez la versión anterior del sitio. Si los datos quedaron mal, crea un sitio nuevo y restaura la copia en él.

## Si algo falla

**`Could not resolve host`:** este chat no tiene conexión con el servidor de Sites. Repetir no ayuda. Si estás en la aplicación de escritorio, di a la persona que pegue la misma línea en un chat nuevo de https://chatgpt.com, en su navegador.

Con cualquier otro error, detente después de dos intentos iguales. No borres nada, no hagas público el sitio y no inventes que funcionó. Copia el mensaje exacto en el informe.

## Informe final

Termina con esta lista, completa:

- Parte 1: funcionó o no, y la dirección del sitio
- Se ve el dibujo de la oficina: sí o no
- Parte 2: funcionó o no
- Minutos que tomó
- Qué tuvo que hacer la persona a mano
- Qué archivos cambiaste y por qué
- Cuántas veces publicaste y cuántas fallaron
- Mensajes de error exactos
