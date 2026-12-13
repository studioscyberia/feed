# ADR 0027: El territorio se trae hecho

- **Estado:** Aceptado (2026-11-16). Extiende los ADR 0011 y 0022; no los reemplaza.
- **Decisiones:** D102 a D108. Respuestas del usuario en las dos rondas del giro del territorio (`../../territorio.md`).
- **Contrato:** `ProfileSource` (`text-bundle`), `EntryReview`, `Door.review` y los hallazgos nuevos `external-reference`, `missing-media` y `media-too-large` en `perfil.ts`; `WorldApi`, `SandboxPolicy`, `PublicNode`, `Publisher` y los problemas nuevos `media-not-reduced`, `no-alt` y `media-too-large` en `mundo.ts`; `OfferNode`, `OfferContact`, `WorkMedium`, la clase `collection` de `MapNode` y los campos `bytes` y `reduced` de `MediaRef` en `datos.ts`.

## Contexto

El encargo pedía un constructor dentro de la app para que quien no programa armara su territorio. El usuario quiere una libertad que ningún constructor da: que cada persona haga su página como quiera, hasta esconder su menú dentro de un juego. Y precisó qué es lo que el proyecto debe construir: recibir ese mundo, conectarlo con los demás y el feed.

El diseño ya tenía las piezas: el kit y la revisión de entrada (ADR 0022) y las cuatro barreras del mundo (ADR 0011). Estaban repartidas entre M0 y M3, detrás del feed.

## Opciones

1. Un constructor por bloques dentro de la app (cuatro variantes en `territorio.md`, sección 3).
2. El mundo se hace fuera y la app lo recibe.
3. Las dos cosas a la vez.

## Decisión

Opción 2. La opción 1 queda como un «montaje» que la plataforma quizá ofrezca después.

**Un mundo trae tres cosas** (D103):

| Parte | Dónde vive | Quién la ve |
|---|---|---|
| Código: HTML, CSS y JavaScript | `world/current/` | Todos |
| Lo que comparte: nodos con visibilidad pública | `territory/nodes/` | Todos y los feeds de quienes lo siguen. Se firma al publicar |
| Lo privado: nodos con visibilidad privada | `territory/nodes/` | Solo la persona. El código nunca lo recibe |

**El camino de entrada es uno solo** para todo mundo que no creó la puerta: revisión de entrada sin ejecutar nada, después caja aislada. No hay un camino de confianza para «mi propia IA».

**La revisión de entrada gana una comprobación:** busca en el código, sin ejecutarlo, referencias a otros servidores (scripts, estilos, tipografías, marcos) y las informa en palabras llanas. No bloquean: la caja aislada ya impide cargarlas. Sirve para que la persona sepa por qué su mundo se ve distinto y se lo pida a su IA.

**Un mundo que aún no se ha aceptado no carga nada remoto**, ni siquiera imágenes, y no corre hasta que la persona lo pide (amenazas 28 y 33). Es una precisión del ADR 0011, que permite imágenes y medios por `https`: eso vale después de aceptar.

**El código corre sin red** (D105), en la app y publicado. El kit lo declara antes de que la persona construya. Queda abierto si un mundo publicado puede declarar conexiones (A10).

**Conectar es sin centro** (D104): publicar en un hosting que la persona elige, y seguir por dirección. No hay servidor del proyecto.

**La app sigue pudiendo añadir a lo que se comparte.** Retener del feed o escribir una nota crea nodos; el código del mundo los muestra por `window.mundo` sin rehacerse.

**El mundo mínimo de fábrica** (el que hoy nace de un color) se conserva, para quien quiera usar el feed sin haber traído un mundo.

## Efectos

- El plan se reordena: kit, revisión de entrada, caja aislada, cáscara, publicador completo y leer otros mundos pasan al frente. Plantillas de fábrica, perillas y el editor de código salen de la 1.0.
- La calidad del kit pasa a ser lo que decide si el producto funciona. Se mide con un prototipo antes de construir (PT1 en `territorio.md`, sección 11).
- Quien no usa ninguna IA ni escribe HTML se queda con el mundo mínimo. Es una pérdida real frente a un constructor, y se acepta.
- Las páginas que las IA escriben suelen cargar bibliotecas ajenas: llegarán incompletas hasta que el kit y la revisión lo corrijan.
- Un mundo hecho fuera puede ser inaccesible. La carpeta pública lleva siempre la versión simple del contenido, sin JavaScript (ADR 0011), y el kit pide a la IA texto alternativo y contraste.

## Pruebas de principios.md

- **Tres cuerpos:** lleno, si traer un mundo funciona a la primera o a la segunda. Se evita el canceroso de un constructor de sitios.
- **Dos preguntas:** está hecho de archivos descritos en público; no prejuzga cómo es una página ni con qué se hace.
- **Abre o cierra:** abre a cualquier herramienta presente o futura.
- **Líneas:** 2 (se avanza quitando), 6 (el territorio lo hace la persona, sin molde) y 7 (artesano con sus herramientas). Salvaguarda 2. **Peligro que vigila:** Poder (un proveedor de IA como paso obligado: el kit no nombra ninguno y sirve también a quien escribe a mano) y Claridad (que la revisión de entrada juzgue el código en vez de aislarlo).
