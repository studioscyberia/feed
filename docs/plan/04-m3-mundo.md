# M3 · Mundo

> **Consolidación (2026-11-12).** `09-consolidacion.md` añade tareas a este hito y cambia algunas de estas fichas. Donde digan otra cosa, manda aquel archivo.

**Qué entrega.** El territorio propio: un mundo que nace de una marca, se edita con código, plantillas e IA dentro de una caja aislada, guarda su bitácora, se publica con citas por referencia, y lee y es leído por otros mundos (red cero).

**Terminado cuando:** pasa M3-V1: el usuario crea su mundo desde una marca, lo edita con código y con plantillas con perillas, deja entrar por la revisión de entrada un mundo hecho con el kit y su IA, ve su bitácora, lo publica en un hosting gratuito, y otro mundo de prueba lo sigue.

**Depende de:** M2 completo. Las fichas siguen el formato de `01-m0-esqueleto.md`.

## Carril W · Mundo

### M3-W1 · El diseño nace de la marca

- **Objetivo:** la función pura que convierte una marca en valores de diseño, con contraste garantizado.
- **Posee:** `packages/world/src/tokens/**`.
- **Depende de:** M2. **Paralela con:** M3-W2, M3-W5, M3-IA1, M3-IA2.
- **Contratos:** implementa `DeriveTokens`, `Mark`, `DesignTokens` (`mundo.ts`).
- **Terminado cuando:** `pnpm --filter @rz/world test tokens` pasa: la misma marca da los mismos valores; con mil colores al azar, el texto sobre el fondo cumple siempre 4,5 a 1.
- **Decisiones y ADR:** D44, D77 · ADR 0011.
- **Principios:** línea 6 (lo expresivo precede a lo posesivo) · vigila el ideal trascendente (la paleta "correcta").
- **Aprender haciendo:** el usuario escribe cómo sale el color de acento a partir del color de la marca.

### M3-W2 · Vista pública y puente

- **Objetivo:** filtrar los nodos a lo que el mundo puede ver y atender las peticiones del puente con límite de ritmo.
- **Posee:** `packages/world/src/public-view/**`; `packages/world/src/bridge/**`.
- **Depende de:** M2. **Paralela con:** M3-W1, M3-W5.
- **Contratos:** implementa `PublicNode`, `PublicQuery`, `BridgeRequest`, `BridgeResponse`.
- **Terminado cuando:** `pnpm --filter @rz/world test public-view bridge` pasa, incluida la prueba de propiedades: ningún nodo privado, ni campo interno, aparece en ninguna respuesta, sea cual sea la consulta.
- **Decisiones y ADR:** D64 (barrera 1), D41 · ADR 0011.
- **Principios:** línea 6 (membrana) · vigila Claridad.
- **Aprender haciendo:** el usuario escribe la lista de campos que pasan de un nodo a su vista pública.

### M3-W3 · Caja aislada

- **Objetivo:** cargar el código del mundo en un iframe sin origen ni red, e inyectarle `window.mundo`.
- **Posee:** `packages/world/src/sandbox/**`; `packages/world/src/api-client/**`.
- **Depende de:** M3-W2. **Paralela con:** M3-W4, M3-W6.
- **Contratos:** implementa `SandboxPolicy`, `WorldApi` (lado de la caja).
- **Terminado cuando:** `pnpm test:e2e -- sandbox` pasa con un mundo hostil que intenta pedir a la red, navegar la página, abrir ventanas, leer el almacenamiento y alcanzar a la app: todo falla, y la app sigue respondiendo.
- **Decisiones y ADR:** D64 (barrera 2) · ADR 0011.
- **Principios:** salvaguarda 3 · vigila el cuerpo vacío (un mundo que no puede hacer nada).
- **Aprender haciendo:** el usuario escribe un ataque más para el mundo hostil y comprueba que falla.

### M3-W4 · Cáscara y `window.mundo` estático

- **Objetivo:** la página pública que carga el mundo como dato dentro de la misma caja, y la versión de `window.mundo` que lee archivos estáticos.
- **Posee:** `packages/world/src/shell/**`.
- **Depende de:** M3-W2. **Paralela con:** M3-W3, M3-W6.
- **Contratos:** implementa `WorldApi` (publicado).
- **Terminado cuando:** `pnpm test:e2e -- shell` pasa: una carpeta pública servida desde la misma dirección que una página con un secreto guardado no puede leerlo; el mismo mundo de ejemplo se ve igual en la app y publicado; sin JavaScript, la página muestra el contenido público como HTML.
- **Decisiones y ADR:** D64 (barrera 3) · ADR 0011.
- **Principios:** línea 3 (funciona en cualquier hosting) · vigila Poder (la cáscara como pieza obligada).
- **Aprender haciendo:** el usuario escribe el HTML sin JavaScript de un nodo público, con sus microformatos.

### M3-W5 · Versiones y parches

- **Objetivo:** instantáneas del mundo, restaurar, bifurcar como plantilla y aplicar parches enteros.
- **Posee:** `packages/world/src/versions/**`; `packages/world/src/patch/**`.
- **Depende de:** M2. **Paralela con:** M3-W1, M3-W2.
- **Contratos:** implementa `WorldVersions`, `WorldPatch`; produce `DesignChangeNode`.
- **Terminado cuando:** `pnpm --filter @rz/world test versions patch` pasa: dos mundos iguales dan la misma instantánea; restaurar crea un cambio de diseño nuevo; un parche que no aplica limpio no cambia nada.
- **Decisiones y ADR:** D81, D43, D12 · ADR 0019.
- **Principios:** líneas 3 y 7 (intercalar, no reemplazar) · vigila el ideal (una versión "buena").
- **Aprender haciendo:** el usuario escribe el cálculo del hash de una instantánea a partir de sus archivos.

### M3-W6 · Plantillas de fábrica

- **Objetivo:** dos plantillas de mundo que usan `window.mundo`, toman sus valores de la marca y cumplen AA.
- **Posee:** `packages/starter/templates/**` salvo `hoja/`.
- **Depende de:** M3-W2 (la forma de `WorldApi`). **Paralela con:** M3-W3, M3-W4.
- **Contratos:** consume `WorldApi`, `DesignTokens`.
- **Terminado cuando:** `pnpm --filter @rz/starter test templates` pasa: cada plantilla carga en la caja con datos de ejemplo y supera el análisis de accesibilidad.
- **Decisiones y ADR:** D42, D71 · ADR 0011.
- **Principios:** línea 6 (las plantillas son puntos de partida, no moldes) · vigila Poder.
- **Aprender haciendo:** el usuario escribe a mano una tercera plantilla mínima: una página que lista su zona de citas.

## Carril I · Facetas

### M3-I3 · Facetas y documento de identidad

- **Objetivo:** crear más de una faceta, elegir con cuál se firma cada cosa, retirar una faceta nombrando o no a su sucesora, y generar el documento de identidad que se publica.
- **Posee:** `packages/identity/src/facets/**`; `apps/web/src/areas/facets/**`; `packages/i18n/messages/es/facets.json`.
- **Depende de:** M2. **Paralela con:** M3-W1, M3-W2, M3-W5, M3-IA1, M3-IA2.
- **Contratos:** implementa `Signer.addFacet`, `Signer.retireFacet`, `FacetEntry`, `IdentityDocument`; produce `FacetNode`.
- **Terminado cuando:** `pnpm --filter @rz/identity test facets` y `pnpm test:e2e -- facets` pasan: dos facetas del mismo perfil no comparten nada que permita relacionarlas desde fuera; retirar una faceta la marca en el documento con su fecha; la interfaz dice que facetas separadas no son anonimato.
- **Decisiones y ADR:** D25, D65 · ADR 0005.
- **Principios:** línea 2 (la persona es una multiplicidad de facetas) · vigila Miedo (un perfil único disfrazado) y el ideal (la faceta "verdadera").
- **Aprender haciendo:** el usuario escribe el texto que explica, al crear una segunda faceta, qué separa y qué no.

## Carril P · Publicar

### M3-P2 · Publicador completo

- **Objetivo:** la carpeta pública entera: cáscara, mundo como dato, nodos firmados, índice, manifiesto, identidad, feeds Atom y JSON, cabeceras y página de contacto.
- **Posee:** `packages/publisher/src/**` (lo retoma de M0-P1); `golden/v1/publish/m3/**`.
- **Depende de:** M3-W4, M3-W2, M3-I3. **Paralela con:** M3-IA3.
- **Contratos:** implementa `Publisher` completo, `PublicManifest`, `PublicIndex`, `IdentityDocument`.
- **Terminado cuando:** `pnpm --filter @rz/publisher test` pasa: el perfil de ejemplo da la carpeta dorada; publicar dos veces no cambia nada; los feeds validan; ningún medio ajeno copiado sale.
- **Decisiones y ADR:** D26, D45, D68, D65 · ADR 0012.
- **Principios:** líneas 1 y 6 · vigila Claridad.
- **Aprender haciendo:** el usuario escribe una entrada del feed Atom a partir de un nodo público.

### M3-P3 · Publicar y "cómo me ven"

- **Objetivo:** ver el mundo como lo verá un visitante, resolver los problemas señalados y publicar en una carpeta, una descarga o un repositorio público.
- **Posee:** `apps/web/src/areas/publish/**` (lo retoma de M0-A4).
- **Depende de:** M3-P2, M3-W3. **Paralela con:** M3-A13, M3-A14.
- **Contratos:** consume `Publisher`, `PublishPlan`, `PublishIssue`.
- **Terminado cuando:** `pnpm test:e2e -- publish` pasa: "cómo me ven" no exige la frase y publicar sí; cada problema lleva al nodo que lo causa; si el destino comparte dirección con la app, se avisa.
- **Decisiones y ADR:** D78, D62 · ADR 0012.
- **Principios:** líneas 4 y 6 (ver antes de actuar) · vigila Claridad.
- **Aprender haciendo:** el usuario escribe el texto de cada problema de publicación y qué hacer con él.

## Carril A · App

### M3-A13 · Marca, editor y bitácora

- **Objetivo:** elegir una marca, ver nacer el mundo, editarlo con el editor de código y con plantillas, previsualizarlo en la caja y recorrer su bitácora.
- **Posee:** `apps/web/src/areas/world/**`; `packages/i18n/messages/es/world.json`.
- **Depende de:** M3-W1, M3-W3, M3-W5, M3-W6. **Paralela con:** M3-P3, M3-A14.
- **Contratos:** consume `Mark`, `WorldVersions`, `WorldPatch`.
- **Terminado cuando:** `pnpm test:e2e -- world` pasa: un mundo se crea desde un color, una frase o una imagen; el editor solo se descarga al abrirlo; deshacer y bifurcar funcionan sin Git.
- **Decisiones y ADR:** D42, D43, D44, D77 · ADR 0011, 0019.
- **Principios:** líneas 6 y 7 (artesano, no creador) · vigila Miedo (un formulario de perfil).
- **Aprender haciendo:** el usuario edita su propio mundo con el editor y escribe el componente que muestra un cambio de diseño en la bitácora.

### M3-A14 · Citas y zonas

- **Objetivo:** citar por referencia, definir zonas del mundo, marcar visibilidad y licencia.
- **Posee:** `apps/web/src/areas/quotes/**`; `packages/i18n/messages/es/quotes.json`.
- **Depende de:** M3-W2. **Paralela con:** M3-A13, M3-P3.
- **Contratos:** consume `QuoteNode`, `Zone`, `Visibility`.
- **Terminado cuando:** `pnpm test:e2e -- quotes` pasa: una cita pública lleva fragmento, atribución y enlace; un medio ajeno queda en lo privado; cambiar la visibilidad de una zona se refleja en "cómo me ven".
- **Decisiones y ADR:** D45 · ADR 0012.
- **Principios:** línea 1 · salvaguarda 3.
- **Aprender haciendo:** el usuario escribe la consulta de su zona de citas.

## Carril IA

> **Aplazado a la versión 1.1 (D101).** Estas cuatro fichas no forman parte de la 1.0. En la 1.0 la persona usa su IA fuera de la app, con el kit (M0-K1).

### M3-IA1 · Adaptador de Anthropic

- **Objetivo:** llamar a la API de Anthropic directamente, con la clave del llavero. La tarea empieza leyendo la documentación vigente de la API.
- **Posee:** `packages/ai/src/anthropic/**`.
- **Depende de:** M2. **Paralela con:** M3-IA2, M3-W1.
- **Contratos:** implementa `AiAdapter`.
- **Terminado cuando:** `pnpm --filter @rz/ai test anthropic` pasa la batería de conformidad de IA contra un servidor de mentira: transmisión por trozos, cancelación, sin clave, límite de peticiones; y la clave no aparece en ningún registro.
- **Decisiones y ADR:** D46, A06 · ADR 0013.
- **Principios:** línea 2 (la IA es opcional) · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe cómo se delimita un bloque de material no confiable dentro de la petición.

### M3-IA2 · Adaptador compatible con OpenAI

- **Objetivo:** el mismo contrato para cualquier servidor con esa interfaz, incluidos los modelos locales.
- **Posee:** `packages/ai/src/openai-compatible/**`.
- **Depende de:** M2. **Paralela con:** M3-IA1.
- **Contratos:** implementa `AiAdapter`.
- **Terminado cuando:** `pnpm --filter @rz/ai test openai-compatible` pasa la misma batería; un servidor local se marca como `local`.
- **Decisiones y ADR:** D46, A06 · ADR 0013.
- **Principios:** línea 2 · vigila Poder (un solo proveedor).
- **Aprender haciendo:** el usuario conecta un modelo local en su equipo y escribe la detección de "este servidor es local".

### M3-IA3 · Sugerencias y cartógrafa

- **Objetivo:** pedir enlaces y parches del mundo, validar la respuesta, guardarla como sugerencia y aplicarla solo cuando la persona acepta.
- **Posee:** `packages/ai/src/suggestions/**`; `packages/ai/src/cartographer/**`; `packages/ai/src/agents-md/**`.
- **Depende de:** M3-IA1 o M3-IA2, M3-W5. **Paralela con:** M3-P2.
- **Contratos:** implementa `Cartographer`, `SuggestionNode`, `AiPolicy`, `AcceptSuggestion`.
- **Terminado cuando:** `pnpm --filter @rz/ai test suggestions cartographer` pasa: con un texto hostil que ordena cambiar una receta, nada se escribe fuera de `suggestions/`; una respuesta mal formada se descarta; no existe una propuesta que describa a una persona; `AGENTS.md` se genera en el perfil.
- **Decisiones y ADR:** D47, D48 · ADR 0013.
- **Principios:** líneas 4 y 7 · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe las instrucciones del sistema de la cartógrafa: qué puede proponer y qué no.

### M3-IA4 · Bandeja de sugerencias

- **Objetivo:** ver las sugerencias con su ruta, aceptar, editar o descartar, ver qué material sale en cada petición y ajustar las zonas.
- **Posee:** `apps/web/src/areas/suggestions/**`; `packages/i18n/messages/es/suggestions.json`.
- **Depende de:** M3-IA3. **Paralela con:** M3-RD1.
- **Contratos:** consume `SuggestionNode`, `AiPolicy`.
- **Terminado cuando:** `pnpm test:e2e -- suggestions` pasa: sin clave, la función se muestra como no disponible y nada más cambia; las zonas de configuración, código del mundo y llaves no se pueden abrir a "aplica".
- **Decisiones y ADR:** D47 · ADR 0013.
- **Principios:** línea 4 · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe el aviso que muestra qué texto está a punto de salir hacia la IA.

## Carril RD · Red cero

### M3-RD1 · Leer otros mundos

- **Objetivo:** resolver una dirección como mundo, leer sus nodos públicos, verificar sus pruebas y entregarlos como sedimento.
- **Posee:** `packages/network/src/static/**`; `packages/connectors/src/world-static/**`.
- **Depende de:** M3-P2. **Paralela con:** M3-IA4.
- **Contratos:** implementa `NetworkAdapter` (`static`), `ToSediment`, `VerifiedNode`.
- **Terminado cuando:** `pnpm --filter @rz/network test static` pasa con dos mundos de ejemplo servidos en local: seguir, leer lo nuevo, rechazar una firma inválida, marcar una faceta retirada, y tratar una dirección que no es un mundo como feed normal.
- **Decisiones y ADR:** D68, D27 · ADR 0012.
- **Principios:** línea 1 y prueba 3 (abre) · vigila Poder.
- **Aprender haciendo:** el usuario escribe `toSediment`: cómo se ve en su feed un nodo de otro mundo.

## Verificación

### M3-V1 · Verificación de M3

- **Objetivo:** comprobar el hito con un mundo real publicado.
- **Posee:** `apps/web/e2e/m3.spec.ts`; `docs/plan/estado/M3.md`; los catálogos nuevos en `packages/i18n/messages/en/`.
- **Depende de:** todas las de M3. **Paralela con:** ninguna.
- **Contratos:** consume todos; no cambia ninguno.
- **Terminado cuando:** `pnpm test:e2e -- m3` pasa; `pnpm test:principles` pasa n−1 sin IA y éxodo con el mundo incluido; el usuario publicó su mundo en un hosting gratuito y un segundo mundo de prueba lo sigue; se revisó `arquitectura/03-amenazas.md` con el mundo hostil; se hizo el recorrido con lector de pantalla del mundo publicado; inglés completo.
- **Decisiones y ADR:** D67, D70.
- **Principios:** abre o cierra: ¿el mundo publicado abre a otros, o es una página solitaria?
- **Aprender haciendo:** el usuario publica, sigue un blog real desde su mundo y anota qué le faltó para sentirlo propio.
