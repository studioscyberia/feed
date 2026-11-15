# Fase de red

**Qué es.** Lo que la red cero no da: avisar a quien no te sigue, respuestas que llegan, mensajes entre perfiles, los tres niveles de vínculo, grupos y moderación (D27, D29, D52, D53).

**Detalle proporcional a lo decidido.** Esta fase depende de prototipos. Se planifica **hasta cada prototipo y su criterio de decisión**, y no más. El plan de construcción se escribe cuando el usuario decida con los resultados.

**No empieza antes de:** cerrar la v1 (M4-V1) y un mes de uso real de la red cero.

## Lo que ya está listo en la v1

Ver `../arquitectura/04-evolucion.md`. En resumen: los nodos ya van firmados con un sobre que admite otros algoritmos; el contrato de red ya nombra avisar, mensajes y grupos como capacidades; lo que llega de la red entra como sedimento verificado; el formato público ya se usó entre mundos reales.

## Paso 0 · Leer la red cero

### RED-0 · Qué enseñó la red cero

- **Objetivo:** antes de prototipar nada, escribir qué funcionó y qué faltó tras un mes de mundos que se siguen.
- **Posee:** `docs/plan/estado/red-0.md`.
- **Depende de:** M4-V1 y un mes de uso.
- **Terminado cuando:** el documento responde, con ejemplos del uso real: qué interacción echó de menos el usuario; qué del formato público hubo que tocar; cuántos mundos y de quién.
- **Principios:** método, paso 1 (mapear). Peligro que vigila: Miedo (construir una red porque "toca").
- **Aprender haciendo:** lo escribe el usuario; el agente solo ordena.

## Prototipos de red

Cada uno sigue las reglas y la ficha de `06-prototipos.md`. Orden según D27: sin centro obligatorio, relevos intercambiables.

| ID | Prototipo | Pregunta | Límite | Criterio para pasar |
|---|---|---|---|---|
| X01 | Nostr | ¿Puede la app web avisar y enviar mensajes sin servidor propio? | 4 sesiones | Una respuesta firmada llega a quien no te sigue por dos relevos distintos; un nodo propio se traduce a un evento y vuelve sin pérdida; la segunda firma se añade al sobre sin cambiar el nodo; el usuario valora el ruido y la cultura de la red |
| X02 | Willow e Iroh | ¿Se puede sincronizar lo privado entre dispositivos y vínculos sin proveedor? | 4 sesiones | Existe una implementación para navegador mantenida; un territorio se sincroniza entre dos equipos; un permiso se concede y se retira |
| X03 | AT Protocol | ¿Sirve como fuente y como espejo de lo público? | 2 sesiones | La app lee y publica; se documenta qué centro de hecho implica |
| X04 | Automerge | ¿Hace falta edición simultánea para mapas colectivos? | 3 sesiones | Dos personas editan un mapa a la vez y el resultado se guarda como archivos legibles |

Puede pasar más de uno: el contrato admite varios adaptadores a la vez.

## Diseños que dependen de los prototipos

No son tareas de código. Cada uno produce un documento con opciones, efectos y recomendación, que se lleva al usuario.

| ID | Tema | Pregunta | Depende de |
|---|---|---|---|
| RED-D1 | Cifrado para grupos | ¿Cómo se comparte algo con "mis vínculos", y qué pasa cuando alguien sale? | X01, X02 |
| RED-D2 | Bandeja de solicitudes y consentimiento | ¿Cómo acepta o rechaza una persona los enlaces que la tocan (D52)? | X01 |
| RED-D3 | Modelo de moderación | ¿Cómo se expresan filtros, listas compartidas, etiquetadores y asambleas con nodos y enlaces firmados (D53)? | RED-0 |
| RED-D4 | Borrado en la red | ¿Qué se promete y qué se advierte antes de enviar? | X01, X02 |
| RED-D5 | Huéspedes en un mundo | ¿Cómo dejan marcas los huéspedes y quién las publica (D29)? | RED-D1, RED-L1 |
| RED-D6 | Recuperación social de la llave | ¿Cómo ayudan los vínculos a recuperar una identidad (D23)? | RED-D1 |
| RED-D7 | Gobierno de la filosofía | ¿Cómo se vuelve público y versionado el cambio de `principios.md` (D09)? | RED-0 |

## Piso legal

### RED-L1 · Asesoría antes de abrir la red

- **Objetivo:** resolver A02 y D54 con asesoría: quién responde cuando un mundo aloja marcas de huéspedes; qué exige la Ley 1581 de 2012 y, si hay personas en la Unión Europea, el RGPD; qué contenido obliga a retirar y cómo.
- **Posee:** `docs/legal/piso-legal.md`.
- **Depende de:** RED-D5 en borrador.
- **Terminado cuando:** el documento existe, lo revisó una persona con formación jurídica, y D54 pasa a Decidido.
- **Principios:** salvaguarda 3. Peligro que vigila: Claridad (que el piso legal se vuelva policía) y Abolición (ignorarlo).
- **Nota:** es una condición para abrir la red a otras personas. No es negociable (salvaguarda 3).

## Criterio para pasar de prototipos a construcción

La fase de red se planifica en detalle, con fichas como las de la v1, cuando:

1. RED-0 está escrito.
2. Al menos un prototipo de red pasó su criterio y el usuario eligió.
3. RED-D1, RED-D2 y RED-D3 tienen decisión.
4. RED-L1 está terminado.

Ese plan lo escribe Fable con un encargo nuevo, como este.
