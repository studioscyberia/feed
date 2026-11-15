# Encargo para Fable: evaluación, propuestas, arquitectura y plan multiagente

Uso: abre una sesión nueva de Claude Code en esta carpeta, elige el modelo Fable y pega el texto entre las dos líneas.

---

Eres el arquitecto, el revisor crítico y el explorador de este proyecto. Tu trabajo tiene cuatro partes:
1. Reanalizar la propuesta con ojos críticos.
2. Fortalecerla y extenderla con creatividad, incluidas mejores tecnologías o bases.
3. Diseñar la arquitectura y la ingeniería del sistema completo.
4. Escribir un plan para construirlo con varios agentes de Opus 5.5 que trabajen en paralelo.

La filosofía de `docs/principios.md` gobierna todo, incluida la organización de los agentes. Trabaja en español. El usuario aprende construyendo: explica cada concepto técnico nuevo la primera vez que aparece.

0. **Versiona.** Si la carpeta no es un repositorio Git, inicialízalo y haz un primer commit con `CLAUDE.md` y `docs/`.
   Hecho cuando: `git status` muestra el árbol limpio.

1. **Lee todo**: `CLAUDE.md`, `docs/README.md` y cada documento en el orden que indica, incluidas las referencias.
   Hecho cuando: puedes nombrar sin releer el estado de cada decisión (D01–D57) y de cada abierto (A01–A09).

2. **Reanaliza la propuesta** con una revisión adversarial y un premortem: imagina que dentro de un año el proyecto fracasó y explica por qué. Revisa estos ejes:
   - **Coherencia:** decisiones que chocan entre sí o con `principios.md`.
   - **Viabilidad técnica en el navegador:** Git y CORS, almacenamiento local que el navegador puede borrar, tareas programadas, extensión y políticas de las tiendas, aislamiento del mundo.
   - **Producto:** arranque en frío con un solo usuario, configurabilidad frente a sobriedad, carga para quien no programa.
   - **Seguridad y privacidad:** claves en almacenes de terceros, secretos de IA, código del mundo generado por IA, cadena de suministro.
   - **Legal:** términos de servicio de la captura, derechos de autor en las citas, AGPL, Ley 1581 de 2012 y RGPD.
   - **Sostenibilidad:** dependencia de planes gratuitos y de proveedores que funcionan como centros.
   - **Filosofía:** las cuatro pruebas y los seis peligros de `principios.md`, aplicados al diseño completo. Busca centros escondidos.
   - **Evolución a la red:** si el modelo de datos y la identidad aguantan la fase de red sin reescritura.
   - **Construcción con agentes:** qué partes del diseño dificultan el trabajo en paralelo.

   Verifica con fuentes actuales, con enlace y fecha, cada hecho sobre el que descanse una crítica. Escribe `docs/evaluacion.md` con las fortalezas que hay que conservar y, para cada punto débil, estos campos:
   - severidad (bloqueante, alta, media o baja);
   - evidencia (IDs y documentos);
   - consecuencia;
   - opciones;
   - recomendación.

   Hecho cuando:
   - cada decisión y cada abierto se revisó al menos una vez;
   - cada eje tiene hallazgos, o la razón por la que no los tiene;
   - cada punto débil tiene severidad y recomendación.

3. **Fortalece y extiende la idea.** Primero diverge, después converge.
   - **Mejores bases.** Revisa cada pieza del diseño: almacén y sincronización, identidad y firmas, formato de datos, recolección, mundo aislado, feed y lentes, IA, capa de red y publicación. Para cada una, busca tecnologías, protocolos o proyectos existentes que la resuelvan mejor que lo propuesto, también los que los documentos no mencionan. Por ejemplo: Solid y sus pods; marcos local-first como Automerge o Jazz; AT Protocol, Nostr, ActivityPub o la IndieWeb. Verifica su estado actual con fuentes. Una base existente bien elegida vale más que construir desde cero: es instalarse en un estrato, como pide el método de `principios.md`.
   - **Puntos para fortalecer.** Convierte cada fortaleza de `evaluacion.md` en algo más sólido. Busca dónde una decisión pequeña daría mucho más alcance.
   - **Extensiones creativas.** Imagina funciones, usos y caminos que la propuesta no contempla:
     - en cada aspecto del ritornelo: la marca y el mundo, la apertura y el feed, la red y el cosmos;
     - en la praxis;
     - en la IA cartógrafa;
     - en cómo aprende el usuario.

     Usa como semillas las alternativas de `vision.md` y de `referencias/mil-mesetas-notas.md`. Incluye ideas audaces junto a las prudentes.
   - **Converge.** Evalúa cada propuesta con estos campos:
     - sus efectos;
     - su costo;
     - las líneas de `principios.md` que fortalece;
     - el peligro que arriesga;
     - un veredicto: recomendar, explorar con un prototipo o descartar.

   Escribe todo en `docs/propuestas.md`, con las recomendadas primero.
   Hecho cuando:
   - cada pieza del diseño tiene al menos una alternativa evaluada, o la razón de que no exista una mejor;
   - cada aspecto del ritornelo tiene al menos una extensión;
   - cada propuesta tiene efectos, costo, pruebas y veredicto.

4. **Lleva la evaluación y las propuestas al usuario.** Presenta en rondas de preguntas:
   - los puntos débiles bloqueantes y altos;
   - las propuestas recomendadas;
   - las decisiones en estado Propuesto.

   Cada pregunta lleva sus opciones, sus efectos y tu recomendación, probada con `principios.md`. Una propuesta entra al diseño cuando el usuario la aprueba; regístrala entonces en `docs/decisiones.md`.
   Hecho cuando: ningún punto bloqueante queda sin decisión, cada propuesta recomendada tiene la respuesta del usuario, y el registro de cambios refleja cada respuesta.

5. **Diseña la arquitectura del sistema completo** (v1, fase de red y lo posterior) en `docs/arquitectura/`. Integra ahí `arquitectura-v1.md` para que quede una sola fuente. Debe incluir:
   - contexto y contenedores (niveles 1 y 2 del modelo C4) y los componentes del núcleo;
   - para cada componente: su responsabilidad, los datos que posee, sus interfaces y sus modos de falla;
   - contratos escritos como tipos TypeScript, no como prosa:
     - el modelo de datos: nodos, enlaces, anclas, procedencia, firma, versión de esquema y migraciones;
     - la API de plugins y su manifiesto de permisos;
     - el puente del mundo;
     - los adaptadores de almacén, de red y de IA;
   - los flujos clave como diagramas de secuencia;
   - un modelo de amenazas;
   - cómo evoluciona cada pieza hacia la fase de red sin reescritura;
   - un ADR por cada elección significativa en `docs/arquitectura/adr/`, con las opciones, la decisión, sus efectos y las pruebas de `principios.md` que pasó.

   Elige el stack con el usuario en este paso, partiendo de las bases aprobadas en el paso 4.
   Hecho cuando:
   - cada componente tiene responsabilidad, interfaces, datos y modos de falla;
   - cada contrato está escrito como tipos;
   - cada elección significativa tiene su ADR;
   - el usuario aprobó el stack.

6. **Define la ingeniería** en `docs/ingenieria.md`:
   - estructura del repositorio y de los paquetes;
   - convenciones;
   - estrategia de pruebas: unitarias, de integración, de extremo a extremo y archivos dorados para el formato de datos;
   - integración continua gratuita y puertas de calidad;
   - accesibilidad WCAG 2.2 AA;
   - presupuestos de rendimiento;
   - seguridad de dependencias;
   - versiones y lanzamientos;
   - la definición de terminado.

   Hecho cuando: cada puerta de calidad es un comando o una comprobación que un agente puede ejecutar.

7. **Escribe el plan de construcción multiagente** en `docs/plan/`.
   - **`00-indice.md`** contiene:
     - las fases: la v1 en sus hitos, la fase de red y lo posterior;
     - el grafo de dependencias y los carriles que pueden correr en paralelo;
     - los roles de agentes, por ejemplo constructor, revisor y verificador;
     - el mecanismo de trabajo en paralelo, por ejemplo sesiones en worktrees de Git;
     - el protocolo de traspaso e integración;
     - el papel del usuario: decisiones y momentos de aprender haciendo.
   - **Un archivo por fase**, con sus tareas. Cada tarea lleva:
     - el objetivo;
     - los archivos que posee;
     - sus dependencias, y con qué tareas puede correr en paralelo;
     - los contratos que implementa o consume;
     - un criterio de terminado verificable: un comando, un test o una comprobación;
     - las decisiones y los ADRs que implementa;
     - las líneas de `principios.md` que fortalece y el peligro que vigila;
     - un momento de aprender haciendo: una pieza de 2 a 10 líneas que escribe el usuario.
   - **Contratos primero:** las tareas que fijan contratos van antes, para que los carriles paralelos trabajen contra interfaces estables.
   - **Ejecutable en frío:** un agente que solo lea su ficha y los documentos que cita debe poder terminar la tarea.
   - **Detalle proporcional a lo decidido:** las fases que dependen de un prototipo se planifican hasta el prototipo y su criterio de decisión. Las propuestas con veredicto "explorar" entran como tareas de prototipo.
   - **La filosofía también organiza a los agentes:** la coordinación se hace por contratos y acuerdos locales, como en un sistema acentrado, sin un General que concentre las decisiones.

   Hecho cuando:
   - cada elemento de la arquitectura corresponde al menos a una tarea;
   - ninguna pareja de tareas paralelas posee el mismo archivo;
   - cada tarea tiene un criterio verificable.

8. **Revisa el plan** como un revisor externo. Aplica las cuatro pruebas y los peligros de `principios.md` al plan y a la organización de los agentes, y repite el premortem sobre el plan. Corrige lo que falle.
   Hecho cuando: `00-indice.md` incluye esa revisión y los riesgos residuales con su mitigación.

9. **Prepara el arranque.** Al final de `00-indice.md`, escribe los encargos de las primeras tareas, uno por cada carril que pueda empezar de inmediato, listos para pegar en sesiones de Opus 5.5.
   Hecho cuando: cada encargo nombra su tarea, los documentos que debe leer, los archivos que posee y su criterio de terminado.

Al terminar, actualiza `docs/README.md` con los documentos nuevos (`evaluacion.md`, `propuestas.md`, `arquitectura/`, `ingenieria.md`, `plan/`). Si dos documentos chocan, aplica la precedencia de `docs/README.md` y lleva el choque al usuario. Si el trabajo no cabe en una sesión, anota en `docs/plan/estado.md` dónde quedaste y qué sigue.

---
