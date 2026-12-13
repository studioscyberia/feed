# Feed rizomático

Herramienta personal open source que se volverá red. Cada persona tiene un **mundo** (su territorio: una web propia) y un **feed** (su línea de errancia por internet y por otros mundos). Todo vive en archivos de la persona, enlazados como un grafo donde cualquier cosa se conecta con cualquier otra y ninguna pieza se vuelve centro. El marco conceptual es el ritornelo y el rizoma de *Mil mesetas*.

Marco y diseño: `CLAUDE.md` y `docs/` (empieza por `docs/README.md`; la idea en una página está en `docs/vision.md`).

## Dónde está cada cosa

El proyecto está en construcción y el trabajo avanza en varias líneas a la vez. Estado a 13 de diciembre de 2026:

| Línea | Qué tiene |
|---|---|
| `main` | El diseño completo (`docs/`) y la app: crear tu mundo; leer fuentes RSS, Atom y JSON Feed en una **lista cronológica** con miniaturas; descubrir el feed de un sitio; **recetas** para leer páginas sin feed (`src/collector/`); guardado automático en el navegador (OPFS); retener; guardar tu maleta `.mundo`; publicar tu página como carpeta estática; y un prototipo de **app de escritorio con Tauri 2** (`src-tauri/`, notas en `docs/prototipos/tauri/NOTAS.md`). Hay comprobaciones automáticas (CI) en cada PR. Es lo que describe el resto de este README. |
| PR #7 (borrador) | Leer páginas sin feed y ofrecerlas desde dos extensiones de navegador, con lectura con tu navegador para las páginas pintadas con JavaScript. Su rama (`claude/project-thread-pvbgdp`) trae un README que explica cómo cargar las extensiones. |
| PR #8 (borrador) | La piel visual «Micelio» de la interfaz. |

Lo que no está unido todavía no está descrito en las secciones de abajo: esas se refieren a `main`.

## Licencia

AGPL-3.0 para el núcleo (decisión D55 de `docs/decisiones.md`); el texto está en `LICENSE`. La misma decisión prevé MIT para el SDK de plugins y las plantillas.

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
2. **Mi feed** → «Agregar una fuente»: la dirección de un feed RSS, Atom o JSON Feed (o usa «Probar con una fuente de ejemplo», que no necesita internet). Las entradas aparecen en una lista cronológica; la edición es una vista opcional y cada entrada dice por qué aparece.
3. **Retener** lo que quieras conservar: pasa a «Lo que retuve» y ya no caduca.
4. **Guardar maleta** (o **Cerrar** → *Guardar y cerrar*): se descarga un archivo `.mundo`. En un navegador con OPFS, tus fuentes se guardan solas en la carpeta privada del navegador (una sola pestaña guarda), pero «borrar datos del sitio» las elimina: guarda una copia de vez en cuando. Sin OPFS, **tu perfil vive solo en la pestaña hasta que lo guardes.**
5. **Abrir mi maleta** con ese archivo. Entras sin tu llave: puedes leer y retener.
6. En «Lo que retuve», **Hacer público**. En «Publicar», escribe tu frase y **Descargar mi mundo (.zip)**: es una carpeta de archivos estáticos con tu página; súbela donde quieras.

## Comprobar

```bash
pnpm verify
```

Corre los tipos, las pruebas y la construcción. `pnpm check:pending` lista las piezas que te tocan escribir (`docs/aprendizaje/pendientes.md`).
