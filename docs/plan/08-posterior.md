# Lo posterior

Lo que viene después de la v1 y de la fase de red. Se enumera para que el diseño de hoy no lo impida. No se planifica todavía: cada punto se planifica cuando llegue su condición.

| Tema | Qué es | Condición para planificarlo | Qué lo prepara hoy |
|---|---|---|---|
| App de escritorio | La misma app con acceso a disco, peticiones sin CORS y tareas en segundo plano | El prototipo X06 pasa y el usuario decide sobre D14 | El núcleo ya corre fuera del navegador; almacén y transporte son adaptadores |
| App móvil (D13) | Capturar y leer desde el teléfono | Tras la app de escritorio, o antes si el usuario lee sobre todo en el teléfono | La app web ya es adaptable y la lista es la vista inicial en pantallas pequeñas. Nota: distribuir código AGPL en algunas tiendas tiene restricciones (E24) |
| SDK público de plugins | Que otras personas escriban conectores, lentes y mundos | Existen dos plugins reales fuera del núcleo (D67) | Los módulos de fábrica ya usan la API con manifiesto |
| Plugin de plataformas cerradas (D50, D66) | Traer lo que la persona ve en plataformas cerradas | El prototipo X05 decide si es importador o captura | La extensión de núcleo y los importadores |
| Agente activo de captura (D50) | Un agente que navega por la persona | Después del plugin anterior, con revisión legal | — |
| Taller de mapas | Componer cartografías propias y colectivas | Tras M4; lo colectivo, con la fase de red | `MapNode` y la lista equivalente |
| Editor del mundo por bloques | Editar el mundo sin código | Cuando alguien que no programa lo use | Parches y plantillas como datos |
| Metabuscador (D30) | Buscar en varios buscadores a la vez | Evaluar tras M4 con la matriz de fuentes | Conectores de API |
| Vecindad semántica | Cercanías por sentido con un modelo local | Prototipo X08 | El contrato de lentes |
| El mundo como sintetizador | Piezas reutilizables para mundos | Prototipo X12 | `window.mundo` |
| Otros almacenes (D18) | Unidades en la nube, S3, WebDAV | Cuando alguien lo necesite: el cuarto adaptador | El contrato de almacén |
| Más idiomas | Catalán, portugués, lo que alguien traduzca | Cuando alguien lo traduzca | Catálogos por idioma |
| Capítulos pendientes de *Mil mesetas* | Rostridad (el perfil como máquina de rostro) y aparato de captura (renta, gratuidad) | Antes de la fase de red | `referencias/mil-mesetas-notas.md` los nombra como pendientes y pertinentes |

## Añadidos en la consolidación

| Tema | Qué es | Condición para planificarlo | Qué lo prepara hoy |
|---|---|---|---|
| **Versión 1.1: la IA dentro de la app** (D101) | Adaptadores, cartógrafa y bandeja de sugerencias | Cerrar la 1.0. Sus fichas ya existen en `04-m3-mundo.md` | El contrato `ia.ts`; el kit; el prototipo X17 |
| **Versión 1.1: pantalla de plugins** (D101) | Anfitrión con permisos visibles | Junto al SDK público | El contrato `plugins.ts` |
| Posadas que reciben solas (D87) | Un servicio que acepta mundos sin intervención del cuidador | Fase de red y piso legal resuelto (D54) | Las posadas manuales y los sobres |
| Mundos colectivos | Varias personas comparten un mundo | Tras ver cómo se usan los sobres | Sobres, anillos; prototipo X04 |
| Gafas inteligentes (D90) | Una superficie de vistazo, voz y cámara | Cuando exista un aparato abierto en el que una persona pueda instalar lo que quiera | Las intenciones y la forma breve (ADR 0025). Dos advertencias escritas: hipnosis y captura de terceros |
| Editor visual del mundo | Componer la página moviendo cosas | Prototipo X16 | Plantillas con perillas |
