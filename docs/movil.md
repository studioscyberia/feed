# La app móvil del Feed

Estado: **Propuesto**, salvo el punto de partida: el 13 de diciembre de 2026 el usuario eligió «Android con tres piezas» y quedó registrado como **D122** (sección 13). Lo demás sigue sin decidir. Es un plan, no una construcción. Escrito el 13 de diciembre de 2026 sobre `main` (677be85), leyendo también la rama del PR #7 (las dos extensiones y la capa 6), que **todavía no está unido a `main`**. Cada ruta de código que sale de ese PR lleva la marca (PR #7).

Cierra la pregunta que `consolidacion.md` dejó como **X18** («¿hace falta una app nativa, o basta la web instalada?») y que D13 y D90 prometían: web y móvil a la par. El camino elegido es D122, que **precisa** D13, D14 y D90 sin reemplazarlos. Las fichas de los prototipos están en `plan/11-movil.md`.

## 1. La pregunta

En el escritorio, tres gestos dependen de que haya una **extensión** en el navegador de la persona:

1. **Ofrecer el sitio que estoy viendo** (D117): la extensión «Feed rizomático» detecta su feed o lo lee, y se lo manda a la app.
2. **Señalar una entrada y generar la receta** (D118): la extensión «Recetas» deja tocar una entrada de la página y deduce cómo leer todas las demás.
3. **Leer con mi navegador** (D119, la capa 6): en cada actualización, la app le pide a la extensión que abra la página, espere a que su JavaScript la pinte y devuelva el documento.

En el teléfono **no hay extensiones** en Chrome para Android ni en Safari como se conocen en el escritorio. Entonces: ¿con qué se hacen esos tres gestos? La idea del usuario es un navegador propio dentro de la app. Este documento compara esa idea con las otras y propone un camino.

## 2. Lo que ya existe y sirve en el teléfono

| Pieza | Dónde | Qué dice del teléfono |
|---|---|---|
| El recolector, las capas 1 a 4 y las recetas | `src/collector/` | Es TypeScript sin dependencias del navegador ni de Node (ADR 0007). Corre igual en el teléfono. |
| El contrato `Transport` y el transporte nativo | `src/collector/tauri-transport.ts` | Hace las peticiones con el plugin HTTP de Tauri: sin CORS, con los topes y el registro de salidas. Ya existe; falta correrlo en un teléfono. |
| El contrato `PageRenderer` y el transporte `renderedTransport` | `src/contracts/recoleccion.ts`, `src/collector/rendered-transport.ts` (PR #7) | La app ya no sabe *quién* lee con navegador: solo pide `render(url, { waitFor })` y recibe `{ finalUrl, html }`. Hoy lo cumple la extensión; mañana lo puede cumplir otra cosa. **Es la costura que hace posible la app móvil.** |
| `createRenderService` y su `RenderApi` | `src/bridge/render-service.ts` (PR #7) | Todas las reglas de la lectura (una a la vez, 25 s, 2 MB, cola de 20, respiro, dirección pública, mismo sitio) están escritas contra una interfaz y se prueban en Node con un navegador de mentira. En el teléfono solo habría que escribir esa interfaz, no repetir las reglas. |
| `settleAndSnapshot` | `src/bridge/snapshot.ts` (PR #7) | La función que espera a que la página se pinte y toma el documento. Está escrita para ser **autocontenida** (se inyecta como texto): es justo lo que acepta una WebView con `evaluateJavascript`. |
| El selector de entradas (`picker`) | `src/picker/`, `extension-recetas/entrypoints/picker/Picker.svelte` (PR #7) | La lógica ya está fuera de la extensión y recibe sus dependencias por interfaces (`InjectApi`, `OfferApi`). El componente todavía llama a `browser.*` (permisos, pestañas, almacenamiento): habría que sacar esas llamadas. |
| Pantalla pequeña | `src/app/app.css`, `Feed.svelte` | Hay reglas para pantallas de hasta 420 px (D90). Las capturas del PR #8 (`revision-prs/micelio-lista-movil.png`, en los archivos del proyecto) muestran la lista a 360 px. |
| Guardado | `src/app/opfs-autosave.ts` (D114), `src/app/tauri-autosave.ts` | En Tauri se guarda en la carpeta de datos de la app; en el navegador, en OPFS. |
| Un proyecto Android generado | `src-tauri/gen/android/` | Existe (`minSdk` 24, `targetSdk` 37, identificador `app.feedrizomatico.prototipo`). **Ninguna nota dice que se haya construido ni corrido un APK** (`docs/prototipos/tauri/NOTAS.md`: «Falta construir y correr el APK en un emulador»). Para iPhone no hay nada (`gen/apple` no existe). |

Lo que **no** existe y pesa: sin Tauri, el teléfono no tiene el recolector local (`server/proxy.mjs`, P18). Una web instalada en el teléfono **no puede leer casi ninguna fuente** por CORS. Esto empuja contra la opción «solo la web» más de lo que parece.

## 3. Qué necesita el teléfono para cada gesto

| Gesto de escritorio | Qué necesita | Cómo se cubre en el teléfono |
|---|---|---|
| Ofrecer el sitio que veo (D117) | Saber qué página estoy mirando y entregarla a la app | **Compartir** desde el navegador del teléfono hacia la app. Llega la dirección (no la foto de lo que veo). |
| Señalar una entrada (D118) | Un documento ya pintado y una pantalla donde tocar | La app abre la página con su **lector sin pantalla**, la foto va al selector de entradas (la réplica en un `<iframe sandbox>` ya sirve) y se toca con el dedo. No hace falta un navegador visible. |
| Leer con navegador (D119) | Una WebView que abra, espere, devuelva y cierre | El **lector sin pantalla**: la misma regla de la lectura, con una WebView en lugar de una pestaña. |
| La sesión de la persona (ADR 0031, «Efectos») | Las cookies de su navegador | **No existe en el teléfono**: la WebView de la app tiene sus propias cookies (sección 8). Se necesita una **ventana de acceso** para iniciar sesión una vez. |

## 4. Conceptos nuevos, con su efecto práctico

- **WebView.** Un trozo de navegador que una app puede incrustar para mostrar o cargar páginas web. En Android es el motor de Chrome del sistema; en iPhone es `WKWebView`, el motor de Safari. *Efecto:* la app puede cargar un sitio, correr su JavaScript y leer el resultado, pero con **sus propias cookies**, no las de Chrome o Safari.
- **WebView sin pantalla (lector).** Una WebView que se crea, se usa y se destruye sin mostrarse. *Efecto:* es el equivalente móvil de «la pestaña en segundo plano» del ADR 0031. Los sistemas a veces frenan lo que no se ve; por eso hay que probar si hace falta dejarla de 1×1 píxel pegada a la ventana (sección 12, X18c).
- **Complemento nativo de Tauri (plugin móvil).** Un trozo de código Kotlin (Android) o Swift (iPhone) que la app Tauri carga y al que la interfaz le habla con órdenes. *Efecto:* es la única forma de crear una WebView aparte, recibir lo compartido o tocar cosas del sistema; la interfaz Svelte no cambia.
- **Intent (Android) y hoja de compartir.** Un mensaje entre apps. *Efecto:* si la app declara que sabe recibir texto, aparece en el menú «Compartir» de cualquier otra app. En Android se declara en un archivo de configuración.
- **Extensión de compartir (iPhone).** Un programa aparte, empaquetado dentro de la app, que aparece en la hoja de compartir. Corre en su propio proceso, con poca memoria, y le pasa lo recibido a la app por una carpeta común (**App Group**). *Efecto:* es bastante más trabajo que en Android, y vive fuera del proyecto Tauri generado.
- **Almacén de datos de la WebView.** Donde la WebView guarda cookies y sesiones. *Efecto:* si el lector y la ventana de acceso lo comparten, iniciar sesión en una sirve a la otra; si se vacía, se pierden las sesiones.
- **Verificación de desarrolladores (Android).** Google va a pedir que quien distribuya apps a teléfonos con Play Protect se registre. *Efecto:* ver sección 9.

## 5. Las opciones

### A. La web instalada, más las extensiones donde existan

La app como página instalada (PWA) y, para los gestos, la extensión en los navegadores del teléfono que las admiten: Firefox para Android, y Safari en iPhone convertida a una app.

- **Da:** casi nada de código nuevo. Las extensiones ya se construyen para Firefox (`strict_min_version: 140`).
- **No da:** una app que lea fuentes (no hay transporte, sección 2); iPhone completo (Safari exige empaquetar la extensión dentro de una app); un camino para quien no usa Firefox.
- **Riesgos de detalle:** Firefox para Android admite las extensiones de AMO (el catálogo oficial de Mozilla) marcadas como compatibles con Android, y un `.xpi` sin firmar no se instala (2023, por reverificar); `tabs.create` no admite `openerTabId` en Android (error 1817806, abierto), y el código de la extensión lo usa para colocar la pestaña. Las dos extensiones solo hablan con `localhost`: para una instancia alojada hay que ampliar el permiso.
- **Veredicto:** sirve como **puerta de prueba** para quien ya use Firefox, no como app móvil. No pasa la prueba de la persona que no programa (D84).

### B. Un navegador propio completo dentro de la app

Pestañas, barra de direcciones, historial, y un botón «Mandar al Feed» que hace lo que hace el icono de la extensión.

- **Da:** los tres gestos en el mismo sitio, sin pasar por Compartir; sesión iniciada dentro de la app.
- **Cuesta:** es una aplicación entera (la interfaz de un navegador), dos veces (Android y iPhone). En Tauri, además, **no se puede meter una WebView hija dentro de la ventana en el móvil**: `Window::add_child` solo existe en escritorio y con la función inestable (docs.rs). Lo que hay en el móvil son ventanas completas, una a la vez: en Android se apila una pantalla nueva sobre la anterior y en iPhone la nueva suele **reemplazar** a la anterior (documentación de Tauri sobre ventanas múltiples en móvil). Un navegador así se haría con una vista nativa puesta encima de la de Tauri.
- **Riesgos:** Apple 2.5.6 exige WebKit (se cumple con `WKWebView`); la 4.2.2 se lee de forma incómoda (sección 9); un navegador abierto invita al **desplazamiento sin fin** que D38 y D109 evitan, y al peligro de Hipnosis. Los sitios de plataformas cerradas se vuelven un clic (D50, A12).
- **Veredicto:** es la opción más cara y la de más riesgo. Se deja para el final, si el uso demuestra que Compartir y la ventana de acceso no bastan.

### C. Tres piezas pequeñas, sin navegador completo (recomendada)

Un complemento nativo de Tauri con tres cosas:

1. **Receptor de lo compartido.** La app aparece en «Compartir». Recibe una dirección, la valida y la muestra como **propuesta** (igual que `ExtensionOffer`: nada se agrega solo).
2. **Lector sin pantalla.** Cumple `PageRenderer`. Se usa para la capa 6 en cada actualización y para ofrecerle una foto al selector de entradas.
3. **Ventana de acceso.** Una WebView **visible y atada a un solo sitio**, sin barra de direcciones libre: se abre sobre la fuente, la persona inicia sesión o acepta el aviso de cookies, pulsa «Listo» y se cierra. Comparte cookies con el lector.

- **Da:** los tres gestos. El primero con Compartir (en lugar del icono), el segundo con el lector más el selector, el tercero con el lector. La sesión se consigue con la ventana de acceso, una vez por sitio.
- **No da:** la foto de **lo que la persona está viendo** en su navegador. Compartir entrega la dirección, y la app vuelve a leer la página con su propia WebView, sin las cookies de Chrome o Safari.
- **Cuesta:** un complemento por plataforma, de unos cientos de líneas cada uno, más la extensión de compartir en iPhone. La interfaz y el recolector no cambian.
- **Riesgos:** son los de las secciones 9 y 10. El peor es que Tauri móvil no deje hacer algo de esto, y por eso el plan empieza por probarlo.
- **Veredicto:** cubre lo que hacen las extensiones con una fracción del trabajo y sin abrir un navegador general. Es la recomendación.

### D. Solo compartir

Como C, sin lector ni ventana de acceso.

- **Da:** lo más pequeño y lo más seguro ante las tiendas. Descubre feeds y lee páginas con las capas 1 a 4.
- **No da:** páginas pintadas con JavaScript (sin la capa 6 la app lee una cáscara vacía), ni el selector con una página renderizada, ni sesiones.
- **Veredicto:** es el **primer peldaño** de C, no una alternativa: se construye antes y puede quedarse ahí si el resto no sale.

### E. El teléfono como lector; el escritorio, recolector

El perfil viaja entre aparatos (D62): el escritorio (con las extensiones, y la capa 6 con su sesión) recolecta y el teléfono lee y guarda. Se encuentran por el almacén (D59: carpeta sincronizada o repositorio) o por la maleta.

- **Da:** un teléfono útil sin recolectar nada, y sin gastar su batería. Alinea con D38 y D109: el teléfono no empuja.
- **No da:** nada a quien solo tiene teléfono. Depende de un almacén sincronizado que **aún no está construido** (el adaptador de GitHub no está en `main`; X14 propone Syncthing) y de que dos aparatos no se pisen (C06).
- **Veredicto:** es un **complemento**, no una alternativa. La app móvil debe poder leer un perfil que alguien más recolectó.

### F. El envoltorio: Tauri o Capacitor

Es otro eje: ¿en qué se empaqueta la misma interfaz Svelte?

| | Tauri móvil | Capacitor |
|---|---|---|
| Ya en el repositorio | Sí: shell, transporte nativo, guardado, proyecto Android | No |
| Una sola herramienta para escritorio y móvil | Sí (X06) | No: otra para el escritorio |
| Complementos nativos propios | Kotlin y Swift; el complemento recibe la `WebView` de la app y la `Activity` | Kotlin y Swift; hay más complementos hechos |
| Navegador interno hecho | No | Complemento de la comunidad con `openWebView`, `executeScript` y cookies (Capgo; mantenedor y licencia sin verificar) |
| Madurez móvil | `consolidacion.md` (F-38) la llamaba «base, no producto terminado»; **no la he vuelto a verificar** | Más antigua |

**Recomendación:** quedarse con Tauri y poner un límite de tiempo al experimento. Si X18c o X18b chocan con algo que Tauri no deja, **el costo de cambiar es bajo** si se respeta una regla: todo lo nativo vive detrás de las interfaces `Transport`, `PageRenderer` y el receptor, y la interfaz no sabe quién las cumple.

### G. Descartadas

- **Un navegador sin interfaz en un servidor.** Ya descartado en el ADR 0031: crea un centro (D04, D104) y pierde la sesión de la persona. Puede volver como un transporte más, en un servidor de la propia persona.
- **Pestañas de Chrome (Custom Tabs) y `SFSafariViewController` para leer.** Son el navegador del sistema dentro de la app y comparten sesión, pero el sistema **no deja a la app ver ni inyectar nada en ellas**. Sirven para «abrir el enlace original», no para leer. (El complemento de Capgo las usa en su función `open()`.)

## 6. Comparación

| | A. Web + extensiones | B. Navegador completo | **C. Tres piezas** | D. Solo compartir | E. Lector |
|---|---|---|---|---|---|
| Ofrecer el sitio (D117) | Con extensión | Sí | Sí, con Compartir | Sí | No |
| Señalar entrada (D118) | Con extensión | Sí | Sí | Solo si la página trae sus datos | No |
| Capa 6 (D119) | Con extensión | Sí | Sí | **No** | La hace el escritorio |
| Lee fuentes en el teléfono | **No** (sin transporte) | Sí | Sí | Sí | Lee lo recolectado |
| Sesión de la persona | La de su navegador | La de la app | La de la app, tras iniciar sesión | No | La del escritorio |
| iPhone completo | Con una app que envuelva la extensión | Sí | Sí | Sí | Sí |
| Trabajo nuevo | Poco | **Mucho** | Medio | Poco | Poco, pero hay que construir la sincronización |
| Riesgo de tiendas | Bajo | **Alto** | Medio | Bajo | Bajo |
| Prueba n−1 (D70): ¿funciona sin la pieza nueva? | Sí | No (la app es el navegador) | Sí: sin el complemento, la app queda como la web | Sí | Sí |

## 7. La recomendación

**C, por peldaños, empezando por Android, sobre Tauri.** Cada peldaño se puede usar y se puede dejar ahí.

```mermaid
flowchart LR
  O[Chrome, Safari, otra app] -->|Compartir| S[Receptor de lo compartido]
  subgraph App[App Tauri en el teléfono]
    UI[Interfaz Svelte]
    T[Transporte nativo<br>plugin HTTP]
    R[Lector sin pantalla]
    V[Ventana de acceso]
  end
  S -->|propuesta| UI
  UI --> T --> W[(Web)]
  UI -->|PageRenderer| R --> W
  UI -->|iniciar sesión| V --> W
  V -. mismas cookies .- R
```

Reglas de diseño. Las cuatro primeras evitan que el móvil abra un hueco que el escritorio no tiene.

1. **El lector y la ventana de acceso no son ventanas de Tauri.** Son WebViews nativas planas, sin el puente de Tauri ni capacidades: una página ajena nunca puede llamar a la app ni al llavero. Solo hablan por un canal de mensajes con forma fija.
2. **Las reglas de la lectura se escriben una vez.** El complemento implementa `RenderApi` (abrir, esperar la carga, tomar la foto, cerrar) y `createRenderService` aplica los topes. Así el escritorio y el teléfono se comportan igual y se prueban con las mismas pruebas.
3. **La preferencia es «con navegador», no «con la extensión».** Hoy una fuente guarda `transports: ['extension', 'collector']`. Una maleta que viaje del escritorio al teléfono debe leerse con lo que haya en ese aparato. Hay que decidir en X18c si se reutiliza el valor `extension` (cero cambios de contrato, nombre engañoso) o se añade `webview` (aditivo, pide acuerdo).
4. **Solo en primer plano.** El teléfono actualiza cuando se abre la app, sin notificaciones (D38, D109). En el fondo, como mucho, las capas 1 a 4: en Android el trabajo periódico (`WorkManager`) no baja de 15 minutos y el sistema lo mueve a su conveniencia; en iPhone la documentación de Apple solo habla de «una tarea de refresco corta» (que el sistema decide cuándo la corre es lo que sé, sin verificar hoy). La lectura con navegador no se hace en el fondo.
5. **Wi-Fi por defecto para el lector.** Cargar una página entera, con sus anuncios, cuesta datos y batería (ADR 0031: «es una lectura pesada»). Es un ajuste de la persona, apagado de fábrica para datos móviles.
6. **La ventana de acceso no se ofrece para plataformas cerradas** (D50, A12): el riesgo de la cuenta es de un plugin aparte, y el teléfono no lo trae por la puerta de atrás.
7. **Las sesiones se pueden olvidar.** Un botón «Olvidar mis sesiones» vacía el almacén de datos de la WebView.
8. **Lo compartido es dato hostil.** Se extrae la primera dirección, pasa por `publicFeedUrl` y se muestra como propuesta.

## 8. Cookies y sesiones: lo que cambia

En el escritorio, la capa 6 usa «la sesión que la persona ya tiene en su navegador». En el teléfono eso **no se puede prometer**:

- La WebView de una app guarda sus cookies aparte de las de Chrome y de Safari. La sesión de la persona en su navegador no existe para la app.
- El efecto práctico es una **sesión nueva y propia de la app**, que se crea iniciando sesión una vez en la ventana de acceso. Sirve también para el aviso de cookies o un desafío «no soy un robot»: la persona lo resuelve ahí y el lector lo reutiliza.
- Para los sitios que no piden sesión (la mayoría de los que pintan con JavaScript) no hace falta nada.
- **Google bloquea el inicio de sesión de sus cuentas dentro de WebViews incrustadas** (política conocida; sin verificar hoy). Los sitios que dependan de «entrar con Google» no se podrán leer así. Hay que decirlo en la ventana, no descubrirlo.
- Tauri **no lee las cookies** en Android (`Webview::cookies` devuelve siempre una lista vacía, docs.rs). No hace falta: las usa la propia WebView. Pero la app tampoco puede mostrar «qué sesiones tengo».
- Apple 5.1.1(v) prohíbe guardar fuera del aparato las credenciales o tokens de redes sociales. El diseño no guarda credenciales y las cookies se quedan en el aparato; igualmente, la regla 6 de la sección 7 evita acercarse a ese terreno.
- Lo que se lea con sesión entra al sedimento como cualquier otra cosa y pasa por la membrana antes de poder publicarse (ADR 0031). Esto no cambia, pero en el teléfono la ventana de acceso lo hace más fácil de olvidar: la ventana lo dice con las mismas palabras.

## 9. Android, iPhone y las tiendas

| | Android | iPhone |
|---|---|---|
| Motor de la WebView | Chromium del sistema, se actualiza por separado | WebKit, obligatorio salvo un permiso especial (Apple 2.5.6) |
| Lector sin pantalla | Sin aislar el JavaScript de la página del de la app | Se puede correr el script en un «mundo» aparte (por verificar) |
| Recibir lo compartido | Una declaración en el manifiesto y un trozo de Kotlin | Una extensión de compartir aparte, con carpeta común y memoria limitada. El complemento de la comunidad `tauri-plugin-mobile-sharetarget` (2.0.0, 24-dic-2025) la prepara, pero su propia página la describe con 20 % de documentación, instalación manual y, en Android, «hacer una copia del repositorio» |
| Trabajo en el fondo | `WorkManager`, mínimo 15 min, inexacto | Tarea corta que el sistema decide |
| Construirlo | Cualquier equipo con el SDK de Android | **Una Mac** o un ejecutor de macOS en CI, y la cuenta de Apple |
| Instalarlo | APK directo, F-Droid (tienda de apps libres) o Google Play | Solo por TestFlight (el canal de pruebas de Apple) o la App Store (salvo reglas de la UE) |
| Estado en el repositorio | Proyecto generado, sin APK probado | Nada |

**Distribución en Android.** Google empieza a exigir el registro de desarrolladores el 30 de septiembre de 2026 en Indonesia, Singapur y Tailandia, y en 2027 en todo el mundo. La instalación fuera de las tiendas sigue existiendo, con un flujo avanzado y una advertencia. Hay una **cuenta de distribución limitada y gratuita** (hasta 50 aparatos, sin documento de identidad) pensada para estudiantes y aficionados, y una cuenta completa por 25 dólares. F-Droid publicó el 24 de febrero de 2026 una carta abierta en contra (solo vi el título; no la leí). Choca con la salvaguarda 2 y con D85 («ninguna puerta es obligatoria»): hay que elegir con qué puertas se vive.

**Distribución en iPhone.** Apple pide una cuenta de pago (dato conocido, sin verificar hoy) y revisa cada versión. Puntos del reglamento que importan (copia del 13-dic-2026):

- **2.5.6:** las apps que navegan la web deben usar WebKit. Se cumple.
- **4.2 y 4.2.2** (traducción mía): «deberá incluir funciones, contenido e interfaz que la eleven por encima de un sitio web empaquetado»; y «salvo los catálogos, las apps no deben ser principalmente material de marketing, anuncios, **recortes web, agregadores de contenido** o una colección de enlaces». Un lector de feeds parece caer ahí, aunque los lectores existen en la tienda. El argumento de esta app es lo que hay detrás: un mundo propio, recetas, guardado local, publicar. Es **el riesgo de revisión más grande** y no se puede medir sin enviarla.
- **4.7 y 4.7.2:** permite mini-apps de HTML5 y JavaScript, siempre que no expongan APIs nativas «sin permiso previo de Apple». El mundo corre en una caja sin red que solo ve `window.mundo` (ADR 0011): no expone APIs nativas, y hay que mantenerlo así en el móvil.
- **5.1.1(i) y (ii):** hace falta política de privacidad enlazada en la app y permiso para recoger datos. La app no recoge nada, pero la política se pide igual.

**Licencia.** El núcleo es AGPL-3.0 (D55). La Apple App Store y las licencias de la familia GPL tienen una historia de choque (conocida; sin verificar hoy). El titular del código puede publicar el suyo, pero las contribuciones ajenas que lleguen después podrían complicarlo. **Consultarlo antes de publicar en iPhone**, junto con A02.

## 10. Seguridad: amenazas nuevas

Sigue el método de ADR 0026 (T = tipo de amenaza, A = atacante; numeración propia hasta integrarlas).

| # | Amenaza | Defensa del diseño | Lo que queda |
|---|---|---|---|
| M1 | **Una página leída llama a la app.** Si el lector fuera una ventana de Tauri, una página ajena podría usar las órdenes y llegar al llavero | Regla 1: WebView plana, sin puente ni capacidades. Sin `addJavascriptInterface`; solo un canal de mensajes con origen comprobado | Un fallo de la WebView del sistema. Se actualiza con el sistema |
| M2 | **La página altera el script inyectado** (cambia `MutationObserver`, `Date`) para retrasar o falsear | Los tiempos los controla la app, y la foto se trata como cualquier descarga: tamaño, plazo de 5 s, receta o capa, saneo al mostrar | En Android el script corre en el mismo mundo que la página. Un sitio hostil puede darle un documento falso a *su propia* fuente; no más |
| M3 | **Otra app manda algo raro por Compartir** | Regla 8; nada se agrega solo (igual que `ExtensionOffer`) | — |
| M4 | **En iPhone, la extensión de compartir pasa datos a la app por un esquema de enlace propio** (como hace el complemento de la comunidad), que cualquier app o página puede invocar | Pasar el dato por la carpeta común (App Group) y usar el enlace solo para «despierta, hay algo». No creer lo que traiga el enlace | Trabajo de iPhone extra |
| M5 | **Teléfono perdido o prestado con la app abierta.** El llavero está cifrado con la frase (D62), pero el feed y las sesiones no | Bloqueo de pantalla del sistema; «Olvidar mis sesiones»; X19 (desbloqueo con huella) ya lo contempla | Quien tenga el teléfono desbloqueado ve el feed |
| M6 | **Rebinding de DNS en el transporte nativo.** Un nombre público que resuelve a una dirección privada de la red local | Ya señalado en `docs/prototipos/tauri/NOTAS.md`: falta elegir cómo reducirlo (la defensa habitual es comprobar la dirección **después** de resolver el nombre). Hay que cerrarlo antes de abrir el teléfono a otras personas | Pendiente del prototipo de Tauri |
| M7 | **El lector carga rastreadores desde la dirección de la persona** y el registro de salidas (D96) no ve cada sub-petición | Registrar una entrada por lectura («abrió X con el lector»), no por cada sub-petición; decirlo en pantalla | Rastro de la persona frente al sitio, como en el escritorio |
| M8 | **Batería y datos** | Regla 5; tope de lecturas por actualización, ya existente | La persona puede apagarlo |

## 11. Pruebas de `principios.md` para C

- **Tres cuerpos.** *Lleno:* el teléfono recibe lo que la persona ya tiene y deja pasar lo mismo que el escritorio. *Canceroso, vigilado:* tres envoltorios (escritorio, Android, iPhone) y dos extensiones son muchas variantes (ADR 0021 ya lo dijo); se acota porque todo lo nuevo son **tres adaptadores** detrás de contratos que ya existen, y la interfaz es una sola.
- **Dos preguntas.** *Cómo está hecho:* el complemento nativo es el único código fuera de TypeScript; prejuzga que la WebView del sistema se comporta como una pestaña, y eso se prueba en X18c. *Qué pasa de verdad:* nada de esto se ha corrido en un teléfono; ni siquiera el APK de hoy.
- **Abre o cierra.** Abre: llega a quien solo tiene teléfono (D84) y no cierra el escritorio. Cierra solo si la app se vuelve el único camino; por eso E (leer un perfil recolectado en otro lado) se mantiene.
- **Cuatro desvíos.** Reglas fijas que bloquean: los tiempos de espera de la capa 6 y la lista de plataformas cerradas; se dicen en pantalla. Organización que endurece: tres envoltorios. Agujero negro: sesiones guardadas en el teléfono; las cubre «Olvidar». Fuga convertida en destrucción: perder las sesiones o el perfil si se borra la app; la maleta se exporta igual.
- **Líneas.** 1 (se conecta a cualquier sitio, también a los que pintan con JavaScript), 3 (la maleta sigue siendo el formato; el escritorio sigue sirviendo) y 6 (el círculo se abre por donde la persona decide: ventana de acceso, no feed abierto).
- **Peligros.** *Poder:* las tiendas y la verificación de Android como centro; por eso se mantienen las tres puertas (APK, F-Droid, Play). *Hipnosis:* un navegador completo invita a recorrer sin fin; por eso no se construye primero. *Miedo:* copiar el navegador de las plataformas porque da seguridad. *Intérprete universal:* la capa 3 sigue siendo una heurística; no cambia.

## 12. El plan por peldaños

X18 se parte en cinco prototipos con la forma de `plan/06-prototipos.md`. Ninguno bloquea un hito; cada uno responde una pregunta y se detiene si no la responde en su límite. Sus fichas completas, con el encargo de arranque de X18a, están en `plan/11-movil.md`.

| ID | Prototipo | Pregunta | Límite | Criterio para pasar | Si pasa | Pieza tuya |
|---|---|---|---|---|---|---|
| X18a | **El APK de hoy** | ¿Corre en un teléfono real la app que ya existe? | 2 sesiones | Una tarea de integración continua (CI, la comprobación automática de GitHub) construye el APK de depuración y lo deja descargable (como el `.exe`). En el teléfono: agrega una fuente, lee, guarda la maleta y la reabre. Queda escrita la lista de lo que falla (teclado, botón de atrás, 360 px, arranque en frío). **Se mide el plazo de las recetas** (cierra el pendiente de D112 con `docs/prototipos/medicion-plazo-recetas.md` del PR #7, vía B) | Se abre X18b | `canUpdateNow(red, ahorro)`: cuándo se deja actualizar (Wi-Fi, batería baja…). 3 a 8 líneas |
| X18b | **Recibir lo compartido** | ¿Aparece la app en «Compartir» y entrega la dirección sana? | 3 sesiones (Android) | Desde Chrome, una dirección compartida abre la app con una propuesta («agregar este sitio»), usa las capas 1 a 4 y descubre el feed de un sitio con feed. Un texto hostil no agrega nada | Peldaño usable: ya sustituye el gesto de D117 | `urlFromShared(texto)`: qué dirección se saca de lo compartido (Android manda «Título https://…»). 4 a 10 líneas |
| X18c | **Leer sin pantalla (capa 6 en el teléfono)** | ¿Una WebView sin pantalla lee como lo hace una pestaña de fondo? | 4 sesiones (Android) | Con el sitio de mentira que usa la prueba de punta a punta del ADR 0031 (la app sola lee 0 entradas; con el lector, 4) y cinco sitios reales: lee, se destruye (la memoria no crece tras 20 lecturas), respeta 25 s y 2 MB, rechaza otro sitio y cumple `RenderApi`. Se prueba **con y sin** WebView pegada a la ventana. Se resuelve la regla 3 (`extension` o `webview`) | Se unifica con la extensión: una sola fuente «con navegador» sirve en los dos | `quietMsFor(red)`: cuánta calma se espera, según la red. 3 a 8 líneas |
| X18d | **La ventana de acceso** | ¿Basta una ventana atada a un sitio para iniciar sesión y que el lector la aproveche? | 3 sesiones (Android) | Se inicia sesión en un sitio de prueba; la lectura siguiente trae el contenido con sesión; «Olvidar mis sesiones» lo borra. Se documenta qué sitios **no** dejan (Google, desafíos). Pasa la prueba de la persona que no programa con tres personas | Se cierra el hueco de las sesiones | `isClosedPlatform(host)`: qué sitios no ofrecen la ventana (D50, A12). 3 a 10 líneas |
| X18e | **iPhone** | ¿Se puede repetir X18a–X18d en WebKit, y cuánto cuesta la extensión de compartir? | 6 sesiones, **solo después de que Android pase** | Una Mac o CI en macOS construye la app; el lector lee el mismo sitio de mentira; una extensión de compartir pasa una dirección por la carpeta común. Se envía una versión por TestFlight y se anota qué dice la revisión | Decide si hay app para iPhone | Ninguna en la primera mitad |

**Por verificar, y en qué prototipo.** Nada de esto lo comprobé; lo escribo como supuesto:

- Que la WebView sin pantalla no se frene, o con qué truco (X18c).
- Que Tauri móvil deja crear una vista nativa por encima de la suya y recibir intents sin pelearse con su ciclo de vida (X18b, X18c).
- Que `settleAndSnapshot` convertida a texto sobrevive a la minificación de Vite (X18c).
- Cómo se comportan los inicios de sesión y el aviso de cookies dentro de una WebView (X18d).
- Que Firefox para Android admite hoy las dos extensiones tal cual (solo la prueba A de la sección 5; baratísima, opcional).
- Todo lo que dije de iPhone (mundo aparte de JavaScript, carpeta común, memoria de la extensión de compartir).

**Dependencias.**

- **X14 y el adaptador de GitHub** (D59). Sin una forma de que el perfil llegue al teléfono y vuelva, la app es una isla: depende de abrir una maleta a mano. Conviene decidir cuál va primero.
- **El PR #7** (el contrato `PageRenderer`, `render-service.ts`, `settleAndSnapshot`). X18c y X18d se escriben encima. Si el PR no se une, esas piezas hay que traerlas.
- **La app a 360 px** (D90): ya existe en `main`; X18a la pone a prueba por primera vez en un teléfono.
- **Los contratos** (`TransportKind`): X18c puede pedir un acuerdo (`plan/00-indice.md`, protocolo de acuerdos).

## 13. Lo que le tocaba decidir al usuario (y lo que sigue abierto)

1. ~~¿Android o iPhone primero?~~ **Decidido (D122): Android.** Falta saber qué teléfono usa; X18a lo pregunta.
2. ~~¿Tres piezas (C) o un navegador completo (B)?~~ **Decidido (D122): tres piezas.** El navegador completo solo si el uso lo pide después.
3. **¿Tauri o Capacitor?** Recomendado: Tauri con límite de tiempo; Capacitor es el plan B si X18b o X18c chocan.
4. **Tiendas y puertas.** Se decide al final de X18a, con lo aprendido sobre la verificación de Android. Antes de publicar en iPhone: asesoría sobre AGPL y la revisión de la 4.2.2.
5. **La regla 6** (la ventana de acceso no se ofrece a plataformas cerradas) y la lista de la pieza `isClosedPlatform`.

## 14. Qué no sé

- **No sé qué teléfono usa el usuario.** Elegido Android, X18a empieza preguntándolo; sin un Android real, la ficha propone un emulador con sus límites.
- **No he vuelto a comprobar la madurez de Tauri móvil en diciembre de 2026.** La cita de F-38 es de noviembre y de un blog.
- **No hay APK probado**, de modo que cualquier cifra de tamaño o arranque es una incógnita.
- **Firefox para Android:** la fuente sobre qué extensiones admite es de agosto de 2023. Hay que releerla antes de contar con ella.
- **Las tiendas:** la sección 9 lee el reglamento, no la práctica de los revisores.

## Fuentes

Consultadas el 13 de diciembre de 2026. Cuando la página era una copia guardada, va su fecha.

- Tauri, ventanas múltiples en móvil: <https://v2.tauri.app/learn/mobile-multiwindow/>
- Tauri, PR «feat(mobile): multi-window support»: <https://github.com/tauri-apps/tauri/pull/14484> (copia del 27-sep-2026; no dice si se unió)
- Tauri, `Window::add_child` solo en escritorio y con `unstable`: <https://docs.rs/tauri/latest/tauri/window/struct.Window.html>
- Tauri, `Webview::cookies` sin soporte en Android: <https://docs.rs/tauri/latest/tauri/webview/struct.Webview.html>
- Tauri, complementos móviles en Kotlin y Swift: <https://v2.tauri.app/develop/plugins/develop-mobile/>
- `tauri-plugin-mobile-sharetarget` 2.0.0: <https://docs.rs/crate/tauri-plugin-mobile-sharetarget/latest> (copia del 4-nov-2026)
- Google, verificación de desarrolladores de Android: <https://support.google.com/android-developer-console/answer/16561738> (copia del 13-dic-2026)
- F-Droid, carta abierta (solo el título): <https://f-droid.org/en/2026/02/24/open-letter-opposing-developer-verification.html>
- Apple, reglas de la App Store (hasta 5.1.4): <https://developer.apple.com/app-store/review/guidelines/> (copia del 13-dic-2026; no se leyó el final, donde está 5.2)
- Apple, `BGAppRefreshTaskRequest` («una tarea de refresco corta»): <https://developer.apple.com/documentation/backgroundtasks/bgapprefreshtaskrequest.md>
- Android, `WorkManager`, intervalo mínimo de 15 minutos: <https://developer.android.com/develop/background-work/background-tasks/persistent/getting-started/define-work>
- Mozilla, extensiones en Firefox para Android: <https://blog.mozilla.org/addons/2023/08/10/prepare-your-firefox-desktop-extension-for-the-upcoming-android-release/> (agosto de 2023; copia del 10-dic-2026)
- Mozilla, `tabs.create` en Android: <https://bugzilla.mozilla.org/show_bug.cgi?id=1782389> (copia del 20-nov-2026)
- Capgo, `InAppBrowser` de Capacitor: <https://capgo.app/docs/plugins/inappbrowser/>
