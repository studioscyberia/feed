# ADR 0030: Una segunda extensión genera la receta al señalar una entrada

- **Estado:** Propuesto (2026-12-08). Continúa el ADR 0028 (las capas de lectura de páginas sin feed) y reutiliza el puente del ADR 0029. Que fuera *otra* extensión, para las capas que faltan, lo pidió el usuario; el diseño lo propone Claude.
- **Decisiones:** D118. Se apoya en D112 (recetas y plazo de 5 s), D115 (capas 1 a 3), D117 (la primera extensión) y D66 (la extensión en dos piezas).
- **Contrato:** `ExtensionOffer` gana una variante, `{ type: 'recipe'; recipe: string }`. `ExtensionOfferResult` no cambia.

## Contexto

El ADR 0028 dejó fuera «capas 4 en adelante»: recetas por sitio generadas, IA y navegador sin interfaz. El usuario pidió «otra extensión para las otras capas». Aquí se numeran así (la numeración es de Claude, para poder hablar de ellas): **4**, receta por sitio generada al señalar una entrada; **5**, IA; **6**, leer con un navegador real. Este ADR construye la **4**. La 6 está sin construir (ver «Lo que no entra»); la 5 no se ha pedido ni se ha decidido.

Una receta (D112) es un JSON de selectores CSS que dice dónde están, en una página, la lista de entradas y los campos de cada una. La app ya sabe ejecutarla. Lo que no sabía hacer nadie es *escribirla*: pide ver el HTML y saber de selectores. Una persona sí sabe **señalar** una entrada con el dedo.

### Conceptos nuevos, con su efecto práctico

- **Selector CSS.** Una expresión que elige elementos de una página (`article.post`, `h2 a`). *Efecto:* es lo que hace que una receta sirva para todas las entradas de una lista y no solo para la señalada. Lo difícil es elegir uno ni demasiado amplio (recoge cosas ajenas) ni demasiado frágil (se rompe cuando el sitio cambia un nombre).
- **`<iframe sandbox>`.** Un marco que muestra una página con restricciones que se piden una a una. Sin `allow-scripts`, ningún script de la página corre; con `allow-same-origin`, quien lo contiene puede leer su documento. *Efecto:* la ventana puede enseñar la página y saber qué se pulsó sin ejecutar el código de un sitio ajeno dentro de la extensión. (`allow-same-origin` junto con `allow-scripts` sería peligroso; solo, no.)
- **Página pintada con JavaScript.** El servidor entrega una cáscara vacía y el script de la página escribe las entradas después. *Efecto:* el navegador de la persona las ve, y la app, que descarga sin correr scripts, no. Es lo que esta extensión **avisa** y no puede arreglar sola.

## Decisión

**El gesto.** La persona está en una página con una lista de entradas (un blog sin feed, por ejemplo) y pulsa el icono de la extensión. Se abre una pestaña con una réplica de la página (con lo que escribió su JavaScript, ya sin sus scripts). La persona **pulsa una entrada**: el título, o la tarjeta entera. La extensión deduce la receta, marca en la réplica todas las entradas que recoge, enseña las primeras cinco con su fecha y le dice qué no encontró (fecha, resumen o imagen). **«Mandar la receta a mi Feed»** la lleva a la pestaña de la app que ya está abierta, y la persona la lee y pulsa «Agregar receta», como cuando la pega a mano.

```
pestaña del sitio ──(activeTab)──▶ pestaña de la extensión ──(runtime)──▶ script puente ──(postMessage)──▶ app
   foto del HTML                   réplica · señalar · deducir ·           (el mismo del ADR 0029)        pone la receta en
   y página descargada             comparar con la descarga                                               su formulario
```

**Cómo se deduce** (`src/collector/recipe-infer.ts`, una función pura que corre en un hilo aparte con el plazo de 5 s de D112):

1. Se marca lo señalado con un atributo en el HTML. Se sube desde ahí hasta la primera estructura que se repite como entrada (hermanos con la misma etiqueta y clases, al menos tres, cada uno con un enlace); si se señaló la lista entera, las entradas son sus hijos.
2. `entrada` es el selector más corto que recoge exactamente esas entradas, con ancestros si hace falta. Prefiere etiqueta con clases de nombre estable (`article.post`) a la etiqueta sola.
3. Cada campo tiene un papel: el título es el enlace del encabezado (o el de más texto); la fecha, un `<time datetime>` o equivalente; el resumen, el primer párrafo largo que no es el título; la imagen, la primera con dirección usable (también `data-src`). Para cada uno se elige en cada entrada el elemento que cumple el papel y se busca el selector más corto que, en al menos el 90 % de las entradas, devuelve justo ese elemento.
4. **Prueba de que sirve:** la receta se valida con `parseRecipe` (la misma validación de la app) y se ejecuta con `extractRecipe` (el mismo código que la ejecutará la app) sobre la misma página. Si da menos de dos entradas, no se ofrece.

**La comparación con lo que descarga la app.** La receta se dedujo de la página *como la ve el navegador*; la app la ejecutará sobre la página *como la entrega el servidor*. Por eso la extensión pide también, desde la pestaña y sin cookies, esa misma dirección, ejecuta la receta sobre ella y avisa: «tu Feed la leerá igual» (la app encuentra lo mismo), «ojo: encuentra solo N» o «ojo: no encuentra ninguna entrada, la página se pinta con JavaScript». La persona puede mandar la receta de todos modos. Esto es lo que justifica que sea una extensión y no un formulario: nadie puede hacer esa comparación sin tener el navegador abierto en la página.

**La réplica.** Es el HTML de la pestaña dentro de un `<iframe sandbox="allow-same-origin">` (sin scripts), preparado con el analizador del propio navegador: se quitan `<script>`, marcos, objetos, `<meta http-equiv>` y los atributos `on…`; se añade `<base>` (para que estilos e imágenes apunten al sitio y no a la extensión) y una política de contenido que solo deja cargar estilos, imágenes y tipografías. La réplica **sí** descarga esos estilos e imágenes del sitio, como lo hace la pestaña; no corre sus scripts. La persona señala con el ratón o con el teclado (Tab hasta un enlace de la entrada e Intro).

**Qué cambia en la app.** `parseOffer` acepta la variante `recipe`: un texto de hasta 4 KB (el tope de las recetas, `MAX_RECIPE_BYTES`, contado en bytes) que es un objeto JSON con `receta: 1` y una `pagina` pública. La app **solo lo muestra**: pone la receta en el formulario de recetas, abre el panel y avisa («La extensión te propone esta receta para blog.test»). Quien la valida de verdad al agregarla es `parseRecipe`, con la persona delante. Una oferta que llega con la app ocupada se rechaza como `busy`.

**Permisos.** Los mismos que la primera, a propósito: `activeTab` y `scripting` (leer la pestaña solo tras el gesto), `storage` (la dirección de la instancia) y `localhost`/`127.0.0.1` (hablar con la app). Tiene un service worker mínimo que solo abre la pestaña de la extensión al pulsar el icono; no observa la navegación ni lee páginas por su cuenta. (Desde el ADR 0031 el fondo también atiende a la app, que le pide leer páginas en los sitios que la persona autorizó; seguir sin observar la navegación sigue valiendo.)

**Por qué otra extensión.** Es lo que pidió el usuario, y tiene razones propias: esta extensión *genera* cosas (recetas) y la otra solo *lee y ofrece*; sus permisos y su evolución pueden separarse (la capa 6, que llegó después, pide acceso por sitio, que la primera no necesita); y quien solo quiere la lectura de capas 1 a 3 no carga con esto. Se pueden instalar las dos: cada una tiene su id y su puente, y una oferta le llega a la app una sola vez (verificado).

**Qué se comparte.** Para no copiar: `src/bridge/bridge-script.ts` (el puente de la pestaña de la app, ya con pruebas), `src/bridge/InstanceForm.svelte` (la dirección de la instancia), `src/bridge/send-offer.ts` y `src/bridge/snapshot.ts` (la foto de la pestaña y, ahora, la descarga de esa misma dirección), `src/collector/recipe-parse.ts` (la validación de recetas, separada de `recipe.ts` para que la extensión no cargue el conector). La lógica propia vive en `src/picker/` (capturar, réplica, comparar) y `src/collector/recipe-infer*.ts`; la ventana, en `extension-recetas/` (WXT). Se construye con `pnpm ext:recetas:build` y `pnpm ext:recetas:build:firefox`; la salida queda en `extension-recetas/.output/`.

## Lo que no entra

- **Capa 5, IA.** Mandar el contenido de una página a un modelo toca decisiones de IA aún propuestas (ADR 0013) y la línea 4 («ni IA interpreta personas»). No se ha pedido; queda fuera.
- **Capa 6, leer con un navegador real.** Resolvería lo que esta extensión solo *avisa*: las páginas pintadas con JavaScript, también al actualizar. Exige que la app le pida a la extensión que abra la página por su cuenta y devuelva el documento (el transporte `extension` del ADR 0016), con permiso por sitio y un modo de abrir páginas en segundo plano. Es un permiso nuevo y de otro peso: la extensión pasa de «solo actúa cuando pulsas» a «actúa cuando la app se lo pide». No se construyó aquí; el usuario lo confirmó el 12 de diciembre y se construyó en el **ADR 0031** (D119).

## Opciones descartadas

- **Un formulario en la app donde pegar el HTML y escribir la receta.** Ya existe (pegar receta, D112) y es lo que esto reemplaza para quien no sabe selectores. No puede comparar con lo que ve el navegador.
- **Pintar el selector encima de la página viva**, sin réplica. Es más natural, pero la ventana emergente se cierra al pulsar en la página, y un script inyectado en una página ajena no puede crear el hilo con plazo (D112) ni mostrar la receta sin otra ventana. La réplica deja todo en una pestaña de la extensión.
- **Deducir con una lista de plantillas por sitio** (WordPress, Ghost…). Se parece a las recetas hechas a mano y envejece; aquí la deducción mira la estructura repetida, no el nombre del sitio.
- **Mandar la página y que la app deduzca.** Habría que mover la deducción a la app y cargar con ella cada vez; hecha aquí, la persona ve el resultado antes de mandar nada.

## Efectos

- Una persona sin conocimientos de selectores puede pasar de «este blog no tiene feed» a una fuente con su receta en tres gestos (pulsar el icono, pulsar una entrada, mandar).
- La advertencia sobre JavaScript dice la verdad antes de que la fuente falle en silencio en la primera actualización.
- Sin la extensión nada cambia (prueba n−1): la app solo acepta una variante más de oferta y no hace nada mientras no llegue una.
- La extensión no tiene la llave ni toca el perfil: ofrece y la app decide.

## Límites conocidos

- **Probado en Chromium automatizado con sitios de mentira; no con el icono pulsado a mano ni en Firefox** (que solo se construye). Un navegador automatizado no puede «pulsar el icono» ni conceder `activeTab`; la prueba usa una construcción aparte (`wxt build -m e2e`, con acceso a sitios https) y abre `picker.html?tab=<id>`; esa vía no cambia nada en producción, donde el icono abre la misma página. **Sin verificar:** que `activeTab` siga valiendo para la pestaña leída cuando la persona pasa a la pestaña nueva de la extensión (la documentación de las extensiones dice que vale hasta que la pestaña navegue o se cierre).
- **Heurística, no certeza.** Se probó con disposiciones escritas a mano (un blog tipo WordPress, una lista de enlaces sin fecha, tarjetas con imagen perezosa, una tarjeta que es en sí un enlace, una tabla, clases generadas y un anuncio entre entradas) y no contra sitios reales (el entorno no tiene internet). Si una disposición no se parece a ninguna, dirá que no encontró una lista.
- **La comparación es una aproximación.** Se descarga la página desde la pestaña, sin cookies, con las cabeceras del navegador; la app lo hace por su transporte. Un servidor que responde distinto según quién pregunta, o un muro de consentimiento, pueden hacer que el aviso acierte o falle.
- **Una sola página.** La receta lee la primera página de una lista; no sigue «página 2» ni el desplazamiento infinito (la réplica trae lo que la pestaña ya había cargado, y la app no).
- **La réplica** descarga los estilos e imágenes del sitio y se ve mal si el sitio pinta sus estilos con JavaScript; señalar funciona igual.
- **Cada extensión recuerda su propia dirección de la instancia.** Quien cambie de puerto tiene que decírselo a las dos.
- Una receta generada vive de las clases que el sitio use hoy; si cambia sus nombres, la receta deja de encontrar entradas y la app dice «no se encontraron entradas». Qué nombres de clase se consideran estables es una pieza del usuario (`isStableClass`).
- Solo habla con una app de este equipo (`localhost`/`127.0.0.1`), como la primera; el `id` de Firefox y el icono son provisionales.

## Pruebas de principios.md

- **Tres cuerpos:** lleno (un camino más para sitios sin feed; las recetas escritas a mano siguen). No es canceroso: una receta pesa como mucho 4 KB, una oferta no sale del equipo y la deducción corre en un hilo con plazo.
- **Dos preguntas:** cómo está hecho (heurística explícita, sin IA, que se prueba contra la misma validación y el mismo código que usará la app) y qué pasa de verdad (verificado en Chromium con un sitio servido completo, uno pintado con JavaScript —avisa que la app no lo leería—, señalar algo que no es una lista y sin app abierta; ver límites).
- **Abre o cierra:** abre (sitios sin feed para quien no sabe selectores). No cierra nada: sigue estando escribir la receta a mano.
- **Cuatro desvíos:** el umbral (tres entradas, 90 % de acuerdo) es una regla fija que puede dejar fuera una lista legítima; por eso se dice «no pude armar una receta» y se puede señalar otra entrada.
- **Líneas:** 1 (cualquier sitio con una lista se conecta), 3 (la receta es texto que se lee y se edita; sin la extensión se escribe a mano) y 4 (ninguna IA: la persona señala). **Peligro que vigila:** Intérprete universal (una heurística decide qué es «la lista»; por eso la persona ve el resultado marcado en la página antes de mandarlo) y Poder (la extensión no observa nada).
- **Salvaguarda 3 (seguridad):** réplica sin scripts y con política de contenido, permisos mínimos, mensajes con origen comprobado, entrada validada dos veces (al ofrecerla y al agregarla).
