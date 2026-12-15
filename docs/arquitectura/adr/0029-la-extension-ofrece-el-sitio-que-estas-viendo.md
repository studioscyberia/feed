# ADR 0029: La extensión ofrece a la app el sitio que la persona está viendo

- **Estado:** Propuesto (2026-12-07). Concreta un gesto de la pieza de núcleo del ADR 0016; no lo reemplaza. Que el extractor también fuera una extensión de navegador lo pidió el usuario; el diseño lo propone Claude.
- **Decisiones:** D117. Se apoya en D66 (la extensión en dos piezas), D58 (el recolector corre en la extensión), D114 (una sola pestaña guarda) y D115 (lectura de páginas sin feed, ADR 0028).
- **Contrato:** nuevos `ExtensionOffer` y `ExtensionOfferResult` en `contracts/recoleccion.ts`. `ExtensionRequest` y `ExtensionResponse` no cambian.

## Contexto

El ADR 0028 hizo que la app, al darle la dirección de un sitio, lo lea con las capas 1 a 3. La lectura la hace el recolector local: pide la página por su cuenta, sin sesión iniciada y sin ejecutar JavaScript. Por eso no ve lo que ve la persona en su navegador: las páginas que se pintan con JavaScript le llegan vacías, y las que piden iniciar sesión, cerradas.

El usuario pidió que esto *también* fuera una extensión de navegador. El ADR 0016 ya decidió que el proyecto tiene una extensión de núcleo (WXT, Chromium y Firefox) que «solo actúa cuando la persona lo pide» y que no tiene la llave ni toca el perfil: entrega datos a la app. Este ADR añade el gesto que faltaba: **leer la página que la persona está viendo con las mismas capas y ofrecérsela a la app**.

### Conceptos nuevos, con su efecto práctico

- **`activeTab`.** Un permiso de las extensiones: acceso a la pestaña actual, pero solo desde el momento en que la persona pulsa el icono de la extensión, y solo a esa pestaña. *Efecto:* la extensión no puede leer ninguna página por su cuenta ni en segundo plano; sin el gesto, no ve nada.
- **Script de contenido.** Código de la extensión que corre dentro de una pestaña concreta, en un espacio aislado: ve el documento, pero los scripts de la página no ven el suyo. *Efecto:* sirve de puente entre la extensión y la app, que de otro modo no pueden hablarse. Aquí solo se inyecta en `localhost` y `127.0.0.1`.
- **`window.postMessage`.** La forma de mandar un mensaje entre ventanas. Cada mensaje trae el origen de quien lo mandó (esquema, servidor y puerto). *Efecto:* se puede comprobar de quién viene antes de creerle.
- **Transporte sembrado** (`seeded-transport.ts`). Un transporte de red que, para una sola dirección, contesta con una página que ya se tenía, y para todo lo demás usa el transporte de siempre. *Efecto:* el recolector hace su trabajo de costumbre (buscar feeds, leer la página) sobre lo que vio el navegador, sin cambiar una línea del recolector.

## Decisión

**El gesto.** La persona navega a un sitio y pulsa el icono de la extensión. La ventana de la extensión toma una foto del documento *tal como está en ese momento* (con lo que escribió el JavaScript de la página) y la lee con el mismo código que usa la app: capa 1 (el feed que anuncia la página) y, si no hay, capas 2 y 3. Enseña lo que encontró: el feed, o las primeras entradas y de qué capa salen. Si hay algo que leer, ofrece **«Mandar a mi Feed»**.

```
pestaña del sitio ──(activeTab)──▶ ventana de la extensión ──(runtime)──▶ script puente ──(postMessage)──▶ app
   foto del HTML                    lee con capas 1 a 3                    en la pestaña de la app          propone
```

**El destino.** La oferta (la dirección y la foto) va a la pestaña de la app **que ya está abierta**, no a una nueva: la app guarda desde una sola pestaña (D114) y una segunda abriría sin guardado, así que lo agregado ahí se perdería. Si no hay pestaña, la ventana lo dice y no abre nada.

**Qué hace la app.** Solo *muestra* la oferta: pone la dirección en el formulario de agregar, abre el panel y avisa («La extensión te propone agregar blog.test»). La persona revisa y pulsa «Agregar y traer novedades», como siempre. Nada se agrega sin ese gesto.

**La primera lectura** usa un transporte sembrado con la foto: el recolector descubre feeds en el HTML de la pestaña y, si no hay, lo lee con las capas 2 y 3. robots.txt y las rutas típicas de feeds van por el transporte de siempre. Las actualizaciones siguientes descargan la página como cualquier otra fuente.

**Permisos mínimos.** `activeTab` y `scripting` (leer la pestaña solo tras el gesto), `storage` (recordar la dirección de la instancia) y acceso de sitio solo a `localhost` y `127.0.0.1` (hablar con la app). No pide ningún otro sitio ni observa la navegación. No tiene proceso en segundo plano.

**En quién confía.**

1. La ventana solo manda a pestañas cuyo origen es *exactamente* el de la instancia configurada (por omisión `http://localhost:4173`, la de `pnpm start`), y el script puente repite la comprobación antes de actuar. La regla es `isInstanceOrigin` (`src/bridge/protocol.ts`), **pieza del usuario**: la versión de hoy es la más estricta.
2. El script puente solo atiende mensajes de la propia extensión (`sender.id`), y a la página solo le habla con el origen de la pestaña.
3. La app solo atiende mensajes de su misma ventana y su mismo origen, con la marca de la extensión. Lo demás se ignora sin contestar.
4. Lo que llega por el puente es entrada externa, como una página descargada: se valida (`parseOffer`: dirección pública, texto, 2 MB como tope, sin fragmento) y se lee en el hilo con plazo de 5 s (D112).

**Dónde vive.** `extension/` (WXT: `wxt.config.ts`, la ventana en Svelte, el script puente). La lógica que se puede probar sin navegador vive en `src/bridge/` (protocolo, transporte sembrado, lectura de la pestaña, envío, ajustes) y reutiliza `src/collector/` sin copiarlo. Se construye con `pnpm ext:build` (Chromium) y `pnpm ext:build:firefox` (Firefox, manifiesto 3); la salida queda en `extension/.output/`. Para probarla a mano: abrir `chrome://extensions`, activar el modo de desarrollador y «Cargar descomprimida» sobre `extension/.output/chrome-mv3`.

## Opciones descartadas

- **Abrir una pestaña nueva de la app con la dirección en la URL** (`#agregar=…`). Es lo más simple, pero abre una segunda pestaña sin guardado (D114) y no lleva lo que vio el navegador, que es lo que la extensión aporta.
- **Mandar las entradas ya leídas en vez de la página.** La app tendría que fiarse de entradas fabricadas fuera de su hilo con plazo y repetir lo que ya hace. Con la página, la lee con su propio código y sus propios topes.
- **Que la extensión descargue el feed y lo lea.** Pediría permiso de red por cada sitio (ADR 0016); queda para el transporte de la extensión (plan M1-E1). Aquí solo se descubre el feed; lo descarga la app.
- **Observar la navegación o leer cada página visitada** para sugerir fuentes. Contradice D66 («solo actúa cuando la persona lo pide») y lo que prohíbe el ADR 0016.
- **Un proceso en segundo plano** (service worker). No hace falta: todo ocurre mientras la ventana está abierta.

## Efectos

- Los sitios pintados con JavaScript que la app sola no veía entran por su primera lectura, y los que piden sesión también, porque la foto es la que ve la persona. Es, en parte, lo que prometía la capa 4 (navegador sin interfaz), usando el navegador de la propia persona como lector.
- Sin la extensión nada cambia (prueba n−1): la app solo suma un oyente que no hace nada mientras no llegue un mensaje de la extensión.
- La extensión no tiene la llave ni toca el perfil: ofrece y la app decide.
- El HTML de una página con sesión iniciada puede traer contenido privado. Se lee como cualquier página y sus entradas quedan en el perfil como cualquier otra; lo que se publica lo decide la membrana de siempre (ADR 0012). La oferta no sale del equipo: va de la pestaña a la ventana y de ahí a la pestaña de la app.

## Límites conocidos

- **Probado en Chromium automatizado con un sitio de mentira; no con el icono pulsado a mano.** Un navegador automatizado no puede «pulsar el icono» ni conceder `activeTab`, así que la prueba usa una construcción aparte (`wxt build -m e2e`, con acceso a sitios https) y abre la ventana con `popup.html?tab=<id>`; esa vía solo existe fuera de la versión de producción. Falta probarlo pulsando el icono en Chrome. Firefox se construye, pero no se probó.
- **Solo una app en este equipo** (`localhost` o `127.0.0.1`). Una instancia en otra dirección necesita el permiso de red por sitio del ADR 0016. La app de escritorio (Tauri) no tiene dirección web y este puente no le sirve: sus ofertas llegan por una puerta local propia (ADR 0032, D123).
- **La primera lectura usa la foto; las siguientes no.** Una página que solo existe con JavaScript se lee bien al agregarla y falla en las actualizaciones (dice que no encontró entradas y conserva lo ya leído). Esto se resuelve ahora con la capa 6 (ADR 0031, D119): en la fuente, «Leer con mi navegador» hace que cada actualización le pida la página a la extensión de recetas, que tiene el permiso por sitio. Esta primera extensión sigue sin hacerlo.
- Los ítems de esa primera lectura quedan con `transport: 'collector'`, porque las fuentes declaran con qué transportes se leen y el transporte sembrado conserva el de base.
- Una pestaña de la app abierta antes de instalar la extensión no tiene el puente hasta que se recarga (la ventana lo dice).
- WXT anuncia el arranque del script puente con un mensaje (`wxt:content-script-started`, con el identificador de la extensión y el nombre del script) que ve cualquier página de `localhost`: delata que la extensión está instalada, no más. Ninguna oferta se filtra (verificado con otra página en otro puerto).
- La oferta espera en la app hasta que la persona agrega o la reemplaza otra; no caduca.
- Pendientes de distribución (ADR 0016): el `id` de Firefox y el icono son provisionales; falta firmar y publicar.
- Faltan los otros gestos de la pieza de núcleo («guardar esta página», «citar esta selección», transporte).

## Pruebas de principios.md

- **Tres cuerpos:** lleno (un camino más de entrada; la app y la extensión funcionan cada una sin la otra). No es canceroso: una oferta pesa como mucho 2 MB y se lee en el hilo con plazo.
- **Dos preguntas:** cómo está hecho (el navegador de la persona hace de lector, y el recolector lee la foto como si la hubiera descargado) y qué pasa de verdad (verificado con un sitio pintado con JavaScript, uno con feed, otra página local en otro puerto y sin app abierta; ver límites).
- **Abre o cierra:** abre (sitios que la app sola no alcanzaba). No cierra nada: sigue estando pegar la dirección.
- **Cuatro desvíos:** la regla de origen exacto es una regla fija que bloquea a quien abra la app en otro puerto sin avisar a la extensión; por eso la ventana dice dónde buscó y la dirección se cambia ahí mismo.
- **Líneas:** 1 (cualquier sitio que el navegador pueda mostrar se conecta), 3 (la app sigue sin la extensión) y 6 (se abre por donde la persona decide: ella pulsa dos veces, una en la extensión y otra en la app). **Peligro que vigila:** Poder, por la tienda como centro (distribución propia, ADR 0016) y por una extensión que observe lo que la persona hace (por eso no observa nada).
- **Salvaguarda 3 (seguridad):** permisos mínimos, mensajes con origen comprobado, entrada validada.
