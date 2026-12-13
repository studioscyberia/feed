# ADR 0031: La app le pide a la extensión que lea una página con el navegador de la persona

- **Estado:** Propuesto (2026-12-12). Construye la capa 6 que el ADR 0030 dejó fuera, y realiza el transporte `extension` del ADR 0016 («hace peticiones a pedido de la app»). La capa la confirmó el usuario el 12 de diciembre de 2026 al elegir «capas 4 y 6, sin IA»; el diseño lo propone Claude.
- **Decisiones:** D119. Se apoya en D112 (recetas y plazo de 5 s), D115 (capas 1 a 3), D117 y D118 (las dos extensiones y su puente) y D66 (la extensión en dos piezas).
- **Contrato:** `ExtensionRequest` gana `{ type: 'render'; url; waitFor? }` y `ExtensionResponse` gana `{ type: 'rendered'; finalUrl; html }`. Nace `PageRenderer`, la interfaz que usa el recolector. La receta gana un campo opcional, `lectura: 'navegador'` (aditivo: las recetas anteriores siguen valiendo).

## Contexto

Las capas 1 a 3 y la 4 leen lo que **entrega el servidor**. Una página pintada con JavaScript entrega una cáscara vacía y escribe las entradas después, así que la app, que descarga sin correr scripts, no ve nada. La extensión de recetas ya *avisa* de esto al señalar una entrada y la primera extensión (ADR 0029) lo resuelve solo en la primera lectura, con una foto. Lo que faltaba era que **cada actualización** también pudiera leer la página ya pintada. Esa es la capa **6**.

Hasta ahora las dos extensiones solo actuaban cuando la persona pulsaba el icono. Esta capa cambia eso: la extensión actúa cuando **la app se lo pide**, abriendo una página en el navegador de la persona. Es el cambio de peso que el ADR 0030 pidió confirmar, y por eso la persona lo eligió expresamente.

### Conceptos nuevos, con su efecto práctico

- **Permiso opcional por sitio (`optional_host_permissions`).** Una extensión declara qué sitios *podría* pedir, pero el navegador no se los da hasta que la persona lo acepta en una ventana, uno por uno. *Efecto:* la extensión instalada no puede abrir ningún sitio; solo los que la persona autorizó, y puede quitar cada permiso cuando quiera. Es lo que el ADR 0016 llamaba «permisos de red por sitio, al agregar cada fuente».
- **Service worker (el «fondo» de la extensión).** El código de la extensión que no tiene ventana: el navegador lo despierta cuando llega un mensaje y lo duerme cuando termina. *Efecto:* puede atender a la app sin que haya una pestaña de la extensión abierta, pero tiene que terminar su trabajo con rapidez; por eso cada lectura tiene un presupuesto de 25 s.
- **Pestaña en segundo plano.** Una pestaña abierta sin ponerla al frente y silenciada. *Efecto:* la página se carga como en cualquier pestaña (corre su JavaScript, usa tus cookies), pero la persona no la ve. Los navegadores frenan los temporizadores de las pestañas ocultas; una página que depende de ellos puede tardar más.
- **`MutationObserver`.** Una función del navegador que avisa cada vez que cambia el contenido de la página. *Efecto:* sirve para saber **cuándo la página terminó de pintarse**: se espera a que pase un rato sin cambios (o a que aparezca el selector de las entradas). No es una certeza, es una espera razonable.

## Decisión

**El gesto, en dos tiempos.**

1. **Autorizar el sitio.** En la pestaña de la extensión de recetas, al señalar una entrada, hay un interruptor: «Leer esta página con mi navegador al actualizar». Al activarlo, el navegador le pide a la persona el permiso para ese sitio (solo ese). La receta que se manda a la app lleva `"lectura": "navegador"`. Un botón «Quitar el permiso» lo revierte.
2. **Actualizar.** Cuando la app actualiza esa fuente, en lugar de descargar la página le pide a la extensión que la lea. La extensión abre el sitio en una pestaña en segundo plano junto a la de la app, espera a que se pinte, toma el documento, **cierra la pestaña** y se lo devuelve a la app, que lo lee con la misma receta de siempre.

La persona puede cambiar esto fuente por fuente desde la app: «Leer con mi navegador» / «Leer sin mi navegador». Al activarlo, la app actualiza esa fuente en el acto para que cualquier problema (permiso, extensión que no responde) salga ahí y no en la próxima actualización.

```
app (Feed) ──postMessage──▶ script puente ──runtime──▶ fondo de la extensión ──▶ pestaña (en segundo plano)
 recolector                 (solo extensión 2;          comprueba: ¿la pide mi app?  se carga, corre su JS,
 pide leer                   comprueba el origen)       ¿sitio con permiso? ¿público? se espera a que se calme,
                                                        una lectura a la vez          se toma el HTML y se cierra
◀──────────────── { finalUrl, html } ◀────────────────────────────────────────────────────────────────────────
```

**Qué comprueba cada lado** (la extensión no obedece: comprueba).

- **El script puente** (`src/bridge/bridge-script.ts`) solo reenvía lo que viene de la propia pestaña (`event.source === window`) y del origen de la instancia (`isInstanceOrigin`, la pieza 23); de cualquier otro origen **calla**, sin responder, para no delatar que la extensión existe. Valida la forma de la petición (`parseRequest`).
- **El fondo** (`src/bridge/render-service.ts`) vuelve a comprobar quién manda el mensaje (la pestaña de la instancia), revalida la petición, exige que la dirección sea **pública** (nada de `localhost`, redes privadas o direcciones numéricas internas, las mismas reglas que la app), que el sitio tenga **permiso concedido**, y que la página no termine en **otro sitio** (una redirección a un servidor sin permiso devuelve error, no contenido).
- **La app** (`src/bridge/extension-renderer.ts`) valida la respuesta (`parseResponse`) antes de usarla y aplica a lo que llega las mismas reglas que a cualquier descarga: tamaño máximo, redirecciones y robots.

**Reglas de la lectura** (`src/bridge/render-service.ts`).

| Qué | Valor |
|---|---|
| Lecturas a la vez | Una. Las demás esperan en cola (hasta 20; después, «demasiadas lecturas pendientes») |
| Presupuesto total por lectura | 25 s |
| Espera de carga de la pestaña | 15 s (si vence, se lee lo que haya) |
| Espera a que se pinte | hasta 8 s; se da por pintada tras 1 s sin cambios (0,5 s si ya apareció el selector de las entradas) |
| Respiro entre dos lecturas del mismo servidor | 3 s desde que terminó la anterior (`renderGapMs`, pieza del usuario) |
| Tamaño de la página que se devuelve | el mismo tope que las ofertas (2 MB de HTML) |
| Señal visible | el icono de la extensión muestra «…» mientras hay lecturas pendientes |

La pestaña se abre sin ponerse al frente y silenciada; **siempre se cierra**, también si la lectura falla o vence el presupuesto.

**Qué cambia en el recolector** (`src/collector/rendered-transport.ts`, `collector.ts`).

- Una fuente de página declara con qué transportes se lee. `['collector']` es lo normal; `['extension', 'collector']` significa «con el navegador». El recolector elige el transporte **por fuente**.
- Con el navegador, el transporte pide por la extensión las páginas **del mismo sitio** de la fuente (peticiones GET de documentos). Todo lo demás (`robots.txt`, otros sitios, descargas de feeds) sigue yendo por el transporte de siempre. Así **se sigue respetando robots**: la regla no la cambia el navegador.
- Cada lectura **cuenta contra el presupuesto de peticiones** de la actualización, como una descarga.
- Si la receta tiene `entrada`, ese selector se le pasa a la extensión como `waitFor`: la lectura termina en cuanto las entradas existen, sin esperar a que la página se quede quieta del todo.
- Los ítems quedan con `transport: 'extension'`, para que la persona (y el porqué de cada entrada) sepa por dónde llegaron.
- Una redirección a **otro sitio** se trata como en una descarga normal: la bloquea la regla de `fetchPage`. Un cambio de ruta dentro del mismo sitio se acepta.
- Sin renderizador (la app de escritorio Tauri no tiene puente), una fuente «con navegador» falla con un mensaje claro y la persona puede apagar la opción. **No hay vuelta silenciosa a la descarga normal**: ver «Opciones descartadas».

**Permisos de la extensión de recetas.** Antes: `activeTab`, `scripting`, `storage` y `localhost`/`127.0.0.1`. Ahora se añaden, como **permisos opcionales** de sitio, `http://*/*` y `https://*/*`: el navegador no concede ninguno al instalar y se piden uno a uno y por sitio, nunca todos a la vez. No hace falta el permiso `tabs`: abrir y cerrar la pestaña de lectura no lo exige, y leer su dirección y su contenido lo cubre el permiso del propio sitio. El fondo de la extensión ya existía (solo abría la pestaña del selector al pulsar el icono); ahora además atiende a la app, así que ya no es verdad que la extensión «solo actúa cuando pulsas». Sigue sin observar la navegación ni leer páginas por su cuenta.

## Lo que no entra

- **Capa 5, IA.** No se ha pedido. Sigue pendiente del ADR 0013 y de la línea 4.
- **La primera extensión (ADR 0029)** no hace esto. Sus actualizaciones siguen descargando sin JavaScript; para un sitio pintado con JavaScript se usa la de recetas (que sí tiene el interruptor). Se puede unificar después.
- **Seguir «página 2» o el desplazamiento infinito.** La lectura es la primera pantalla de la página, como en la capa 4.
- **Sitios que exigen iniciar sesión *desde la app*.** La lectura usa la sesión que la persona ya tiene en su navegador (ver «Efectos»); la app no guarda ni envía credenciales.
- **Un navegador sin interfaz en la app o en un servidor.** Ver «Opciones descartadas».

## Opciones descartadas

- **Un documento fuera de pantalla (`offscreen`) o un `<iframe>` oculto para cargar la página.** Es más discreto, pero muchos sitios prohíben mostrarse dentro de un marco, y dentro de un marco las cookies del sitio se tratan como de terceros y suelen bloquearse: la página saldría distinta de la que la persona ve. Una pestaña real es lo que se parece a «abrirla tú».
- **Una ventana minimizada o aparte.** Los navegadores la tratan de maneras distintas, a veces roban el foco y asustan. Una pestaña junto a la de la app, sin ponerla al frente, es lo mismo en todos y se cierra sola.
- **Volver en silencio a la descarga normal cuando la extensión no responde.** Daría la impresión de que todo funciona y entregaría una página vacía. La persona activó «con navegador» para algo concreto: si no puede cumplirse, se le dice y es ella quien lo apaga.
- **Pedir el permiso de todos los sitios de una vez (`<all_urls>` como permiso fijo).** Abriría la extensión a abrir cualquier página por orden de cualquiera que logre hablar con ella. Por sitio, y con la persona delante, deja el poder donde está.
- **Mantener una pestaña abierta o un `webRequest` observando.** Contradice «no observa la navegación» (ADR 0016). La pestaña existe solo mientras dura la lectura.
- **Un navegador sin interfaz en un servidor.** Es lo que haría un servicio; aquí cada persona tiene su propio equipo y su propio navegador, y la lectura con *su* sesión es lo que lo diferencia. Puede añadirse como otro transporte.

## Efectos

- Los sitios pintados con JavaScript pasan a poder actualizarse sin que la persona haga nada, mientras tenga el navegador abierto.
- **La persona verá abrirse y cerrarse pestañas** (en segundo plano, silenciadas) cuando actualice. Si hay mucha cola, el icono muestra «…».
- **La página se pide con las cookies y la sesión de la persona.** Para un sitio donde ha iniciado sesión, lo que se lee es la versión que *ella* ve, no la pública. Eso es una ventaja (un sitio al que está suscrita) y un riesgo: ese contenido entra al sedimento como cualquier otro, y pasa por las mismas reglas de la membrana antes de poder publicarse. Quien autoriza un sitio donde está conectada debe saberlo; la leyenda del interruptor dice que se lee con su navegador.
- **El sitio la ve a ella, no a un robot.** La petición sale de su navegador real, con su dirección y sus anuncios. Por eso hay un respiro entre lecturas del mismo servidor, que es una pieza suya.
- El navegador debe estar abierto, y la pestaña de la app también (es la que recibe la respuesta).
- Sin la extensión nada cambia para las fuentes normales (prueba n−1). Solo las fuentes que la persona puso «con navegador» dependen de ella, y fallan con un mensaje que dice qué revisar.

## Límites conocidos

- **Probado en Chromium automatizado con sitios de mentira; no con el icono pulsado a mano, ni en Firefox, ni contra sitios reales** (el entorno no tiene internet). La prueba de punta a punta usó tres construcciones de la extensión: una con el permiso ya concedido (`-m e2e`), una sin él (`-m e2e-sin-permiso`) y la de producción. Un navegador automatizado no puede mostrar ni aceptar la ventana de permiso, así que **la ventana real de `permissions.request` no se vio funcionar**. En Firefox, que `optional_host_permissions` se comporte igual en manifiesto 3 **no está verificado**.
- **Qué sí se verificó en Chromium:** un sitio pintado con JavaScript (la app sola lee 0 entradas; con el navegador lee las 4), la pestaña de lectura se cierra (4 pestañas antes, 4 después), activar y desactivar el interruptor desde la app (al apagar, falla con el mensaje de «la receta no encontró entradas» y conserva lo ya leído; al volver a encender, funciona), sin permiso (mensaje claro y ninguna pestaña abierta), sin la extensión (mensaje claro, unos 3,6 s) y una página en otro puerto que intenta hablarle a la extensión haciéndose pasar por la app (0 respuestas, ninguna pestaña abierta).
- **«Terminó de pintarse» es una heurística.** Una lista pintada por tandas con pausas más largas que el silencio que se espera (1 s, 0,5 s con selector) se lee **incompleta**. Se vio con un sitio de prueba cuya cuarta entrada aparecía a los 0,9 s: con 250 ms se perdía y con los valores actuales no. Subir las esperas lo arregla a costa de tardar más. Una receta con `entrada` ayuda, porque termina en cuanto existen las entradas, pero tampoco puede saber cuántas faltan.
- **Temporizadores de pestañas ocultas.** Los navegadores los frenan en pestañas en segundo plano; una página que se pinta con ellos puede necesitar más de los 8 s. No se probó contra páginas reales.
- **Un muro de cookies, un desafío contra robots o un inicio de sesión** que aparezcan en la pestaña se leerán tal cual: la app verá la página del muro, no las entradas, y dirá «la receta no encontró ninguna entrada».
- **Una sola lectura a la vez** y con respiro entre lecturas del mismo sitio: actualizar muchas fuentes «con navegador» es lento a propósito.
- La app de escritorio (Tauri) no tiene puente: sus fuentes «con navegador» fallan con un mensaje.
- Cada extensión recuerda su propia dirección de la instancia (como en el ADR 0030); la de recetas debe conocer la dirección de la app para atenderla.
- El `id` de Firefox y el icono siguen siendo provisionales.

## Pruebas de principios.md

- **Tres cuerpos:** lleno (los sitios pintados con JavaScript pasan a leerse en cada actualización, sin tocar lo que ya funcionaba). No es canceroso: una lectura a la vez, 25 s de tope, 2 MB de tope, cola de 20, respiro entre lecturas y permiso sitio por sitio; la persona lo enciende fuente por fuente y lo apaga con un clic.
- **Dos preguntas:** cómo está hecho (la extensión *comprueba* origen, permiso, dirección pública y destino final; la app valida cada mensaje; lo que llega pasa por las mismas reglas de siempre) y qué pasa de verdad (verificado en Chromium con la extensión cargada, incluido lo que no debe pasar: sin permiso, sin extensión y una página rival; ver límites).
- **Abre o cierra:** abre (sitios que antes no se podían seguir). No cierra nada: la lectura sin navegador sigue siendo la normal.
- **Cuatro desvíos:** el único que roza es el de **reglas fijas que bloquean**: los tiempos de espera (1 s de calma, 8 s, 25 s) son reglas fijas y pueden dejar fuera una página lenta o pintada por tandas; se dice en los límites, la receta con `entrada` lo mitiga y la persona puede apagar la opción. No endurece una organización (la elección es por fuente y se cambia con un clic), no es un agujero negro (lo leído con su sesión entra al sedimento de la persona, que es suyo y pasa por la membrana antes de poder salir) y no convierte una fuga en destrucción (si la extensión no responde, la fuente falla con un mensaje y conserva lo ya leído).
- **Líneas:** 1 (cualquier sitio, también los pintados con JavaScript), 3 (la elección vive en la receta, que es texto, y en la fuente, que es un archivo de la persona) y 4 (sin IA). **Peligro que vigila:** Poder (el poder de abrir páginas en nombre de la app queda en la persona, que lo concede sitio por sitio y lo revoca; la extensión no observa la navegación ni guarda nada: abre, lee, cierra).
- **Salvaguarda 3 (seguridad):** mensajes con origen comprobado dos veces, silencio ante otros orígenes, dirección pública, destino final comprobado, tamaño y cola acotados, pestaña siempre cerrada, permisos por sitio.

## Pieza del usuario

`renderGapMs` en `src/bridge/render-service.ts` (pieza 25 de `docs/aprendizaje/pendientes.md`): cuánto espera la extensión entre dos lecturas del mismo sitio. Hoy: 3 s siempre.
