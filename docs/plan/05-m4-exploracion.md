# M4 · Exploración y cierre de la v1

> **Consolidación (2026-11-12).** `09-consolidacion.md` añade tareas a este hito y cambia algunas de estas fichas. Donde digan otra cosa, manda aquel archivo.

**Qué entrega.** La deriva, el mapa con su lista equivalente, las trazas, la bola de nieve, las convergencias entre mundos, más fuentes y más importadores, el anfitrión de plugins con permisos visibles, y el cierre de la v1.

**Terminado cuando:** pasa M4-V1: la deriva y el mapa funcionan, la bola de nieve propone fuentes para aprobar, las convergencias aparecen con su ruta, y la lista de "lo que la v1 no hace" está revisada.

**Depende de:** M3 completo. Las fichas siguen el formato de `01-m0-esqueleto.md`.

## Carril F y M · Deriva, mapa y trazas

### M4-F12 · Lente de deriva

- **Objetivo:** un paseo al azar con reinicio desde donde está la persona, que castiga a los nodos muy enlazados y premia cambiar de tipo.
- **Posee:** `packages/feed/src/lenses/drift/**`.
- **Depende de:** M3. **Paralela con:** M4-M1, M4-R8, M4-R9, M4-RD2, M4-PL1.
- **Contratos:** implementa `Lens`.
- **Terminado cuando:** `pnpm --filter @rz/feed test lenses/drift` pasa: con la misma semilla da el mismo paseo; en un grafo de prueba con un nodo muy enlazado, ese nodo aparece menos que con azar uniforme; cada entrada trae los pasos del paseo como ruta.
- **Decisiones y ADR:** D31, D03 · ADR 0009.
- **Principios:** línea 4 (el mapa abre entradas) y prueba 3 · vigila Poder (los concentradores).
- **Aprender haciendo:** el usuario escribe la probabilidad de saltar a un vecino y prueba tres valores del exponente.

### M4-M1 · Vecindario y trazas

- **Objetivo:** calcular el vecindario de un nodo a pocos saltos y guardar un recorrido como traza.
- **Posee:** `packages/index/src/neighborhood/**`; `packages/feed/src/trace/**`.
- **Depende de:** M3. **Paralela con:** M4-F12, M4-R8.
- **Contratos:** consume `TerritoryView`; produce `MapNode` de tipo `trace`.
- **Terminado cuando:** `pnpm --filter @rz/index test neighborhood` y `pnpm --filter @rz/feed test trace` pasan: el vecindario a dos saltos del perfil de referencia tarda menos de 300 ms; una traza solo se guarda si la persona lo pide.
- **Decisiones y ADR:** D40, D03 · ADR 0010.
- **Principios:** línea 4 · vigila Claridad (registrar recorridos sin que la persona lo decida).
- **Aprender haciendo:** el usuario escribe el recorrido a k saltos sin repetir nodos.

### M4-M2 · Mapa y lista equivalente

- **Objetivo:** ver un vecindario como grafo y como lista, con las mismas acciones en ambas.
- **Posee:** `apps/web/src/areas/map/**`; `packages/i18n/messages/es/map.json`.
- **Depende de:** M4-M1. **Paralela con:** M4-A15, M4-RD2.
- **Contratos:** consume `MapNode`, `TerritoryView`.
- **Terminado cuando:** `pnpm test:e2e -- map` y su prueba de accesibilidad pasan: cada acción del grafo existe en la lista; todo se recorre con teclado; en pantalla pequeña la lista es la vista inicial; feed y mapa se intercambian sin perder el lugar.
- **Decisiones y ADR:** D40 · ADR 0015. La biblioteca de dibujo se elige aquí, con un acuerdo.
- **Principios:** línea 4 · vigila Hipnosis (animaciones).
- **Aprender haciendo:** el usuario escribe el componente de la lista equivalente para un nodo y sus enlaces agrupados por tipo.

## Carril R · Fuentes

### M4-R8 · Bola de nieve

- **Objetivo:** proponer fuentes siguiendo los enlaces de lo retenido, con su ruta, para que la persona las apruebe.
- **Posee:** `packages/collector/src/snowball/**`; `apps/web/src/areas/snowball/**`; `packages/i18n/messages/es/snowball.json`.
- **Depende de:** M3. **Paralela con:** M4-F12, M4-R9, M4-R11.
- **Contratos:** produce `SourceCandidate`; consume `SedimentItem.links`.
- **Terminado cuando:** `pnpm --filter @rz/collector test snowball` y `pnpm test:e2e -- snowball` pasan: ninguna fuente se añade sola; cada propuesta dice de qué nodo retenido salió; una fuente rechazada no vuelve.
- **Decisiones y ADR:** D30 · ADR 0007.
- **Principios:** línea 1 ("seguir las plantas") · vigila el cuerpo canceroso (fuentes que proliferan).
- **Aprender haciendo:** el usuario escribe el orden de las propuestas: cuáles van primero y por qué.

### M4-R9 · Conectores de APIs abiertas

- **Objetivo:** buscar por tema en las fuentes abiertas que la matriz de fuentes demostró viables. Como mínimo Wikipedia y una más.
- **Posee:** `packages/connectors/src/api/**`.
- **Depende de:** `docs/fuentes.md` al día. **Paralela con:** M4-R8, M4-R11.
- **Contratos:** implementa `Connector`.
- **Terminado cuando:** `pnpm --filter @rz/connectors test api` pasa con respuestas guardadas; cada conector declara sus servidores, y la matriz confirma su transporte.
- **Decisiones y ADR:** D30, A04 · ADR 0007.
- **Principios:** línea 1 · vigila Poder.
- **Aprender haciendo:** el usuario escribe el paso de un resultado de búsqueda de Wikipedia a un ítem de sedimento.

### M4-R10 · Fuentes del afuera, verificadas

- **Objetivo:** convertir el paquete inicial en uno verificado con la matriz: cada puerta funciona y dice por qué transporte.
- **Posee:** `packages/starter/sources/**`.
- **Depende de:** M4-R9, `docs/fuentes.md`. **Paralela con:** M4-R11.
- **Contratos:** consume `SourceNode`.
- **Terminado cuando:** `pnpm --filter @rz/starter test sources` pasa: ninguna fuente del paquete está marcada "sin verificar" y ninguna es una red social cerrada.
- **Decisiones y ADR:** D75, D71 · ADR 0004.
- **Principios:** prueba 3 (abre al cosmos) · vigila Poder (la lista de fábrica como canon: es un dato reemplazable).
- **Aprender haciendo:** el usuario arma su propio paquete de fuentes del afuera con cinco puertas.

### M4-R11 · Importadores de exportaciones

- **Objetivo:** leer las exportaciones de servicios de lectura y las exportaciones oficiales de plataformas que la persona tenga.
- **Posee:** `packages/connectors/src/importers/exports/**`.
- **Depende de:** M1-R7. **Paralela con:** M4-R8, M4-R9.
- **Contratos:** implementa `Importer`.
- **Terminado cuando:** `pnpm --filter @rz/connectors test importers/exports` pasa con archivos de ejemplo de al menos dos servicios; lo importado entra como sedimento con procedencia `import`.
- **Decisiones y ADR:** D73, D50, D66 · ADR 0007, 0016.
- **Principios:** línea 3 (hacer huir lo atrapado) · vigila el cuerpo canceroso.
- **Aprender haciendo:** el usuario pide una exportación suya y escribe la detección de su formato (`sniff`).

## Carril RD · Convergencias

### M4-RD2 · Convergencias

- **Objetivo:** señalar lo que citan varios de los mundos seguidos o uno de ellos y la persona, con su ruta y sin contadores.
- **Posee:** `packages/network/src/convergence/**`; `packages/feed/src/lenses/convergence/**`; `apps/web/src/areas/convergence/**`; `packages/i18n/messages/es/convergence.json`.
- **Depende de:** M3-RD1. **Paralela con:** M4-F12, M4-M2, M4-PL1.
- **Contratos:** implementa `FindConvergences`, `Convergence`, `Lens`.
- **Terminado cuando:** `pnpm --filter @rz/network test convergence` y `pnpm test:e2e -- convergence` pasan: una dirección citada por todos pesa menos que una citada por dos; la interfaz nunca muestra un número de citas.
- **Decisiones y ADR:** D68 · ADR 0012.
- **Principios:** "lo natal está afuera" · vigila Poder y la cifra.
- **Aprender haciendo:** el usuario escribe el peso de una convergencia con el exponente en contra de lo muy citado.

## Carril PL · Plugins

> **Aplazado a la versión 1.1 (D101).** Esta ficha no forma parte de la 1.0.

### M4-PL1 · Anfitrión de plugins y permisos visibles

- **Objetivo:** que cada módulo de fábrica declare su manifiesto, reciba un contexto recortado a sus permisos y aparezca en una pantalla donde la persona puede retirarlo.
- **Posee:** `packages/plugins/**`, incluido `packages/plugins/src/builtin/` con un manifiesto por cada módulo de fábrica (los manifiestos viven aquí y no dentro de cada módulo, para no tocar carpetas de otras tareas); `apps/web/src/areas/plugins/**`; `packages/i18n/messages/es/plugins.json`.
- **Depende de:** M3. **Paralela con:** M4-F12, M4-RD2, M4-R8.
- **Contratos:** implementa `PluginHost`, `PluginManifest`, `Permission`, `PluginContext`.
- **Terminado cuando:** `pnpm --filter @rz/plugins test` pasa: un conector que pide a un servidor no declarado recibe un error; un módulo sin permiso de escritura no escribe; retirar un módulo opcional no rompe la app (prueba n−1); no existe un permiso para firmar.
- **Decisiones y ADR:** D49, D67 · ADR 0017.
- **Principios:** línea 2 · vigila Poder (una tienda de plugins) y el cuerpo canceroso.
- **Aprender haciendo:** el usuario escribe el manifiesto del conector de feeds: qué pide y por qué.

## Carril A · Ajustes

### M4-A15 · Ajustes de ritmo, olvido e hipnosis

- **Objetivo:** un solo lugar para los valores que la persona decide: plazos de caducidad, imágenes, movimiento, modo continuo; cada cambio con su vista previa cuando afecta al feed.
- **Posee:** `apps/web/src/areas/settings/**`; `packages/i18n/messages/es/settings.json`.
- **Depende de:** M3. **Paralela con:** M4-M2.
- **Contratos:** consume `ProfileManifest.decay`, `Rhythm`.
- **Terminado cuando:** `pnpm test:e2e -- settings` pasa: no hay notificaciones salvo que la persona las active; activar el plazo de humus muestra antes cuántos nodos se retirarían.
- **Decisiones y ADR:** D38, D74, D10 · ADR 0015.
- **Principios:** línea 4 · vigila Hipnosis y Abolición.
- **Aprender haciendo:** el usuario elige sus valores iniciales viendo la vista previa y los registra en `decisiones.md` (D10).

## Verificación y cierre

### M4-V1 · Verificación de M4 y cierre de la v1

- **Objetivo:** comprobar el hito y cerrar la v1.
- **Posee:** `apps/web/e2e/m4.spec.ts`; `docs/plan/estado/M4.md`; `CHANGELOG.md`; los catálogos nuevos en inglés.
- **Depende de:** todas las de M4. **Paralela con:** ninguna.
- **Contratos:** consume todos; no cambia ninguno.
- **Terminado cuando:** `pnpm verify` pasa entero; `pnpm test:principles` pasa las tres pruebas con todas las piezas opcionales; el modelo de amenazas está revisado punto por punto; la lista "lo que la v1 no hace" de `00-indice.md` está revisada con el usuario; los prototipos de `06-prototipos.md` previstos para la v1 tienen su decisión registrada; y existe la etiqueta 1.0.0 con su `version.json`.
- **Decisiones y ADR:** D67, D70.
- **Principios:** las cuatro pruebas y los seis peligros sobre la v1 completa, escritos en `docs/plan/estado/M4.md`.
- **Aprender haciendo:** el usuario escribe la entrada de `CHANGELOG.md` de la 1.0.0 con sus palabras.
