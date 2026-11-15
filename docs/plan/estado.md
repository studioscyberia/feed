# Estado del encargo a Fable

Dónde va el trabajo de `../prompt-plan-fable.md` y qué sigue. Las notas de cada tarea de construcción van en `estado/<id>.md`.

Última actualización: 2026-11-12.

## El encargo a Fable está terminado, salvo el paso 0

| Paso | Resultado |
|---|---|
| 0. Versionar | **Pendiente del usuario.** El repositorio está inicializado y los documentos originales están preparados para el primer commit. Falta configurar el nombre y el correo de Git: el usuario eligió hacerlo a mano. |
| 1. Leer todo | Hecho. |
| 2. Evaluación | `../evaluacion.md`: 27 hallazgos (5 bloqueantes, 9 altos, 9 medios, 4 bajos), con 37 fuentes fechadas. |
| 3. Propuestas | `../propuestas.md`: 27 recomendadas, 14 para prototipo, 11 descartadas. |
| 4. Rondas de preguntas | Seis rondas más la del perfil portátil. Registradas en `../decisiones.md` como D58 a D83, y D07, D09, D16, D19, D20, D27, D38, D42, D45, D47, D48, D56 y D57 actualizadas. Solo queda abierta D54 (piso legal de la red), que no bloquea la v1. |
| 5. Arquitectura | `../arquitectura/`: contexto y componentes, ocho contratos en TypeScript que compilan en modo estricto, diez flujos, modelo de amenazas, evolución y veinte ADR. Stack aprobado por el usuario. `arquitectura-v1.md` quedó integrada y se retiró. |
| 6. Ingeniería | `../ingenieria.md`: quince puertas de calidad, cada una un comando. |
| 7. Plan | `00-indice.md` y un archivo por fase: 85 fichas de tarea, 10 prototipos, la fase de red hasta sus criterios de decisión y lo posterior. |
| 8. Revisión del plan | En `00-indice.md`, sección "Revisión del plan": ocho correcciones aplicadas, las cuatro pruebas, los seis peligros, un premortem y los riesgos residuales. |
| 9. Arranque | En `00-indice.md`, sección "Arranque": cuatro encargos listos para pegar (M0-C1, M0-C2, M0-C4, M1-R4). |

## Consolidación del 12 de noviembre de 2026

A pedido del usuario, una segunda revisión con un criterio nuevo: la herramienta es para todo el mundo y debe ser funcional y cómoda.

| Qué | Dónde |
|---|---|
| Quince puntos de mejora, comparación de herramientas, la composición de diez elementos, el método de seguridad y veinte propuestas | `../consolidacion.md` |
| Dieciocho decisiones nuevas | `../decisiones.md`, D84 a D101 |
| Seis ADR nuevos y un contrato nuevo (`superficies.ts`); los nueve contratos compilan | `../arquitectura/adr/0021` a `0026`, `../arquitectura/contratos/` |
| Siete amenazas nuevas (21 a 27) | `../arquitectura/03-amenazas.md` |
| Veinte tareas nuevas, cambios a fichas existentes, etapas de lanzamiento y cinco tareas aplazadas a la 1.1 | `09-consolidacion.md` |
| Siete prototipos nuevos o adelantados | `06-prototipos.md` |

La versión 1.0 queda en 100 tareas. Seis carriles pueden empezar ya: los cuatro de antes más M0-U2 y M0-SG1.

## Qué sigue

1. **El usuario hace el primer commit** (paso 0) y un segundo commit con lo que escribió Fable.
2. El usuario lee `../evaluacion.md` y `00-indice.md`.
3. Se abren los carriles de arranque con los encargos de `00-indice.md`.

## Puntos que el usuario debería mirar

Fable tomó estas decisiones menores al escribir. Ninguna es difícil de cambiar ahora; todas lo serán después de M0.

| Punto | Dónde | Qué se asumió |
|---|---|---|
| El tamaño de M0 | `09-consolidacion.md` | M0 pasó de 19 a 26 tareas. Si se alarga, lo primero que sale es la hoja de rescate (M0-I3), que puede esperar a M1. |
| La revisión externa antes de la beta | ADR 0026 | Sin ella no hay beta pública. Si no hay financiación, vale una revisión voluntaria de alguien con oficio, dicho así en el aviso de la beta. |
| Bibliotecas jóvenes | ADR 0024 | El cifrado estándar usa una biblioteca en la versión 0.3 y con poca actividad. Se fija y se prueba; el formato es público y hay otras implementaciones. |
| Hechos sin verificar de la consolidación | `../consolidacion.md`, final | Cinco puntos que no pude confirmar el 12 de noviembre; ninguno sostiene una decisión. |
| Nombres de carpetas del perfil | ADR 0004 | En inglés (`territory`, `sediment`, `world`), como las claves de los datos. La tarea M0-C2 se lo pregunta al usuario antes de fijarlo. |
| Claves de datos en inglés | D16 | El usuario dijo "la interfaz en varios idiomas, el código puede estar en inglés". Que las claves de datos sigan al código es interpretación de Fable. |
| La bitácora de aprendizaje es una carpeta | D76 | `docs/aprendizaje/<tarea>.md` en vez de un solo archivo, para que dos tareas no editen el mismo. |
| Plazo de caducidad del territorio | ADR 0002 | Empieza desactivado: nada pasa al humus hasta que el usuario elija un plazo viendo sus consecuencias (D10). |
| Sedimento: 30 días | ADR 0002 | Valor inicial; ajustable. |
| El espejo de GitHub es legible, no sellado | ADR 0006 | El recolector necesita leer las fuentes. Lo privado se puede dejar fuera con el alcance del espejo. |
| La cáscara como tercera barrera del mundo | ADR 0011 | El código del mundo publicado nunca se sirve como página, para que funcione en hostings que comparten dirección. |

## Hechos que quedaron sin verificar

Están listados al final de `../evaluacion.md`. Los resuelve la tarea M1-R4 (matriz de fuentes), que puede empezar ya.
