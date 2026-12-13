# Feed rizomático

Herramienta personal open source que se volverá red. Cada persona tiene un **mundo** (su territorio: una web propia) y un **feed** (su línea de errancia por internet y por otros mundos). Todo vive en archivos de la persona, enlazados como un grafo donde cualquier cosa se conecta con cualquier otra y ninguna pieza se vuelve centro. El marco conceptual es el ritornelo y el rizoma de *Mil mesetas*.

Marco y diseño: `CLAUDE.md` y `docs/` (empieza por `docs/README.md`; la idea en una página está en `docs/vision.md`).

## Dónde está cada cosa

El proyecto está en construcción y el trabajo avanza en varias líneas a la vez. Estado a 13 de diciembre de 2026:

| Línea | Qué tiene |
|---|---|
| `main` | El diseño completo (`docs/`) y la app: se abre directo en «Mi feed» (sin crear perfil), con una **lista cronológica** con miniaturas, descubrimiento del feed de un sitio, **recetas** para leer páginas sin feed (`src/collector/`) y guardado automático (en el navegador con OPFS; en escritorio, en el equipo). Incluye un prototipo de **app de escritorio con Tauri 2** (`src-tauri/`, notas en `docs/prototipos/tauri/NOTAS.md`) y comprobaciones automáticas (CI) en cada PR. Es lo que describe el resto de este README. |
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

1. La app abre directo en **Mi feed**: no hay que crear un perfil. Tus fuentes se guardan solas (en el navegador, en la carpeta privada que da OPFS; **«borrar datos del sitio» las elimina**, así que conviene guardar copia).
2. **Agregar una fuente**: la dirección de un feed RSS, Atom o JSON Feed (o de un sitio: la app busca su feed). Si el sitio no tiene feed, se puede pegar una **receta** para leer su página.
3. **Actualizar todas** trae las novedades. Se ven como **Lista** cronológica (con miniaturas, y filtrable por fuente) o como **Edición**, donde cada entrada dice por qué aparece.
4. En «Mis fuentes» puedes **quitar** una fuente.

Hoy quedan fuera de la vista, y su código se conserva para cuando vuelva el territorio: crear tu mundo con color y 24 palabras de rescate, «Lo que retuve», guardar la maleta `.mundo` y publicar tu página como carpeta estática.

## Comprobar

```bash
pnpm verify
```

Corre los tipos, las pruebas y la construcción. `pnpm check:pending` lista las piezas que te tocan escribir (`docs/aprendizaje/pendientes.md`).
