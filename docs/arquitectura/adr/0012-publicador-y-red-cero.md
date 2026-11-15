# ADR 0012: Publicador y red cero

- **Estado:** Aceptado (2026-11-11)
- **Decisiones:** D26, D68, D45, D78, D27. Hallazgos E12, E13 y E23.
- **Contrato:** `Publisher`, `PublishPlan`, `PublicManifest`, `PublicIndex` en `contratos/mundo.ts`; `NetworkAdapter`, `FindConvergences` en `contratos/red.ts`

## Contexto

Sin red, la v1 puede ser una página personal solitaria. Y un navegador no abre conexiones directas entre personas: toda red desde una app web pasa por algún relevo.

## Opciones

1. Publicar solo HTML y esperar a la fase de red.
2. Adoptar ya un protocolo de red.
3. Red cero: la carpeta pública lleva los datos, y los mundos se leen entre sí.

## Decisión

Opción 3.

- **La carpeta pública** contiene: la cáscara (`index.html`), el código del mundo como dato, `data/index.json` y un archivo por nodo público firmado, `mundo.json` (manifiesto), `identity.json`, `feed.atom`, `feed.json`, y los archivos de cabeceras que el hosting admita.
- **Seguir un mundo** es añadir una fuente de tipo `world`. El adaptador `static` lee el manifiesto, la identidad y los nodos nuevos; verifica las pruebas; y entrega sedimento.
- **Responder** es crear en el propio mundo un enlace firmado hacia un nodo ajeno.
- **Convergencias:** una función pura cuenta, entre los mundos seguidos y el territorio propio, las URI que varios citan, con un exponente en contra de las muy citadas. Nunca un número global.
- **Cita por referencia:** el publicador bloquea si un nodo público incluye un medio ajeno copiado, si le falta firma o si apunta a algo privado.
- **"Cómo me ven":** el mismo plan de publicación, sin escribir, mostrado en la caja aislada.
- **Publicar exige firmante.**
- **CORS:** el publicador genera las cabeceras donde el hosting las admite. Donde no, otro mundo lo lee con otro transporte.
- **El contrato de red ya nombra** avisar, mensajes y grupos como capacidades que la red cero no tiene.

## Efectos

- Cualquier lector de feeds puede seguir un mundo, y un mundo puede seguir cualquier blog.
- El formato público es el primer contrato de la red y se prueba con uso real antes de diseñarla.
- Límite: no hay avisos a quien no te sigue ni mensajes privados.
- La carpeta pública es idempotente: publicar dos veces lo mismo no cambia nada.

## Pruebas de principios.md

- **Abre o cierra:** abre; la v1 deja de ser un pinzón aislado.
- **Líneas:** 1 (se conecta con feeds y páginas que ya existen), 2 (ningún centro) y 6 (la apertura la traza la persona). **Peligro que vigila:** Poder (un mundo muy seguido como nodo obligado; no hay contadores públicos).
