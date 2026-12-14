# Documentación del proyecto

Fuente de verdad del diseño. Sirve a la vez al usuario, a Fable (que planifica) y a Opus (que construye).

## Orden de lectura

1. `vision.md`: qué es el proyecto y cómo se vive. El ritornelo: mundo, feed, red y cosmos.
2. `principios.md`: la filosofía que gobierna todo cambio, con sus pruebas, método, salvaguardas y peligros.
3. `decisiones.md`: cada decisión con su estado. Es la única fuente del estado.
4. `evaluacion.md`: la revisión adversarial del diseño original. Dice por qué existen las decisiones D58 a D83. Se consulta; no se actualiza.
5. `propuestas.md`: las alternativas que se evaluaron, con su veredicto. Las aprobadas ya están en `decisiones.md`; las de "explorar" son prototipos del plan.
6. `consolidacion.md`: la segunda revisión, al pasar el proyecto a ser para todo el mundo. Trae la **composición** (los diez elementos de un ritornelo), la comparación de herramientas, el método de seguridad y las decisiones D84 a D101.
   - `territorio.md`: el giro del 16 de noviembre de 2026. El territorio se hace fuera de la app y se conecta; trae las decisiones D102 a D105 y las propuestas aún sin decidir. **Manda sobre lo que `vision.md` y `consolidacion.md` dicen del constructor del mundo.**
7. `arquitectura/`: la arquitectura del sistema completo. Empieza por su `README.md`.
   - `01-contexto-y-componentes.md`, `02-flujos.md`, `03-amenazas.md`, `04-evolucion.md`.
   - `contratos/`: los contratos como tipos TypeScript. Cuando la tarea M0-C2 termine, vivirán en `packages/contracts/`.
   - `adr/`: un registro por cada elección significativa.
8. `ingenieria.md`: estructura del repositorio, convenciones, pruebas, puertas de calidad y definición de terminado.
9. `plan/`: el plan de construcción con varios agentes. Empieza por `00-indice.md`.
   - Un archivo por fase, con sus fichas de tarea.
   - `09-consolidacion.md`: las tareas añadidas y los cambios. Manda sobre los archivos de fase.
   - `10-territorio.md`: el plan del giro del territorio, con sus fichas y sus encargos de arranque. Manda sobre los archivos de fase y sobre `09-consolidacion.md`.
   - `11-movil.md`: el plan de la app móvil (X18a a X18e), con su encargo de arranque. Ver `../movil.md`.
   - `estado.md` y `estado/`: dónde va el trabajo.
   - `acuerdos/`: cambios acordados entre tareas.
10. `referencias/`: material de origen. Se consulta; no se obedece.
   - `especificacion-rizomatica.md`: especificación conceptual que el usuario escribió antes de estas decisiones.
   - `mil-mesetas-notas.md`: conceptos del libro aplicados al proyecto, con páginas de la edición Pre-Textos.
11. `prompt-plan-fable.md`: el encargo con que Fable escribió la evaluación, las propuestas, la arquitectura y el plan.

Durante la construcción aparecerán además `aprendizaje/` (una nota por cada pieza que escribe el usuario), `dependencias.md`, `fuentes.md` (la matriz de fuentes) y `guias/`.

## Qué leer según lo que vayas a hacer

| Vas a… | Lee |
|---|---|
| Ubicarte en el proceso en dos minutos | `mapa-del-proceso.md` |
| Entender el proyecto | 1, 2, la sección 4 de `consolidacion.md` y el `README.md` de `arquitectura/` |
| Tomar una tarea | `plan/00-indice.md`, tu ficha, `plan/09-consolidacion.md` (por si la cambia), lo que la ficha cita, e `ingenieria.md` |
| Cambiar un contrato o una dependencia | El ADR correspondiente y el protocolo de acuerdos de `plan/00-indice.md` |
| Decidir algo | `principios.md` (las cuatro pruebas) y `decisiones.md` |
| Pensar la app del teléfono (extensiones, navegador propio, tiendas) | `movil.md` |
| Saber por qué algo es como es | `evaluacion.md` y el ADR correspondiente |

## Estados de una decisión

| Estado | Significado | Qué hace el agente |
|---|---|---|
| Decidido | El usuario lo eligió de forma explícita | Construye sobre ello |
| Aceptado por ahora | El usuario aceptó la propuesta como provisional | Construye sobre ello y avisa si la práctica lo contradice |
| Propuesto | Recomendación de Claude que el usuario no confirmó | Lo confirma con el usuario antes de depender de ello |
| Abierto | Sin decidir | Investiga los hechos y lleva opciones al usuario |

## Cuando dos documentos chocan

- **El estado** lo fija `decisiones.md`.
- **La forma de decidir** la fija `principios.md`. Si una decisión choca con un principio, se lleva el choque al usuario y no se resuelve en silencio.
- **La arquitectura y el plan** ceden ante `decisiones.md`. Un ADR explica una decisión; no la reemplaza.
- **La evaluación y las propuestas** son historia: explican, no mandan.
- **Las referencias** ceden ante todo lo demás. La especificación rizomática proponía un servidor central con PostgreSQL y cuentas; eso quedó descartado (D03, D04).
