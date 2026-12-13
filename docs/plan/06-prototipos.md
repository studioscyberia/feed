# Prototipos de exploración

Las propuestas con veredicto "explorar" de `../propuestas.md`, como tareas de prototipo. Un prototipo responde una pregunta; no entrega una función.

## Reglas de un prototipo

1. Vive en `prototipos/<id>/` y no entra en las puertas de calidad. Su código no se reutiliza: si pasa, se escribe de nuevo como tarea normal.
2. Tiene un límite de tiempo. Si lo agota sin respuesta, la respuesta es "todavía no".
3. Termina con una nota en `prototipos/<id>/RESULTADO.md`: qué se probó, qué pasó, y la recomendación frente al criterio.
4. **La decisión es del usuario.** El agente recomienda; el usuario decide y se registra en `decisiones.md`.
5. Ningún prototipo bloquea un hito.

## Durante la v1

| ID | Prototipo | Pregunta | Cuándo | Límite | Criterio para pasar | Si pasa |
|---|---|---|---|---|---|---|
| X05 | Importar archivos web (WACZ) | ¿Se pueden sacar publicaciones de una sesión archivada con ArchiveWeb.page sin escribir código frágil por sitio? | En paralelo con M1 | 3 sesiones | De un archivo de una plataforma cerrada se extraen autor, texto, medio y fecha de al menos el 80 % de las publicaciones vistas, con reglas que caben en una página | El plugin de plataformas cerradas (D66) se escribe como importador y no como captura pasiva |
| X14 | Sincronizar la carpeta con una herramienta entre pares | ¿Sirve una herramienta como Syncthing de espejo privado sin escribir código? | Tras M1 | 1 semana de uso | Dos equipos durante una semana sin pérdida; los conflictos que aparecen se resuelven con las reglas del ADR 0008 | Se documenta como camino recomendado para espejo sin proveedor |
| X06 | App de escritorio ligera | ¿Se puede empaquetar la misma app con acceso a disco y peticiones sin CORS, sin código de interfaz distinto? | Tras M1 | 4 sesiones | M0 corre empaquetado; el instalador se genera gratis en la integración continua; la diferencia de código cabe en un adaptador de almacén y uno de transporte | Se abre una decisión sobre D14 y un ADR; entra como fase tras la v1 |
| X09 | Conectores pequeños y aislados | ¿Se pueden escribir fuentes como archivos cortos que corren aislados? | Tras M1 | 3 sesiones | Dos conectores de fábrica reescritos como archivos aislados pasan sus mismas pruebas | Es el primer plugin real: cuenta para la regla de los dos plugins (D67) |
| X11 | Espejo privado de salud del rizoma | ¿Ayuda a la persona ver, solo para ella, la diversidad de sus enlaces y de dónde viene lo que lee? | Tras M2 | 2 sesiones y 2 semanas de uso | El usuario lo consulta sin empezar a optimizarlo; no contiene metas ni números grandes | Entra como vista. Si el usuario empieza a perseguir una cifra, se retira |
| X07 | Servidor MCP del perfil | ¿Puede un asistente externo trabajar con el perfil respetando "la IA propone"? | Tras M3 | 3 sesiones | Tres herramientas de lectura y una que solo crea sugerencias; ninguna escribe en el territorio | Entra como paquete opcional |
| X10 | Rutas de la cartógrafa | ¿Propone la IA itinerarios entre nodos lejanos que la persona encuentre fértiles? | Tras M3 | 2 sesiones | De diez rutas, el usuario retiene al menos tres; cada una muestra sus pasos | Se implementa `Cartographer.suggestRoute` |
| X13 | Webmention saliente | ¿Vale la pena avisar a las páginas citadas? | Tras M3 | 1 sesión | El aviso sale desde el recolector sin servidor propio y un sitio de prueba lo recibe | Entra como opción del publicador |

## Después de la v1

| ID | Prototipo | Pregunta | Criterio para pasar |
|---|---|---|---|
| X08 | Vecindad semántica con un modelo local | ¿Aporta cercanías que las palabras no muestran, y puede explicarlas? | La lente muestra los fragmentos que se parecen; la descarga y el tiempo son aceptables en el equipo del usuario |
| X12 | El mundo como sintetizador | ¿Se pueden componer mundos con piezas reutilizables que hablan con `window.mundo`? | Tres piezas que se combinan en dos mundos distintos sin tocar su código |
| X01 a X04 | Capa de red | Ver `07-fase-de-red.md` | — |

## Añadidos en la consolidación

De `../consolidacion.md`. Los dos primeros corren junto a M1, porque de ellos depende quién puede usar la herramienta (D85).

| ID | Prototipo | Pregunta | Cuándo | Límite | Criterio para pasar | Si pasa |
|---|---|---|---|---|---|---|
| X15 | Puerta de archivo único | ¿Funciona la app completa como una sola página HTML abierta con doble clic, junto al perfil? | Tras M0 | 3 sesiones | En Chrome, Firefox y Safari de escritorio abre un perfil, pliega una edición y guarda. Queda escrito qué falla en cada navegador | Entra como puerta (ADR 0021) y como tarea de construcción |
| X06 | App de escritorio (sube de prioridad) | La de arriba | Tras M0, junto a M1 | 4 sesiones | El de arriba, más: instalador de Windows firmado gratis | Entra como puerta; se abre una decisión sobre D14 |
| X16 | Editor visual del mundo | ¿Puede alguien que no programa componer su página moviendo cosas? | Tras M3 | 4 sesiones | Tres de cinco personas hacen su página en diez minutos; el resultado es HTML legible que también se puede editar a mano | Entra en la 1.1 |
| X17 | IA gratuita en el equipo | ¿Sirve la IA integrada del navegador, o un modelo abierto local, para sugerir enlaces y parches? | Antes de la 1.1 | 3 sesiones | De diez sugerencias el usuario acepta tres; nada sale del equipo; funciona en un equipo corriente | Es el tercer adaptador de IA de la 1.1 |
| X18 | App para el teléfono | ¿Hace falta una app nativa, o basta la web instalada? | Tras M1, con uso real en Android e iPhone | 2 semanas de uso | Lista de lo que la web instalada no puede hacer y cuánto duele | Decide si se planifica una app nativa. El plan propuesto parte X18 en X18a a X18e: `../movil.md`, sección 12 |
| X19 | Desbloqueo cómodo | ¿Puede el equipo propio recordar la llave detrás de la huella o el rostro, sin debilitar la frase? | Tras M1 | 2 sesiones | Funciona en los tres navegadores y la frase sigue siendo necesaria en un equipo nuevo | Entra como opción del "equipo propio" |
| X20 | Publicar en Neocities desde la app | ¿Acepta su API peticiones desde una página? | Con M1-R4 | 1 sesión | Sí, sin intermediario | Entra como destino de publicación; si no, queda en "arrastrar" |

## Ficha de un prototipo

Cada prototipo se toma con esta ficha, igual que una tarea:

- **Objetivo:** la pregunta de la tabla.
- **Posee:** `prototipos/<id>/**`.
- **Depende de:** lo que dice "Cuándo". **Paralela con:** cualquier tarea.
- **Contratos:** los consume; si descubre que un contrato estorba, lo anota en su resultado. No lo cambia.
- **Terminado cuando:** existe `prototipos/<id>/RESULTADO.md` con la evidencia frente al criterio.
- **Principios:** método, paso 3: experimentar por segmentos pequeños y reversibles.
- **Aprender haciendo:** el usuario ejecuta el prototipo él mismo y escribe en el resultado su propia valoración antes de leer la del agente.
