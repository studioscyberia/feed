# ADR 0013: IA: adaptadores sin SDK y sugerencias

- **Estado:** Aceptado (2026-11-11)
- **Aplazado a la versión 1.1 (D101).** En la 1.0 la IA entra por el kit y la revisión de entrada (ADR 0022). Este ADR sigue vigente para cuando llegue.
- **Decisiones:** D47, D48, D46, D36. Hallazgo E09; abierto A06.
- **Contrato:** `AiAdapter`, `AiRequest`, `UntrustedBlock`, `SuggestionNode`, `AiPolicy`, `Cartographer` en `contratos/ia.ts`

## Contexto

Una IA que lee contenido de la web y además escribe en los datos puede recibir órdenes escondidas en lo que lee. Y cada persona conecta su propia IA: su cuenta o un modelo local.

## Opciones

1. La IA aplica sola en lo privado.
2. La IA propone y la persona acepta.
3. La IA fuera de la app.

## Decisión

Opción 2, y la 3 queda abierta por diseño.

- **Dos adaptadores**, con llamadas directas y sin SDK: la API de Anthropic y la interfaz compatible con OpenAI, que cubre servidores locales como Ollama. La tarea que los implementa consulta la documentación vigente de cada API.
- **Sin clave no hay IA** y nada más cambia. La clave vive cifrada en el llavero.
- **Material no confiable.** Todo texto que no escribió la persona se entrega en bloques delimitados y marcados como datos. Las instrucciones las escribe la app.
- **Respuesta con forma fija.** Se pide una estructura y se valida. Lo que no encaje se descarta.
- **Sugerencias.** La IA crea nodos `Suggestion` en `suggestions/`: un enlace, un nodo, un parche del mundo, una fuente o un cambio de receta, con su ruta visible y los nodos en que se basa.
- **Zonas.** Todo empieza en "propone". La persona puede abrir el territorio a "aplica". La configuración del feed, el código del mundo y las llaves nunca.
- **Cartógrafa.** Las propuestas son sobre nodos y enlaces. No existe un tipo de propuesta que describa a una persona.
- **La puerta de los archivos.** El perfil incluye `AGENTS.md`, que explica el formato y estas mismas reglas a cualquier agente externo.
- **Las tareas programadas no usan IA.**

## Efectos

- Lo peor que logra una inyección es una sugerencia mala.
- La IA dentro de la app puede ser pequeña: la IA potente entra por los archivos.
- Un agente externo puede ignorar `AGENTS.md`: es una instrucción, no una barrera. La barrera real es que no tiene la llave.
- La persona ve qué material sale en cada petición.

## Pruebas de principios.md

- **Dos preguntas:** qué prejuzga: que hay relaciones que proponer, nunca rasgos que asignar.
- **Líneas:** 4 (ni algoritmos ni IA interpretan; toda sugerencia con su ruta) y 7 (la IA intercala, no reemplaza). **Peligro que vigila:** Intérprete universal.
