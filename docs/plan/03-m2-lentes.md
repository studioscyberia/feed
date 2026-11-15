# M2 · Intereses y lentes

> **Consolidación (2026-11-12).** `09-consolidacion.md` añade tareas a este hito y cambia algunas de estas fichas. Donde digan otra cosa, manda aquel archivo.

**Qué entrega.** Lo que distingue este feed: "más / menos" sobre un aspecto, recetas visibles sin receta por defecto, el porqué de cada entrada, vista previa de consecuencias, ediciones como objetos, reencuentro con lo guardado y modo taller.

**Terminado cuando:** pasa M2-V1: cada entrada muestra su lente y su porqué; un "más / menos" cambia la edición siguiente, y la vista previa lo mostró antes de aplicarlo.

**Depende de:** M1 completo. Las fichas siguen el formato de `01-m0-esqueleto.md`.

## Carril F · Feed (puro)

Las seis primeras tareas poseen carpetas distintas de `packages/feed/src/` y pueden correr a la vez.

### M2-F3 · Actos y aprendizaje

- **Objetivo:** registrar los actos explícitos y calcular desde ellos, sin guardar nada más, el peso de cada aspecto con decaimiento.
- **Posee:** `packages/feed/src/acts/**`; `packages/feed/src/learn/**`.
- **Depende de:** M1. **Paralela con:** M2-F4, M2-F7, M2-F8, M2-A12.
- **Contratos:** implementa `Act`, `Learn`, `LearningState` (`feed.ts`).
- **Terminado cuando:** `pnpm --filter @rz/feed test acts learn` pasa: el estado se recalcula igual desde los mismos actos; un peso baja a la mitad tras su vida media; cada peso dice cuántos actos lo producen.
- **Decisiones y ADR:** D32, D33, D56, D82 · ADR 0009.
- **Principios:** línea 4 (ni algoritmos ni IA interpretan a las personas) · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe la fórmula de decaimiento y elige la vida media inicial viendo sus consecuencias en una tabla.

### M2-F4 · Palabras clave y aspectos

- **Objetivo:** extraer palabras clave con YAKE y armar los aspectos de un texto con sus etiquetas, su fuente y su autor.
- **Posee:** `packages/feed/src/text/**`; `golden/v1/feed/yake/**`.
- **Depende de:** M1. **Paralela con:** M2-F3, M2-F7, M2-F8.
- **Contratos:** implementa `TextTools`, `Aspect`.
- **Terminado cuando:** `pnpm --filter @rz/feed test text` pasa: diez textos en español y diez en inglés dan las palabras clave doradas, generadas una vez con la implementación de referencia y guardadas.
- **Decisiones y ADR:** D72, D36 · ADR 0020.
- **Principios:** línea 4 (se describen textos, no personas) · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe la normalización de la clave de un aspecto: mayúsculas, tildes y plurales.

### M2-F5 · Lente de intereses

- **Objetivo:** proponer entradas según los pesos de los aspectos, con la ruta "por tu interés en…".
- **Posee:** `packages/feed/src/lenses/interests/**`.
- **Depende de:** M2-F3, M2-F4. **Paralela con:** M2-F6, M2-F9.
- **Contratos:** implementa `Lens`.
- **Terminado cuando:** `pnpm --filter @rz/feed test lenses/interests` pasa con su dorado; un aspecto silenciado no aporta; un peso negativo aleja.
- **Decisiones y ADR:** D31, D33 · ADR 0009.
- **Principios:** línea 4 · vigila la burbuja (prueba 3): la lente tiene un tope de entradas por aspecto.
- **Aprender haciendo:** el usuario escribe el tope por aspecto y dice por qué evita el eco.

### M2-F6 · Lente de indagación

- **Objetivo:** una indagación explícita que la persona escribe, y una inferida que aparece como sugerencia y no se guarda.
- **Posee:** `packages/feed/src/lenses/inquiry/**`.
- **Depende de:** M2-F3, M2-F4. **Paralela con:** M2-F5, M2-F9.
- **Contratos:** implementa `Lens`, `InferredInquiry`.
- **Terminado cuando:** `pnpm --filter @rz/feed test lenses/inquiry` pasa: la explícita ordena por relevancia y cita los términos que coincidieron; la inferida trae su ruta; y una prueba confirma que calcularla no escribe nada.
- **Decisiones y ADR:** D35, D82 · ADR 0009, 0020.
- **Principios:** línea 4 · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe cómo se arma la consulta inferida a partir de los aspectos con más peso.

### M2-F7 · Reencuentro y humus

- **Objetivo:** que lo guardado vuelva sin rachas, y que lo no tocado pase al humus y se pueda sacar.
- **Posee:** `packages/feed/src/lenses/reencounter/**`; `packages/core/src/humus/**`.
- **Depende de:** M1. **Paralela con:** M2-F3, M2-F4, M2-F8.
- **Contratos:** implementa `Lens`, `HumusEntry`; consume `Decay`.
- **Terminado cuando:** `pnpm --filter @rz/feed test lenses/reencounter` y `pnpm --filter @rz/core test humus` pasan: retirar un nodo y exhumarlo lo devuelve byte a byte; con el plazo en `null` nada se retira; ningún enlace queda apuntando a un nodo retirado sin marcarlo.
- **Decisiones y ADR:** D74, D56 · ADR 0002.
- **Principios:** líneas 4 y 5 (sin carencia) · vigila Abolición y el cuarto desvío (agujero negro).
- **Aprender haciendo:** el usuario escribe qué nodos elige el reencuentro: cuánto tiempo sin tocar y con qué azar.

### M2-F8 · Recetas y composición por bloques

- **Objetivo:** validar recetas, tolerar lentes desconocidas, bifurcar, y componer ediciones de bloques heterogéneos con intervalos.
- **Posee:** `packages/feed/src/recipes/**`; `packages/feed/src/compose/**`; `packages/feed/src/fold/**` (lo retoma de M0-F1).
- **Depende de:** M1. **Paralela con:** M2-F3, M2-F4, M2-F7.
- **Contratos:** implementa `RecipeNode`, `BlockSpec`, `Block`, `Fold` completo.
- **Terminado cuando:** `pnpm --filter @rz/feed test recipes compose` pasa: una receta con una lente desconocida la omite y lo informa sin reescribirse; ninguna entrada se repite entre bloques; no existe un puntaje que mezcle lentes.
- **Decisiones y ADR:** D31, D37b, D39 · ADR 0009.
- **Principios:** línea 2 (ningún algoritmo maestro) · vigila Poder (una receta dominante).
- **Aprender haciendo:** el usuario escribe su propia receta en un archivo y la función que reparte un intervalo entre dos bloques.

### M2-F9 · Vista previa de consecuencias

- **Objetivo:** la diferencia entre dos plegados.
- **Posee:** `packages/feed/src/preview/**`.
- **Depende de:** M2-F8. **Paralela con:** M2-F5, M2-F6, M2-F10.
- **Contratos:** implementa `Preview`, `EditionDiff`.
- **Terminado cuando:** `pnpm --filter @rz/feed test preview` pasa: comparar una configuración consigo misma da una diferencia vacía; pausar una fuente saca exactamente sus entradas; cumple el presupuesto de 500 ms.
- **Decisiones y ADR:** D39, D69, D10 · ADR 0009.
- **Principios:** línea 4 (ver antes de actuar) · sin peligro relevante.
- **Aprender haciendo:** el usuario escribe el cálculo de "qué entra y qué sale" entre dos listas de entradas.

### M2-F10 · La edición como objeto

- **Objetivo:** retener una edición como nodo, con título y nota, lista para citarse o publicarse.
- **Posee:** `packages/feed/src/edition/**`.
- **Depende de:** M2-F8. **Paralela con:** M2-F9.
- **Contratos:** implementa `EditionNode` como nodo durable.
- **Terminado cuando:** `pnpm --filter @rz/feed test edition` pasa: retener una edición retiene sus entradas del sedimento; no existe ningún contador de ediciones.
- **Decisiones y ADR:** D79 · ADR 0009.
- **Principios:** línea 5 (meseta) · vigila la cifra.
- **Aprender haciendo:** el usuario escribe qué pasa con las entradas de sedimento de una edición retenida.

### M2-F11 · Modo taller

- **Objetivo:** abrir una sesión de hacer, callar el feed y, al cerrar, registrar qué sirvió.
- **Posee:** `packages/feed/src/workshop/**`.
- **Depende de:** M2-F3. **Paralela con:** M2-F9, M2-F10.
- **Contratos:** implementa `Workshop`; consume `MakeNode`.
- **Terminado cuando:** `pnpm --filter @rz/feed test workshop` pasa: cerrar devuelve actos `helped`; ningún valor devuelto ni guardado expresa una duración.
- **Decisiones y ADR:** D80, D57, D34 · ADR 0009.
- **Principios:** línea 5 (el sistema fabrica tiempo) · vigila la cifra.
- **Aprender haciendo:** el usuario escribe el cierre de una sesión: de la lista de lo que sirvió a los actos.

## Carril A · App

Cada tarea posee su propia carpeta de `apps/web/src/areas/` y su catálogo.

### M2-A9 · "Más / menos" y qué influye

- **Objetivo:** marcar un aspecto concreto de una entrada, y ver y corregir qué aspectos pesan.
- **Posee:** `apps/web/src/areas/learning/**`; `packages/i18n/messages/es/learning.json`.
- **Depende de:** M2-F3, M2-F4. **Paralela con:** M2-A10, M2-A11, M2-A12.
- **Contratos:** consume `Act`, `LearningState`, `Aspect`.
- **Terminado cuando:** `pnpm test:e2e -- learning` y su prueba de accesibilidad pasan: marcar "menos" sobre un aspecto lo muestra en la lista de lo que influye, con los actos que lo produjeron, y se puede deshacer.
- **Decisiones y ADR:** D32, D33 · ADR 0009.
- **Principios:** línea 4 · vigila Intérprete universal.
- **Aprender haciendo:** el usuario escribe el componente que ofrece los aspectos de una entrada.

### M2-A10 · Recetas y vista previa

- **Objetivo:** elegir receta al empezar entre ejemplos en orden aleatorio, editarla, bifurcarla, y ver la vista previa antes de cualquier ajuste.
- **Posee:** `apps/web/src/areas/recipes/**`; `packages/i18n/messages/es/recipes.json`.
- **Depende de:** M2-F8, M2-F9. **Paralela con:** M2-A9, M2-A11, M2-A12.
- **Contratos:** consume `RecipeNode`, `Preview`.
- **Terminado cuando:** `pnpm test:e2e -- recipes` pasa: el orden de los ejemplos cambia entre cargas; ningún ajuste se aplica sin pasar por la vista previa; pausar una fuente o silenciar un aspecto también la muestra.
- **Decisiones y ADR:** D31, D39, D10, D71 · ADR 0009.
- **Principios:** línea 4 · vigila Poder (el primer ejemplo como defecto escondido).
- **Aprender haciendo:** el usuario escribe el componente que pinta la diferencia: qué entra, qué sale.

### M2-A11 · Hacer y taller

- **Objetivo:** declarar lo que se hace, abrir y cerrar el taller, y responder "¿qué te sirvió?".
- **Posee:** `apps/web/src/areas/make/**`; `packages/i18n/messages/es/make.json`.
- **Depende de:** M2-F11. **Paralela con:** M2-A9, M2-A10, M2-A12.
- **Contratos:** consume `MakeNode`, `Workshop`.
- **Terminado cuando:** `pnpm test:e2e -- make` pasa: con el taller abierto el feed no muestra entradas ni avisos; la pantalla no muestra ningún tiempo ni conteo.
- **Decisiones y ADR:** D57, D80 · ADR 0015.
- **Principios:** línea 5 · vigila la cifra y el ideal.
- **Aprender haciendo:** el usuario escribe los textos de los dos modos, preguntar y construir, y qué cambia entre ellos.

### M2-A12 · "Cómo está hecho"

- **Objetivo:** que cada lente y cada pantalla enlacen a su código y a su decisión.
- **Posee:** `apps/web/src/areas/how/**`; `packages/feed/src/meta/**`; `packages/i18n/messages/es/how.json`.
- **Depende de:** M1. **Paralela con:** todo M2.
- **Contratos:** ninguno nuevo.
- **Terminado cuando:** `pnpm --filter @rz/feed test meta` confirma que cada lente registrada tiene su ruta de código, su decisión y su ADR, y que esas rutas existen.
- **Decisiones y ADR:** D76 · ADR 0015.
- **Principios:** primera de las dos preguntas ("¿cómo está hecho?") · sin peligro relevante.
- **Aprender haciendo:** el usuario escribe la ficha "cómo está hecho" de la lente de novedades, que él mismo ordenó en M0.

### M2-A13 · Enlazar y nombrar

- **Objetivo:** crear un enlace con tipo y etiqueta libre entre dos nodos, hacia una dirección de la web o hacia una entidad nueva (un concepto, un lugar, una obra); cortar un enlace sin borrarlo; y responder a una entrada con un enlace con sentido ("me ayudó a comprender").
- **Posee:** `packages/core/src/links/**`; `apps/web/src/areas/links/**`; `packages/i18n/messages/es/links.json`.
- **Depende de:** M1. **Paralela con:** todo M2.
- **Contratos:** implementa la creación y el corte de `LinkNode` y `EntityNode`; consume `Vocabulary`, `Ref`, `Selector`.
- **Terminado cuando:** `pnpm --filter @rz/core test links` y `pnpm test:e2e -- links` pasan: enlazar un ítem de sedimento lo retiene primero; un enlace cortado deja de contar en las consultas y su archivo sigue existiendo; los tipos salen del vocabulario del perfil, no del código; no hay ningún contador de enlaces a la vista.
- **Decisiones y ADR:** D21, D51, D71 · ADR 0002, 0004.
- **Principios:** línea 1 (cualquier cosa se conecta con cualquier otra) · vigila Intérprete universal (doce tipos que lo traducen todo: la etiqueta libre siempre está) y la cifra.
- **Aprender haciendo:** el usuario escribe `cut(link)`: qué cambia en el nodo cuando un enlace se corta.

## Verificación

### M2-V1 · Verificación de M2

- **Objetivo:** comprobar el hito con uso real y traducirlo.
- **Posee:** `apps/web/e2e/m2.spec.ts`; `docs/plan/estado/M2.md`; los catálogos nuevos en `packages/i18n/messages/en/`.
- **Depende de:** todas las de M2. **Paralela con:** ninguna.
- **Contratos:** consume todos; no cambia ninguno.
- **Terminado cuando:** `pnpm test:e2e -- m2` pasa; `pnpm test:principles` pasa n−1 quitando cada lente; `pnpm check:perf` cumple los presupuestos de plegar y de vista previa; el inglés está completo; se hizo el recorrido con lector de pantalla; y el usuario usó sus propias recetas durante una semana y anotó qué lente sobra.
- **Decisiones y ADR:** D67, D70.
- **Principios:** tres cuerpos sobre el hito: ¿alguna lente prolifera?, ¿alguna quedó vacía?
- **Aprender haciendo:** el usuario decide, con sus notas de la semana, los valores iniciales de dos parámetros y los registra en `decisiones.md` (D10).
