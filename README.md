# Feed rizomático

Tu mundo (una página propia) y tu feed (tu línea de errancia por internet), en archivos tuyos. Marco y diseño: `CLAUDE.md` y `docs/`.

## Abrirlo

Necesitas Node 22 o más nuevo y pnpm.

```bash
pnpm install
```

```bash
pnpm start
```

Abre <http://localhost:4173/>. (`pnpm start` construye la app y la sirve junto con el recolector local, que es lo que permite leer fuentes RSS sin que el navegador las bloquee. Solo escucha en tu equipo.)

Para desarrollar con recarga en vivo: `pnpm dev`.

## El recorrido

1. **Crear mi mundo**: elige un color, una frase y anota las 24 palabras de rescate.
2. **Mi edición** → agrega la dirección de un sitio o de su feed RSS o Atom (o usa «Probar con una fuente de ejemplo», que no necesita internet). Si el sitio no tiene feed, la app lee la propia página: sus datos estructurados o su listado de entradas. Cada entrada dice por qué aparece. También puedes hacerlo desde el navegador con la extensión (`extension/`): en el sitio que estás viendo pulsa su icono y **Mandar a mi Feed** (más abajo, «La extensión»). Si prefieres señalar tú una entrada y que se genere la receta, está la segunda extensión («La extensión de recetas»).
3. **Retener** lo que quieras conservar: pasa a «Lo que retuve» y ya no caduca.
4. **Guardar maleta** (o **Cerrar** → *Guardar y cerrar*): se descarga un archivo `.mundo`. **Tu perfil vive solo en la pestaña hasta que lo guardes.**
5. **Abrir mi maleta** con ese archivo. Entras sin tu llave: puedes leer y retener.
6. En «Lo que retuve», **Hacer público**. En «Publicar», escribe tu frase y **Descargar mi mundo (.zip)**: es una carpeta de archivos estáticos con tu página; súbela donde quieras.

## La extensión

Es la pieza de núcleo de la extensión de navegador (`docs/arquitectura/adr/0016-extension-en-dos-piezas.md`). Lee el sitio que estás viendo con las mismas capas que la app (el feed que anuncia, sus datos estructurados o su contenido) y se lo ofrece a tu Feed. Solo actúa cuando pulsas su icono.

```bash
pnpm ext:build            # Chromium: extension/.output/chrome-mv3
pnpm ext:build:firefox    # Firefox: extension/.output/firefox-mv3
```

1. Chromium: abre `chrome://extensions`, activa el modo de desarrollador y **Cargar descomprimida** sobre `extension/.output/chrome-mv3`. (Firefox: `about:debugging` → **Cargar complemento temporal** sobre `extension/.output/firefox-mv3/manifest.json`; puede pedir que concedas a la extensión el acceso a `localhost` en `about:addons`. Solo se probó hasta la construcción.)
2. Abre tu Feed en <http://localhost:4173/> y desbloquea tu perfil. Si lo tenías abierto antes de instalar la extensión, recárgalo.
3. Ve a un sitio y pulsa el icono → **Mandar a mi Feed**. En tu Feed aparece la dirección ya puesta: revisa y pulsa **Agregar y traer novedades**.

La extensión solo habla con una app de este equipo (`localhost` o `127.0.0.1`). Si abres tu Feed en otro puerto, cámbialo en «Dirección de tu Feed», dentro de la ventana de la extensión. Probada en Chromium automatizado; falta probarla con el icono pulsado a mano y en Firefox (`docs/plan/estado.md`).

## La extensión de recetas

Es una segunda extensión (`extension-recetas/`, ADR 0030) para los sitios que no tienen feed. En lugar de leer la página sola, **tú señalas una entrada** de su lista y la extensión deduce la receta (D112) que lee todas las demás. Se instalan por separado y se pueden tener las dos.

```bash
pnpm ext:recetas:build            # Chromium: extension-recetas/.output/chrome-mv3
pnpm ext:recetas:build:firefox    # Firefox: extension-recetas/.output/firefox-mv3
```

1. Chromium: **Cargar descomprimida** sobre `extension-recetas/.output/chrome-mv3` (como en «La extensión»). Firefox: `about:debugging` → **Cargar complemento temporal** sobre `extension-recetas/.output/firefox-mv3/manifest.json`.
2. Abre tu Feed en <http://localhost:4173/> y desbloquea tu perfil (si ya lo tenías abierto, recárgalo).
3. Ve a un sitio con una lista de entradas y pulsa el icono: se abre una pestaña con la página. **Pulsa una entrada** (su título, o la tarjeta entera). La extensión marca las que encontró, enseña las primeras y te avisa si tu Feed, que descarga la página sin JavaScript, no las vería.
4. **Mandar la receta a mi Feed**: en tu Feed aparece la receta ya escrita en «Pegar una receta»; léela y pulsa **Agregar receta**.

Cada extensión recuerda por separado la dirección de tu Feed: si usas otro puerto, cámbialo en las dos («Dirección de tu Feed»). Probada en Chromium automatizado; falta probarla con el icono pulsado a mano, en Firefox y en sitios reales (`docs/plan/estado.md`).

### Leer con tu navegador las páginas que se pintan con JavaScript

Algunos sitios entregan una página vacía y escriben las entradas después con JavaScript; tu Feed, que descarga sin correr scripts, no las ve. Para esos sitios, la extensión de recetas puede leer la página **con tu navegador** cada vez que actualizas (ADR 0031).

1. Con la extensión de recetas, ve al sitio, pulsa el icono y señala una entrada. Activa **Leer esta página con mi navegador al actualizar**: el navegador te pedirá permiso para *ese* sitio, y solo para ese. Puedes quitarlo con **Quitar el permiso**.
2. Manda la receta a tu Feed y agrégala. En la fuente, **Leer con mi navegador** / **Leer sin mi navegador** lo enciende o lo apaga cuando quieras.
3. Al actualizar, la extensión abre el sitio un momento en una pestaña en segundo plano, lee la página ya pintada y cierra la pestaña. Tu navegador y tu Feed deben estar abiertos.

Tres cosas que conviene saber: la página se pide **con tus cookies y tu sesión** (si estás conectada al sitio, se lee lo que tú ves); la extensión lee de una en una y espera unos segundos entre dos lecturas del mismo sitio (`renderGapMs`, una pieza tuya); y una lista que el sitio pinta por tandas muy espaciadas puede leerse incompleta. Probada en Chromium automatizado; falta la ventana de permiso real, Firefox y sitios reales (`docs/plan/estado.md`).

## Comprobar

```bash
pnpm verify
```

Corre los tipos, las pruebas y la construcción (de la app y de la extensión). `pnpm check:pending` lista las piezas que te tocan escribir (`docs/aprendizaje/pendientes.md`).
