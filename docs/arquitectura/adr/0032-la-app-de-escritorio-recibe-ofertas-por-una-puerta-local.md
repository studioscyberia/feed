# ADR 0032: La app de escritorio recibe lo que la extensión le ofrece por una puerta local

- **Estado:** Propuesto (2026-12-15). Completa el ADR 0029 (que dejó fuera a la app de escritorio) y sirve igual a la extensión de recetas (ADR 0030). El encargo lo hizo el usuario: «que lo que manda la extensión llegue directo a la app de escritorio, sin tener que correr `pnpm start`». El camino lo recomendó Claude (la tarjeta de decisión del hilo ofrecía otros dos).
- **Decisiones:** D123. Se apoya en D117 (la extensión ofrece el sitio que ves), D118 (la extensión de recetas) y en el prototipo Tauri (D14, X06).
- **Contrato:** no cambia ninguno. La oferta y su respuesta son las de siempre (`ExtensionOffer`, `ExtensionOfferResult`); solo cambia por dónde viajan.

## Contexto

Las ofertas de la extensión llegaban solo a una **pestaña** del navegador con la app web: la extensión metía un script puente en la pestaña (`localhost`) y este le hablaba a la página con `window.postMessage` (ADR 0029). La ventana de escritorio (Tauri) no es una pestaña: el navegador no la ve y no se le puede inyectar nada. El ADR 0029 lo dejó escrito como límite: «la app de escritorio no tiene dirección web y no recibe ofertas». Quien usa solo la app de escritorio veía «No encontré tu Feed abierto en http://localhost:4173» y tenía que correr `pnpm start` para que algo llegara.

### Conceptos nuevos, con su efecto práctico

- **Servidor local.** Un programa pequeño dentro de la app que escucha en `127.0.0.1` (la dirección «de este mismo equipo») y en un puerto concreto. *Efecto:* solo lo que corre en tu equipo puede llamarlo; desde otro equipo de la red no se llega, y por eso Windows no pide permiso al cortafuegos.
- **Cabecera `Origin`.** Cada vez que una página o una extensión hace una petición, el navegador añade quién la hace (`https://sitio.com`, o `chrome-extension://<id>`). La página no puede cambiarla ni quitarla. *Efecto:* la app puede distinguir a tu extensión de cualquier sitio web que intente llamar a la misma puerta.
- **Evento de Tauri y comando.** El evento lo manda el lado Rust a la ventana («llegó algo»); el comando lo llama la ventana al lado Rust («esto contesto»). *Efecto:* el servidor espera lo que decide la ventana, y la extensión recibe la misma respuesta que daría una pestaña.

## Decisión

**El camino.**

```
ventana de la extensión ──fetch POST──▶ servidor local de la app ──evento──▶ ventana de la app (Svelte)
   (lee la pestaña, igual)              127.0.0.1:47319…47323     oferta-extension        parseOffer → propuesta
                                    ◀───────── respuesta ◀────────── comando responder_oferta ◀──┘
```

1. **La app abre la puerta** al arrancar (`src-tauri/src/extension_server.rs`): el primer puerto libre de `47319` a `47323`, solo en `127.0.0.1`. Si todos están ocupados, la app sigue sin la puerta (lo dice por su salida de errores). Solo en escritorio: en el teléfono no existe.
2. **La extensión pregunta primero «¿quién eres?»** (`POST /hola`) a los cinco puertos a la vez. Solo manda la oferta a quien contesta que es la app (`{"app":"feed-rizomatico","puente":1}`): otro programa que haya tomado el puerto no recibe la página.
3. **La oferta** (`POST /oferta`, el JSON de siempre) llega al servidor, que la lleva como evento a la ventana. La ventana la lee con `parseOffer` (el mismo código que la pestaña), la muestra como propuesta («La extensión te propone agregar blog.test») y contesta `received`, `busy` o `invalid`. El servidor espera hasta 2 s y se lo devuelve a la extensión; si nadie contesta (perfil bloqueado, sin pantalla de Feed abierta) devuelve `silent`.
4. **Al recibirla**, la app se pone al frente (como la pestaña que se llevaba al frente). Windows puede negarse a pasar una ventana al frente; entonces su icono parpadea en la barra.
5. **El orden.** La extensión prueba primero la app de escritorio y, si no hay, busca la pestaña de la app web como antes. Si la de escritorio está abierta pero no acepta (por ejemplo, bloqueada) y hay una pestaña que sí, gana la pestaña.

**La app sigue sin actuar.** Como en una pestaña, la oferta solo rellena el formulario de agregar; la persona revisa y pulsa «Agregar y traer novedades».

**En quién confía el servidor** (todo en `extension_server.rs`, con pruebas):

1. Solo escucha en `127.0.0.1`.
2. `Host` debe ser `127.0.0.1:<puerto>` o `localhost:<puerto>`: una página que apunte un nombre suyo a esta dirección (DNS rebinding) trae su propio `Host` y se rechaza (421).
3. `Origin` debe ser una extensión (`chrome-extension://…` o `moz-extension://…`) (403). Sin `Origin` (otro programa, una orden de consola) tampoco se atiende. La regla es `is_extension_origin`, **pieza del usuario**: la versión de hoy acepta a cualquier extensión.
4. Solo POST, solo `/hola` y `/oferta`; cabecera de 16 KB, cuerpo de 5 MB, 5 s en total por petición y 8 conexiones a la vez. Un cuerpo «por trozos» no se atiende.
5. Lo que llega es entrada externa: el servidor no lo interpreta; la ventana lo valida igual que una página descargada (público, texto, 2 MB, sin fragmento).

**Sin dependencias nuevas.** El servidor usa solo la biblioteca estándar de Rust (unas 300 líneas con sus pruebas); el lado de Tauri usa lo que ya había (`tauri`, eventos y un comando). El permiso de red a `127.0.0.1` ya lo tenía la extensión (`LOCAL_PATTERNS`).

## Opciones descartadas

- **Enlace profundo (`feed-rizomatico://agregar?...`).** Windows se lo entrega a la app, pero solo cabe la dirección (no la página tal como la ves, que es lo que la extensión aporta con los sitios de JavaScript o con sesión), Chrome pregunta cada vez «¿abrir esta aplicación?», y necesita dos plugins nuevos de Tauri (enlaces y una sola copia de la app) más registrar el esquema en Windows al instalar.
- **Mensajería nativa (*native messaging*).** Chrome arranca un programa intermedio registrado en Windows, que a su vez tendría que hablar con la app (por una puerta local, en cualquier caso). Es lo más pesado de instalar y mantener, sin ventaja aquí.
- **Que la ventana de Tauri cargue la app desde `http://localhost` y la extensión la trate como una pestaña.** La ventana de Tauri no es una pestaña del navegador: el script puente no corre en ella.
- **Un puerto fijo y único.** Si otro programa lo tiene tomado, la app se queda sin puerta. Con cinco puertos y la pregunta «¿quién eres?», eso solo falla si los cinco están ocupados.
- **Una clave compartida entre extensión y app.** Habría que emparejarlas la primera vez (copiar un código). La barrera ya existe sin eso: el navegador pone el `Origin` de la extensión y la persona confirma con «Agregar».

## Efectos

- Con la app de escritorio abierta y el perfil desbloqueado, «Mandar a mi Feed» llega de una, sin `pnpm start` ni pestaña. Sin la extensión, nada cambia (prueba n−1): la app solo suma un servidor que no hace nada mientras nadie llame.
- La app abre un puerto en el equipo mientras está abierta. Es local y exige ser una extensión, pero es una superficie que antes no había.
- La web (`pnpm start`) funciona igual que antes: la extensión sigue encontrando su pestaña.

## Límites conocidos

- **Cualquier extensión puede ofrecer.** `is_extension_origin` acepta a toda extensión de Chrome o Firefox instalada en ese navegador. Lo peor que puede pasar es una propuesta no pedida en el formulario (la persona confirma con «Agregar») o que otra extensión lea lo que ofreces si se presenta como la app. Restringirlo a tus extensiones es la pieza que queda en tus manos.
- **La app tiene que estar con un perfil abierto.** En la puerta de entrada («Abrir mi maleta», «Crear mi mundo») nadie escucha: la extensión dice «no contestó: desbloquea tu perfil».
- **Un proceso que tome los cinco puertos** deja a la app sin esta puerta. Se avisa por la salida de errores, no en pantalla.
- **La capa 6 (leer con el navegador al actualizar, ADR 0031) sigue sin llegar al escritorio.** Es el camino contrario: la app le pide a la extensión. Una puerta local no sirve para eso (la extensión no puede escuchar); haría falta que la extensión pregunte cada cierto tiempo, y no se hizo.
- **Firefox:** el código es el mismo (se espera `moz-extension://`), pero no se probó. Chromium sí (ver abajo).
- Una persona con la web y el escritorio abiertos a la vez recibe en el escritorio.

## Cómo se probó

- Pruebas del servidor en Rust (`cargo test --lib`, 16 pruebas, por conexiones reales a `127.0.0.1`): origen de extensión, página web rechazada, `Host` ajeno, método y ruta, cuerpo que no es texto, tope, cuerpo por trozos, cliente lento, cliente mudo.
- Pruebas de la extensión y de la ventana (Vitest): el orden escritorio y pestaña, la pregunta «¿quién eres?», las cuatro respuestas, y que los puertos y el nombre coinciden con los del servidor en Rust (leyendo el archivo).
- Con Chromium automatizado y la extensión cargada, llamando al servidor real: la oferta llegó y se mostró «Listo». Con la app real (Linux, pantalla virtual): ver `docs/prototipos/tauri/NOTAS.md`.
- **No** se probó en Windows, ni con el icono pulsado a mano, ni en Firefox.

## Pruebas de principios.md

- **Tres cuerpos:** lleno (un camino más de entrada; la app y la extensión funcionan cada una sin la otra; un servidor con topes, no uno que crezca). No es vacío ni canceroso: no centraliza nada y no guarda estado.
- **Dos preguntas:** cómo está hecho (la puerta local es lo más simple que lleva la página entera; prejuzga que la extensión y la app están en el mismo equipo, que ya era la regla del ADR 0029) y qué pasa de verdad (verificado con Chromium real y el servidor real; lo que falta está en los límites).
- **Abre o cierra:** abre (quien usa solo escritorio recibe lo que ofrece la extensión). No cierra nada: la web sigue.
- **Cuatro desvíos:** la regla «solo extensiones» y el tope de puertos son reglas fijas que pueden bloquear a quien use otra herramienta; por eso la respuesta dice qué pasó (`silent`, `busy`, `invalid`) y la regla de origen es una pieza reescribible. No crea un agujero negro: no guarda nada.
- **Líneas:** 1 (la extensión se conecta con cualquiera de las dos apps), 3 (la app sigue sin la extensión y sin la puerta) y 6 (se abre por donde la persona decide: ella pulsa en la extensión y ella confirma en la app). **Peligro que vigila:** Poder (una puerta que acepte a cualquiera; por eso `Origin` y `Host`).
- **Salvaguarda 3 (seguridad):** solo este equipo, origen y servidor comprobados, topes de tamaño y de tiempo, entrada validada.
