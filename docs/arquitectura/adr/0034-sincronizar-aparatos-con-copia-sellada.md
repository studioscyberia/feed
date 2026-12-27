# ADR 0034: Sincronizar los aparatos de una persona con una copia sellada en GitHub

- **Estado:** Propuesto (2026-12-27). La línea general la aceptó el usuario (D125); la forma concreta (D126) espera su revisión en el PR.
- **Revisa en parte** el ADR 0008 (dónde queda la copia de un choque) y precisa los ADR 0001, 0006 y 0024.
- **Decisiones:** D125, D126, D127; apoya D18, D19, D59, D62, D95 y D98. Puntos C06 (dos aparatos que chocan a menudo) y X14.
- **Contrato:** `Etag` admite también `git-blob:<sha1>`, y `LAYOUT.conflicts` y `LAYOUT.syncState`, en `contratos/perfil.ts`. `PlanSync`, `SyncPlan`, `SyncOp`, `SyncBase` y `Store` no cambian.
- **Código:** `src/sync/` (`plan.ts`, `lines.ts`, `run.ts`, `sealed-store.ts`, `github-store.ts`, `keys.ts`, `tauri-http.ts`, `profile-sync.ts`, `repo-address.ts`) y, en la app, `SyncPanel.svelte`.

## Contexto

Alejandro usa la app en el PC (Tauri) y la va a usar en el celular (Tauri en Android, PR del plan móvil). Hoy los dos aparatos solo pueden compartir su perfil a mano, llevando la maleta `.mundo` de uno a otro. Pidió que se sincronicen con su cuenta, sin montar una base de datos.

El diseño ya decía casi todo: el primer almacén sincronizado es un repositorio privado de Git y GitHub nunca tiene la llave (D18, D19, D62); el almacén es un árbol de archivos con adaptadores (D59); la sincronización es un plan puro de tres lados que nunca pierde una versión (ADR 0008); el cifrado usa el formato age (D95). Faltaba construirlo y decidir cuatro cosas que el diseño dejó abiertas, o que el uso con dos aparatos cambia:

1. **Qué ve GitHub.** El ADR 0006 y `estado.md` dejaron el espejo de GitHub *legible*, para que el recolector programado lo lea. Para sincronizar dos aparatos propios, que es lo que se pide ahora, no hace falta.
2. **Cómo se cifra.** La maleta sellada (ADR 0024) es un paquete que se reescribe entero.
3. **Qué pasa cuando los dos aparatos chocan.** El ADR 0008 los trata como raros; C06 dice que con teléfono y portátil no lo son.
4. **Qué archivos viajan.** Algunos son de cada aparato.

## Conceptos nuevos

- **Plan de tres lados y base.** Para saber qué cambió cada aparato no basta comparar las dos listas de archivos: hay que recordar cómo estaban *la última vez que coincidieron*. Eso es la **base**. Si un archivo ya no existe aquí pero la base dice que existía, lo borré yo; si no existe aquí y tampoco estaba en la base, lo creó el otro. Efecto práctico: borrar un archivo en un aparato se propaga al otro sin que reaparezca por error.
- **Idempotente.** Una operación que se puede repetir sin cambiar el resultado. Efecto práctico: si la sincronización se corta a medias (se acaba la batería, se va el Wi-Fi), la siguiente la termina sola, sin duplicar nada.
- **Destinatario age (X25519).** age cifra de dos maneras: con una frase (lento a propósito, protege contra adivinarla) o para una llave pública (rápido). La frase protege la semilla; la llave pública cifra los archivos, que son cientos. Efecto práctico: sincronizar no tarda segundos por archivo.
- **Nombre opaco (HMAC).** Una función de un solo sentido con llave secreta. Efecto práctico: el nombre de cada archivo en GitHub no dice nada de lo que contiene, pero la misma ruta siempre da el mismo nombre.
- **Commit atómico y avance lineal.** En Git, un *commit* guarda varios archivos a la vez, y GitHub solo acepta mover la rama si el nuevo commit continúa el anterior. Efecto práctico: si dos aparatos suben a la vez, uno gana y el otro se entera y reintenta, sin pisar nada.

## Opciones

**Cifrado:** (a) cada archivo sellado por separado; (b) un paquete sellado (la maleta del ADR 0024) que se reescribe entero; (c) seguir en claro.

**Choque:** (a) preguntar antes de seguir; (b) conservar las dos versiones y avisar (ADR 0008); (c) gana el último.

## Decisión

### Cada archivo sellado, con nombres opacos (D126)

El espejo de GitHub guarda **un archivo cifrado por cada archivo del perfil**:

```
rz-sync.json        formato, versión y la semilla cifrada con la frase (la misma caja del llavero)
i.age               el índice: ruta → nombre opaco, huella y tamaño. Cifrado.
o/3f/9c04…e1.age    un archivo del perfil, cifrado con age en texto. Su nombre es un HMAC de la ruta.
```

- Se sube **solo lo que cambió**. El historial del repositorio crece con lo que haces, no con el tamaño del perfil. (Un paquete único habría subido todo en cada sincronización.)
- Las llaves salen de la **semilla** (la de las 24 palabras) con una derivación aparte (`rz:sync`). Con la frase en un aparato nuevo, o con las 24 palabras si se perdió la frase, se abre la copia. GitHub solo tiene la caja de la semilla cifrada con la frase, la misma que ya viaja en `keyring.json`.
- **La llave pública no se publica.** age cifra pero no autentica a quien escribe: quien conociera la llave pública podría fabricar archivos que la app descifraría y creería. Como la llave pública no sale de la caja, quien pueda escribir en el repositorio (el permiso, o GitHub mismo) no puede fabricar archivos aceptables. Lo que sí puede es borrar o volver a un estado anterior; eso es pérdida o atraso, no falsificación, y GitHub guarda el historial.
- Cada archivo lleva su huella en el índice: un archivo cambiado de sitio o dañado se detecta como `corrupt`.
- Es formato age estándar (D95): cualquier herramienta age abre un archivo con la identidad, sin esta app (éxodo, línea 3). Se probó abriendo uno con la biblioteca de age directamente; no con la herramienta de línea de comandos.

**Lo que GitHub ve:** que existe una copia sellada de esta app; cuántos archivos hay; su tamaño aproximado; y cuándo cambia cada uno y cada commit. **Lo que no ve:** fuentes, títulos, direcciones, fechas, rutas ni contenido. El permiso que se le da a la app (fine-grained, un solo repositorio, «Contents» con lectura y escritura) solo sirve para este repositorio.

**Lo que esto no protege:** que alguien con la frase *y* acceso al repositorio lo lea (es lo que se quiere); que alguien sin acceso al repositorio pero con la caja de la semilla adivine la frase (la protección es la de scrypt con factor 16 y la fuerza de la frase: elige una larga); y la forma del tráfico (tamaños y momentos).

### Lo que viaja y lo que no

`DEVICE_SYNC_SCOPE` (en `plan.ts`) lista las carpetas que se sincronizan: todo lo que la persona hace o guarda (`profile.json`, `keyring.json`, `territory/`, `feed/sources/`, `feed/recipes/`, `feed/acts/`, `sediment/`, `humus/`, `world/`, `vocabulary/`, `suggestions/`, `conflicts/`).

No viajan:

- `.rz/`: estado local, nunca (ya lo decía el contrato).
- **`feed/state/`**: lo que cada aparato recuerda de sus propias lecturas (la huella de la última respuesta de cada fuente, qué claves ya vio). Cada lectura lo reescribe, así que sincronizarlo chocaría casi siempre (C06). No hace falta: el sedimento se une por clave y no se duplica, y el aparato nuevo lee cada fuente una vez desde cero.
- `plugins/` y `envelopes/`: permisos y sobres a medio abrir, que son de cada aparato.

### La unión de cambios (ADR 0008, con una corrección)

Las reglas del ADR 0008 se mantienen: cambió un solo lado, se copia; cambiaron los dos igual, nada; borrado en un lado y cambio en el otro, **gana el cambio**; cambiaron los dos distinto un archivo de líneas (sedimento, actos, humus), se unen las líneas por su clave; cambiaron los dos distinto cualquier otro archivo, se conservan las dos versiones y se avisa.

La corrección: **la copia del choque no va junto al original con un sufijo, sino en `conflicts/<aparato>-<huella>/<ruta original>`.** El ADR 0008 decía `<ruta>.conflict-<equipo>`, pero un lector de `feed/sources/` o de `sediment/` tomaría `uno.json.conflict-pc` por una fuente viva y la contaría dos veces. En una carpeta aparte, con la ruta original dentro, restaurar es moverla de vuelta y nada la lee por error. La huella evita que dos choques del mismo archivo se pisen. La versión de este aparato se queda en su sitio y sube; la del otro lado queda a salvo en `conflicts/`, en los dos lados, antes de que nada la pise.

**No pregunta.** Preguntar antes de seguir exigiría una pantalla que hoy no existe y bloquearía la sincronización hasta que la persona responda. Conservar las dos versiones y avisar no pierde nada y no bloquea. La pantalla para resolver los choques es una pieza posterior; C06 dice que debe existir, y cuánto hace falta lo dirá el uso.

Unir líneas es **conmutativa, idempotente y asociativa** (probado con datos al azar): dos aparatos llegan al mismo resultado sin ponerse de acuerdo antes. Cuando dos copias de una línea con la misma clave difieren, `pickLine` decide cuál queda (pieza del usuario); la unión se la entrega siempre en el mismo orden, así que su elección no puede romper que los aparatos converjan.

### Aplicar el plan

`syncOnce` lista los dos lados, planifica, aplica **primero lo local y después el espejo** y devuelve la base nueva. Cada operación es idempotente, así que si algo se corta se termina en la siguiente corrida. Si alguien escribió mientras tanto (el otro aparato en el espejo, o la persona aquí), el almacén devuelve `conflict` y se vuelve a empezar desde las listas, hasta tres veces. Si el espejo falla (sin red, sin permiso) devuelve el error y deja la base como estaba. Si los dos lados tienen `profile.json` con distinto `id`, se niega a mezclar dos perfiles distintos (`ProfileMismatchError`); el aparato nuevo debe abrir primero el perfil del espejo.

### Activarla en la app (D127)

`profile-sync.ts` junta las piezas en tres gestos, y `SyncPanel.svelte` (el panel «Sincronizar» de la cabecera) los pone delante de la persona. Solo existe en Tauri (escritorio y Android): en el navegador el panel lo dice y no hace nada.

- **Primer aparato (`connectFirst`).** Se escribe el repositorio, el permiso y una frase nueva (dos veces). Antes de crear nada se comprueba que el permiso llega, que el repositorio **es privado** y que tiene un primer commit; si es público se rechaza, porque la copia lleva la semilla cerrada con la frase y en un repositorio público cualquiera podría descargarla y probar frases sin límite. Si no había llave, se crea (las 24 palabras se entregan a la pantalla en cuanto existen, antes de tocar la red, para que un corte no las pierda), se guarda `keyring.json`, se prepara el repositorio (`rz-sync.json`), se guarda el permiso como secreto `store:github` del llavero, se añade el espejo a `profile.json` y se hace la primera sincronización. Un repositorio que ya guarda una copia no se pisa: si no hay llave se pide conectar como aparato nuevo, y si la semilla es otra se rechaza (`ForeignCopyError`).
- **Aparato nuevo (`connectJoin`).** Repositorio, permiso y la frase del primer aparato. Se abre la copia con la frase, el perfil de este aparato **adopta el `profile.json` de la copia** (mismo identificador y ajustes) y se sincroniza con base vacía: lo que difiere se une y nada se da por borrado. La receta de fábrica de un aparato sin uso se quita para que no quede junto a la de la copia; si la persona ya usó este aparato, no se borra nada y las dos recetas conviven. Si este aparato ya tiene una llave propia se niega (`has-own-key`): mezclar dos semillas no tiene sentido. Después de bajar, se abre la llave con la misma frase y se guarda el permiso de este aparato.
- **Sincronizar (`syncNow`).** Pide la llave abierta. La frase se pide **una vez cada vez que se abre la app**: el permiso vive dentro del llavero y solo se abre con ella. Por eso no hay sincronización automática al abrir: sin la frase no hay permiso, y guardar la frase o el permiso sin cifrar en el equipo (o en el llavero del sistema) es otra decisión.
- **La base sale de `.rz/`.** El contrato la ubicaba en `.rz/sync/<espejo>.json`, pero `.rz/` no entra en la maleta y el guardado automático solo conserva la maleta: al reabrir la app la base se habría perdido y cada diferencia se habría tratado como un choque. Ahora vive en `sync/<espejo>.json` (`LAYOUT.syncState`), dentro del perfil, fuera de `DEVICE_SYNC_SCOPE` (es de cada aparato y no viaja). Un archivo dañado equivale a no tener base: se vuelve a planificar sin perder nada.
- **Los secretos se guardan.** `makeSigner` ya llamaba a un `onChange` que `ProfileSession.unlock` no conectaba, así que `setSecret` no persistía. Ahora la sesión guarda la frase solo en memoria mientras la llave está abierta (`lock` y `close` la sueltan), vuelve a cerrar `sealedSecrets` y reescribe `keyring.json`. `keyring` y `manifest` de la sesión dejan de ser de solo lectura (`attachKeyring`, `updateManifest`, `reload`).
- **`keyring.json` viaja** (está en `DEVICE_SYNC_SCOPE`, dentro de la copia sellada), así que el permiso de GitHub viaja cifrado con la frase a los demás aparatos. Si cada aparato usa un permiso distinto y los dos lo cambian, `keyring.json` choca y queda la versión del otro en `conflicts/`: no se pierde nada, pero es ruido. Usar el mismo permiso en los dos lo evita.
- **Dirección del repositorio.** `parseRepoAddress` acepta `dueño/repositorio` y la dirección web; es una pieza para que la reescriba la persona (pendiente 30).

### El almacén de GitHub

`GithubStore` habla con la API de Git de GitHub (referencias, commits, árboles y objetos) y nada más. Cada lote es **un solo commit**; la rama se actualiza sin `force`, así que si otro aparato empujó antes, GitHub lo rechaza y no se pisa nada. Los archivos de texto de hasta 1 MB viajan dentro de la petición que crea el árbol, y el resto como objetos aparte: unas pocas peticiones por sincronización, no una por archivo (según la documentación de GitHub limita las que crean contenido a unas 80 por minuto y 500 por hora; dato de memoria, sin verificar hoy). La huella de un archivo es el hash de objeto de Git (`git-blob:`), que GitHub entrega sin descargar nada. El cliente HTTP es el nativo de Tauri (el mismo plugin del recolector): funciona igual en escritorio y en Android, sin CORS.

## Efectos

- **Cada aparato conserva su copia y sigue funcionando sin internet.** El espejo es opcional y reemplazable: `SealedStore` envuelve cualquier `Store`, y la unión no sabe qué hay debajo (prueba n−1, D70). Una carpeta sincronizada con Syncthing (X14) sería otro adaptador debajo del mismo `SealedStore`, sin tocar lo demás.
- **La frase pasa a ser la llave de todo.** Si se pierde la frase y las 24 palabras, la copia en GitHub no se puede abrir. La hoja de rescate (M0-I3, hoy sin construir) pasa a ser más importante.
- **El feed del PC no tiene frase hoy.** `openFeedProfile` crea un perfil sin llavero. Activar la sincronización lo crea: pide una frase, genera las 24 palabras y guarda el llavero en el perfil.
- **La versión web no llega a GitHub.** La política de seguridad de la página (`connect-src 'self'`) solo deja hablar con la propia app. El escritorio y Android sí. Dejarlo así mantiene D63 (la página no carga nada de terceros); si se quiere sincronizar desde el navegador, es una decisión aparte.
- **El historial puede crecer.** Cada sincronización crea un commit y reescribe los archivos de sedimento del día. El ADR 0002 prevé una rama aparte para el sedimento que se reinicia cada cierto tiempo; no está construida y no se ha medido cuánto pesa un perfil real. Hasta medirlo, queda abierto si hace falta (Abierto, abajo).
- **Primera conexión.** El repositorio debe existir, ser privado y tener al menos un commit (basta crearlo con un README). El permiso se escribe una vez por aparato: no puede venir del llavero, porque el llavero está dentro de lo que se descarga con él.
- **Estos tests no hablan con GitHub de verdad.** `fake-github.ts` imita la API a partir de la documentación y de lecturas reales; no sustituye una prueba con un repositorio y un permiso reales.

## Pruebas de principios.md

- **Tres cuerpos:** lleno (lo escrito en un aparato circula al otro); no vacío (nada se borra en silencio: gana el cambio y las dos versiones quedan); no canceroso (el espejo es un `Store` más, reemplazable).
- **Dos preguntas.** *Cómo está hecho:* prejuzga que GitHub sirve de espejo y que un aparato nuevo tiene acceso al repositorio antes de tener la frase. *Qué pasa de verdad:* probado con 300 historias al azar de dos aparatos por corrida (1500 al escribirlo) (nada de lo escrito desde la última sincronización desaparece; los dos terminan iguales y el espejo también), con un GitHub de mentira y con un archivo sellado abierto con la identidad fuera de la app. **No** probado contra GitHub real, en un teléfono ni con un perfil de verdad.
- **Abre o cierra:** abre (cualquier almacén puede ser espejo; el formato es age estándar y se abre sin la app). Cierra solo si la frase se pierde: por eso las 24 palabras recuperan también la copia.
- **Cuatro desvíos.** *Reglas fijas que bloquean:* «gana el cambio» puede resucitar algo que se quería borrar; no bloquea ni pierde, y avisa. *Organización que endurece:* ninguna nueva. *Agujero negro:* GitHub no lo es, porque cada aparato tiene todo. *Fuga convertida en destrucción:* trabajar en dos sitios no destruye nada.
- **Líneas:** 3 (refugio y éxodo: age abre sin la app; cada aparato tiene la copia entera), 2 (n−1: sin GitHub todo sigue igual) y 6 (membrana: lo local y lo que es de cada aparato no viaja). **Peligros que vigila:** Poder (GitHub como centro: es un adaptador, D19) y Abolición (perder la frase y quedarse sin copia).

## Abierto

- Si el sedimento debe viajar en una rama aparte que se reinicia (ADR 0002), o no viajar, según lo que pese un perfil real. Se mide antes de decidir.
- La pantalla para resolver choques, y el aviso cuando los hay.
- La hoja de rescate (M0-I3): las 24 palabras se muestran una vez al activar, pero todavía no hay una hoja para imprimir ni una forma de volver a verlas.
- Probar la pantalla en un teléfono real y contra GitHub de verdad: lo construido se probó con un GitHub de mentira y con la pantalla compilada, no usándola.
- Sincronizar sin escribir la frase cada vez que se abre la app (requiere guardar algo en el equipo: otra decisión).
- Cambiar la frase y desconectar la copia de GitHub borrando lo que hay allí: hoy «Desconectar» solo quita la conexión de este aparato.
- Sincronizar desde el navegador (hoy no).
- Un único espejo por perfil: varios espejos a la vez necesitan una base por espejo (ya prevista: `sync/<espejo>.json`).
