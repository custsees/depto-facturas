# Actualizar la Oficina de finanzas

Guía para ChatGPT. La persona ya tiene su oficina con datos reales y quizá con cambios suyos. No programa: háblale en su idioma, con frases cortas y sin pedirle comandos.

Tres reglas que no cambian:

- **Sus datos no se tocan.** Una versión nueva solo agrega tablas o columnas. Nunca borres, renombres ni vacíes una tabla.
- **Sus cambios son suyos.** No reemplaces nada que la persona cambió sin preguntarle.
- **Ella decide.** No publiques sin un sí claro. Puede detenerse en cualquier paso y su oficina sigue igual.

La persona puede llegar desde el chat donde preguntó por su oficina. Sigue ahí mismo. Si en ese chat no puedes usar Sites, pide que escriba `@Sites` y repita que quiere actualizar. Si tampoco funciona, dale la línea que corresponda para pegarla en un chat nuevo de https://chatgpt.com, en su navegador, y no sigas aquí. Si llegó con el ZIP, es esta, con el ZIP adjunto:

```text
@Sites Usa el archivo ZIP que adjunté y sigue ACTUALIZAR.md para pasar mi Oficina de finanzas a la versión nueva.
```

Si llegó con el enlace de GitHub, es esta:

```text
@Sites Abre https://github.com/custsees/depto-facturas y sigue ACTUALIZAR.md para pasar mi Oficina de finanzas a la versión nueva.
```

## De dónde sale la versión nueva

Usa el primer caso que sirva:

1. **La persona adjuntó el ZIP.** Úsalo, sin abrirlo ella. No descargues nada más.
2. **Llegó con el enlace de GitHub, sin ZIP.** Así lo piden las oficinas en la 0.11.0 o antes, y no hace falta pedirle nada. La versión nueva es la primera de `novedades.json` de este repositorio. Descarga dos copias, cada una en su propia carpeta fuera del proyecto:
   - **antes**: `https://github.com/custsees/depto-facturas/archive/refs/heads/version-<versión que tiene>.zip`
   - **nueva**: `https://github.com/custsees/depto-facturas/archive/refs/heads/version-<versión nueva>.zip`
3. **No adjuntó el ZIP, o no puedes abrir el repositorio.** Pide que descargue el ZIP en https://comunidad.nuestraoferta.online/mis-departamentos con el correo con el que compró o se anotó, y que lo adjunte aquí sin abrirlo. Si no puede entrar, que escriba a hola@nuestraoferta.com. No sigas sin el código de la versión nueva ni lo busques en otro lugar.

## 1. Encontrar su oficina

1. Abre el sitio de la persona en Sites con su código. Si tiene más de uno parecido, pregunta cuál es. No crees un sitio nuevo.
2. Lee la versión que tiene en `src/version.js`. Si ese archivo no existe, es la de `package.json`.
3. Con ZIP, descomprímelo en una carpeta fuera del proyecto. Lee `novedades.json` de la versión nueva. No copies su contenido sobre el proyecto. Si ya tiene la versión más nueva, díselo y termina.
4. Si no encuentras el código que está publicado, detente y dilo. No lo reconstruyas de memoria.

## 2. Proteger sus datos

Volver a una versión anterior en Sites recupera el código, **no los datos**. Por eso la copia va primero.

1. Pide a la persona que abra **Mi negocio** y toque **Descargar mi copia**. No sigas hasta que confirme que tiene el archivo. No hace falta que lo pegue aquí.
2. Pídele que te diga cuánto le deben hoy, como aparece en su oficina. Lo vas a comparar al final.
3. Guarda el código actual como una versión en Sites, o en un commit, para poder volver.

## 3. Comparar

1. Con ZIP, `anteriores.json` trae las versiones anteriores y el comando encuentra la que tiene la persona. Desde GitHub, usa las dos copias que descargaste.
2. Compara. Este comando solo informa:

   ```text
   node <carpeta del ZIP>/scripts/actualizar.mjs --mio <proyecto>
   ```

   Desde GitHub:

   ```text
   node <nueva>/scripts/actualizar.mjs --mio <proyecto> --antes <antes> --nueva <nueva>
   ```

3. Explica en pocas frases qué trae la versión, según `novedades.json`, y qué cambios de la persona se conservan. `src/personal/MIS-CAMBIOS.md` dice por qué los hizo.
4. Si esa versión tiene fotos (`antes` o `despues` en `novedades.json`), da también las direcciones para verlas: `https://comunidad.nuestraoferta.online/productos/finanzas/fotos/<versión nueva>/antes-es.webp` y `despues-es.webp`. En inglés terminan en `-en.webp`.
5. Pregunta si quiere seguir.

Si aparece **FALTA DECIDIR**, pregunta por cada archivo, sin hablar de archivos ni de código. Di qué hace su cambio, qué hace el nuevo y qué recomiendas:

- **Quedarse con el suyo:** agrega `--conservar=<archivo>`. Avisa qué novedad no va a funcionar.
- **Tomar el nuevo:** agrega `--cambiar=<archivo>`. Avisa qué cambio suyo se pierde.
- **Juntar los dos:** edita el archivo del proyecto para que haga las dos cosas y agrega `--listo=<archivo>`.

## 4. Aplicar y probar

1. Repite el comando con las decisiones y con `--aplicar`.
2. Ejecuta `npm test`. Si falla una prueba, averigua si es por un cambio de la persona. Corrige solo eso. No borres ni cambies una prueba para que pase.
3. Ejecuta `npm run build`.
4. Guarda una versión en Sites **sin publicarla**.

## 5. Publicar

1. Resume en tres líneas qué va a cambiar y pregunta: **¿Publico la versión nueva?** Espera un sí.
2. Publica en el **mismo** sitio, con el mismo `project_id`, el mismo acceso y los mismos secretos.
3. Pide a la persona que abra su oficina. Lo que le deben tiene que ser igual que en el paso 2, y **Mi negocio** tiene que mostrar la versión nueva.
4. Si usa su oficina desde ChatGPT, pídele que abra un chat nuevo y escriba `@Oficina de finanzas ¿Qué versión tengo?`. Si responde con la versión nueva, el chat ya ve las herramientas nuevas. Si no, que abra los detalles del plugin, actualice su lista de herramientas si ve esa opción, y pruebe en otro chat nuevo.

## Si algo sale mal

1. Publica otra vez la versión anterior. Funciona con los datos nuevos, porque las tablas anteriores no cambiaron.
2. Si el monto no coincide, no sigas ni intentes arreglar la base de datos a mano. La copia del paso 2 se restaura en un sitio nuevo, y el anterior no se borra hasta que la persona confirme que todo está bien.

## Informe

Termina con esto, para que la persona lo comparta si pide ayuda. No incluyas claves, nombres de clientes ni montos:

- Versión anterior y versión nueva
- Cambios de la persona: conservados, combinados o reemplazados
- Pruebas: cuántas pasaron
- Publicado: sí o no
- El monto coincide: sí o no
- Errores, con el texto exacto
