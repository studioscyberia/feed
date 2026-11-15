# Ingeniería

Cómo se construye: estructura, convenciones, pruebas, puertas de calidad, accesibilidad, rendimiento, dependencias, versiones y definición de terminado. La escribió Fable el 11 de noviembre de 2026 (paso 6 de `prompt-plan-fable.md`).

Regla del documento: **cada puerta de calidad es un comando o una comprobación que un agente puede ejecutar**. Si algo no se puede comprobar, no es una puerta: es una intención, y se dice.

## Estructura del repositorio

Un solo repositorio con paquetes (ADR 0018). Cada componente de `arquitectura/01-contexto-y-componentes.md` es un paquete.

```
/
  apps/
    web/            la app (Svelte 5)
    extension/      la extensión, pieza de núcleo (WXT)
    cli/            la orden de terminal `rz`
  packages/
    contracts/      tipos, validadores, JSON Schema                      MIT
    core/           codec, forma canónica, hash, migraciones, retener, humus, plan de sincronización   puro
    identity/       semilla, llavero, firmante, verificador
    stores/         memory, opfs, folder, node-fs, github, bundle
    index/          índice en memoria
    feed/           actos, aprendizaje, texto, lentes, plegar, vista previa   puro
    collector/      recolector y transportes
    connectors/     conectores e importadores
    world/          diseño desde la marca, caja aislada, puente, versiones, cáscara
    publisher/      plan de publicación, feeds, identidad pública
    ai/             adaptadores, cartógrafa, sugerencias
    network/        red cero y convergencias
    plugins/        anfitrión y permisos
    i18n/           catálogos de textos y función de traducción
    starter/        datos de fábrica: vocabulario, recetas, plantillas, fuentes   MIT
    surface/        intenciones: lo que cualquier superficie puede pedir
    testkit/        dobles de prueba, perfiles de ejemplo y entradas hostiles
  kit/              el kit para tu IA: formato explicado, texto para la IA y ejemplos   MIT
  golden/           archivos dorados del formato, por versión de esquema
  tools/            los programas de las puertas de calidad
  prototipos/       prototipos de exploración; fuera de las puertas
  docs/
  .github/workflows/
```

- **Puro** significa: sin red, sin disco, sin reloj y sin azar que no llegue como argumento. Lo comprueba una regla de estilo.
- **Subrutas.** Un paquete con varias piezas independientes las expone como subrutas (`@rz/stores/opfs`, `@rz/stores/github`). Cada subruta es una carpeta con un solo dueño por tarea. El andamiaje declara todas las subrutas desde el inicio, para que dos tareas no editen el mismo `package.json`.
- **Licencias por paquete:** AGPL-3.0 salvo `contracts` y `starter`, que son MIT (D55).

## Convenciones

| Tema | Regla |
|---|---|
| Idioma | Documentos, comentarios, nombres de pruebas y mensajes de commit en español. Identificadores de código y claves de datos en inglés (D16). El glosario de `arquitectura/README.md` une ambos. |
| TypeScript | Modo estricto, con `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`. Sin `any`. Sin exportaciones por defecto. |
| Archivos | Nombres en minúsculas con guiones. Una prueba vive junto a su archivo: `codec.ts` y `codec.test.ts`. |
| Errores | Un fallo esperado (sin conexión, conflicto, frase equivocada) se devuelve como valor con un código de los contratos. Una excepción significa un error de programación. |
| Tiempo y azar | En paquetes puros, la hora y el azar llegan como argumentos. Están prohibidos `Date.now()`, `new Date()` sin argumento y `Math.random()`. |
| Textos | Ningún texto visible va escrito en un componente: todos pasan por el catálogo. Un catálogo por área (`es/feed.json`, `es/mundo.json`), con un dueño por tarea. |
| HTML ajeno | Solo se inserta a través del módulo de saneado. `{@html}` e `innerHTML` están prohibidos fuera de él. |
| Secretos | Nunca en registros, en mensajes de error ni en archivos fuera del llavero. |
| Inserción de HTML | La app activa Trusted Types: insertar HTML sin pasar por el saneador es un error del navegador, no solo de la revisión. |
| Pantallas | Cada pantalla se diseña a la vez para 360 píxeles de ancho y para escritorio. Las pantallas llaman a las intenciones de `@rz/surface`, no a los paquetes del núcleo. |
| Palabras | La interfaz usa la palabra llana; el término del proyecto va como segunda capa. El glosario vive en `packages/i18n/glossary/`. |
| Red | Toda petición a la red pasa por un transporte, un almacén o el publicador, y queda en el registro de salidas. No hay `fetch` suelto. |
| Comentarios | Explican el porqué, no el qué. Cada módulo abre con las decisiones y el ADR que implementa. |
| Commits | `tipo(alcance): resumen`, con tipos `feat`, `fix`, `docs`, `test`, `refactor`, `chore`. El cuerpo cita la tarea del plan. |
| Ramas | `tarea/<id>-<nombre-corto>`, una por tarea del plan. |
| Dependencias | Añadir una exige un acuerdo (`plan/00-indice.md`, protocolo de acuerdos) y una línea en `docs/dependencias.md`: para qué, licencia y qué se pierde si se quita. |

## Estrategia de pruebas

| Tipo | Qué cubre | Herramienta | Dónde |
|---|---|---|---|
| Unitarias | Cada función de los paquetes | Vitest | Junto al código |
| Doradas | El formato de datos: un archivo de entrada y su resultado esperado, byte a byte. Cubren leer, escribir, forma canónica, hash, migraciones, lentes y publicador | Vitest | `golden/v<n>/` |
| De propiedades | Invariantes con datos generados al azar: la sincronización no pierde versiones; escribir y leer devuelve lo mismo; la forma canónica no depende del orden de las claves | Vitest con `fast-check` | Junto al código |
| De conformidad | Una misma batería que todo adaptador de almacén, de transporte y de IA debe pasar | Vitest | `packages/testkit/conformance/` |
| De integración | Varios paquetes juntos con dobles: recolectar, plegar, retener, sincronizar | Vitest | `packages/*/integration/` |
| De extremo a extremo | Los flujos de `arquitectura/02-flujos.md` en un navegador real, contra fuentes de mentira servidas en local | Playwright | `apps/web/e2e/` |
| De accesibilidad | Cada pantalla, con análisis automático y recorrido por teclado | Playwright con `axe-core` | `apps/web/e2e/a11y/` |
| De principios | Éxodo, refugio y n−1 (D70) | Vitest y Playwright | `tools/principles/` |
| De rendimiento | Los presupuestos de más abajo | Vitest (modo de medición) y Playwright | `tools/perf/` |

**Archivo dorado:** un ejemplo guardado con su resultado correcto. Si el código empieza a producir otra cosa, la prueba falla. Protege el formato: nadie lo cambia sin darse cuenta.

**Doble de prueba:** un sustituto de una pieza real. El almacén en memoria sustituye a GitHub; el transporte de mentira devuelve respuestas guardadas. Así las pruebas no dependen de internet.

### Reglas

1. Ninguna prueba unitaria, dorada o de integración toca la red. Las que la tocan (la matriz de fuentes) viven aparte y no bloquean.
2. Cambiar un archivo dorado exige subir la versión de esquema y añadir una migración, o justificar en el cambio por qué no es un cambio de formato.
3. Toda corrección de un fallo empieza por una prueba que lo reproduce.
4. Cada adaptador nuevo pasa la batería de conformidad antes que cualquier otra cosa.

## Puertas de calidad

Todas corren con `pnpm verify`, en local y en la integración continua. Un cambio no se integra si alguna falla.

| # | Puerta | Comando | Falla si |
|---|---|---|---|
| 1 | Tipos | `pnpm typecheck` | Hay un error de tipos |
| 2 | Estilo y fronteras | `pnpm lint` | Un paquete importa otro que no declara; un paquete puro usa red, disco, reloj o azar; hay `{@html}` fuera del saneador; hay un texto visible fuera del catálogo |
| 3 | Formato | `pnpm format:check` | Un archivo no está formateado |
| 4 | Pruebas | `pnpm test` | Falla una prueba unitaria, dorada, de propiedades, de conformidad o de integración |
| 5 | Contratos | `pnpm check:contracts` | Cambió un archivo dorado o un esquema sin subir la versión y sin migración |
| 6 | Extremo a extremo | `pnpm test:e2e` | Falla un flujo en el navegador |
| 7 | Accesibilidad | `pnpm test:a11y` | Hay una infracción automática de WCAG 2.2 AA o un flujo no se completa con teclado |
| 8 | Principios | `pnpm test:principles` | Falla éxodo, refugio o n−1 |
| 9 | Textos | `pnpm check:i18n` | Falta una clave en español; al cerrar un hito, falta una en inglés |
| 10 | Licencias | `pnpm check:licenses` | Una dependencia tiene una licencia fuera de la lista permitida |
| 11 | Dependencias | `pnpm check:deps` | Hay una dependencia sin su línea en `docs/dependencias.md`, una versión sin fijar o un aviso de seguridad alto |
| 12 | Nada de terceros | `pnpm check:offline` | La app construida contiene una dirección de un servidor ajeno, o pide algo fuera de su origen al cargar |
| 13 | Tamaño | `pnpm check:size` | Un paquete de la app supera su presupuesto |
| 14 | Rendimiento | `pnpm check:perf` | Una medición supera su presupuesto |
| 15 | Reproducible | `pnpm check:repro` | Dos construcciones del mismo commit dan hashes distintos |
| 16 | Cadena de suministro | `pnpm check:supply` | Una dependencia tiene menos de una semana publicada; un flujo de integración continua tiene permisos de más o una acción sin fijar; hay un fallo conocido alto; hay un secreto escrito en el código |
| 17 | Entradas hostiles | `pnpm test:hostile` | Un lector de archivos se cuelga, agota la memoria o escribe fuera de su carpeta ante una entrada hecha para romperlo |
| 18 | Piezas pendientes | `pnpm check:pending` | Al cerrar un hito, queda una pieza del usuario sin escribir |

### Las tres pruebas de principios (D70)

| Prueba | Qué hace | Comprueba |
|---|---|---|
| Éxodo | Crea un perfil de ejemplo, lo empaca en una maleta, lo abre en una instancia limpia y compara los hashes de todos los nodos. Después lo sincroniza a un almacén de otro tipo y vuelve a comparar | Línea 3: territorio transportable |
| Refugio | Abre la app sin red y recorre: entrar, leer, retener, editar el mundo y cerrar guardando | Línea 3: volver al refugio; D15 |
| n−1 | Para cada pieza opcional (IA, extensión, espejo de GitHub, cada conector, cada lente), la quita y comprueba que la app abre, pliega y publica | Línea 2: ninguna pieza es centro |

### Las seis reglas de seguridad (`arquitectura/03-amenazas.md`)

| Regla | Cómo se comprueba |
|---|---|
| 1. Nada ajeno se inserta sin sanear | Puerta 2, y una prueba de extremo a extremo con un feed hostil |
| 2. Nada de terceros | Puerta 12 |
| 3. Los secretos no se registran | Puerta 2 (regla sobre el módulo de secretos) y una prueba que busca un secreto de ejemplo en toda la salida |
| 4. Solo el publicador y la exportación reciben el firmante | Puerta 2 (frontera de importación del tipo `Signer`) |
| 5. Lo que sale se firma; lo que entra se verifica | Pruebas doradas del publicador y del adaptador de red |
| 6. Nunca se pierde una versión | Prueba de propiedades de la sincronización |

## Integración continua

- **Dónde:** GitHub Actions en el repositorio público del proyecto, que es gratuito para repositorios públicos.
- **Qué corre:** `pnpm install --frozen-lockfile --ignore-scripts` y `pnpm verify`. Nada que no se pueda correr en local.
- **Cuándo:** en cada cambio propuesto y en la rama principal.
- **No es un centro:** si GitHub no está, las puertas se corren en local y el resultado se anota en la nota de traspaso de la tarea.
- **Despliegue:** un flujo aparte construye `apps/web` y lo publica en el hosting de la persona. Es parte de "tu instancia es tuya" (ADR 0014).
- **La matriz de fuentes** corre una vez por semana y a pedido; publica su resultado en `docs/fuentes.md`. No bloquea.

## Accesibilidad: WCAG 2.2 nivel AA

**WCAG** son las pautas internacionales de accesibilidad web. El nivel AA es el objetivo habitual.

| Requisito | Cómo se cumple | Cómo se comprueba |
|---|---|---|
| Todo funciona con teclado | Orden de foco lógico; ningún gesto exclusivo de ratón | Recorrido por teclado de cada flujo (puerta 7) |
| El foco se ve y no queda tapado (2.4.7, 2.4.11) | Estilo de foco propio; nada fijo encima del elemento enfocado | Puerta 7 |
| Alternativa a arrastrar (2.5.7) | El mapa tiene su lista equivalente (D40) | Prueba: cada acción del mapa existe en la lista |
| Tamaño de los objetivos (2.5.8) | Mínimo de 24 por 24 píxeles | Puerta 7 |
| Contraste (1.4.3, 1.4.11) | El diseño derivado de la marca garantiza 4,5 a 1 en texto | Prueba unitaria de `deriveTokens` con marcas al azar |
| Texto alternativo | Las imágenes ajenas usan el texto de la fuente; las propias lo piden al guardar | Puerta 7 |
| Idioma (3.1.1, 3.1.2) | La página declara su idioma; cada ítem, el suyo | Puerta 7 |
| Menos movimiento | Se respeta la preferencia del sistema; nada se anima ni se reproduce solo (D38) | Prueba con la preferencia activada |
| Autenticación accesible (3.3.8) | El campo de la frase permite pegar y usar gestores de contraseñas; no hay acertijos | Puerta 7 |
| No repetir datos (3.3.7) | Ningún flujo pide dos veces lo mismo | Revisión de cada flujo nuevo |
| Mensajes de estado (4.1.3) | Resguardo, errores de fuente y sincronización se anuncian sin mover el foco | Puerta 7 |
| El mundo de la persona | Las plantillas de fábrica cumplen AA; la app avisa, sin bloquear, si un mundo editado falla el análisis | Análisis automático en "cómo me ven" |

El análisis automático detecta solo una parte de los problemas. Por eso, al cerrar cada hito se hace un **recorrido con lector de pantalla** de los flujos nuevos, con una lista de comprobación en la tarea de verificación del hito. Es la única comprobación manual de este documento.

## Presupuestos de rendimiento

Medidos en un portátil de gama media, en frío. Los vigilan las puertas 13 y 14.

| Qué | Presupuesto |
|---|---|
| JavaScript inicial de la app, comprimido | 150 kB |
| Editor de código, cargado solo al abrirlo | 250 kB |
| La app responde tras cargar desde caché | 1 s |
| Abrir un perfil de 5.000 nodos desde una carpeta | 3 s |
| Abrir una maleta de 50 MB | 5 s |
| Reconstruir el índice: 5.000 nodos y 20.000 ítems de sedimento | 2 s |
| Plegar una edición de 30 entradas sobre 20.000 ítems | 200 ms |
| Vista previa de consecuencias | 500 ms |
| Planificar una sincronización de 10.000 archivos | 200 ms |
| Abrir el llavero (derivar la llave de la frase) | entre 0,5 y 2 s: lento a propósito |
| Memoria con el perfil de referencia abierto | 300 MB |
| Una corrida del recolector programado con 100 fuentes | 60 s |

Si un perfil real supera un presupuesto, no se sube el número: se escribe un ADR.

## Seguridad de dependencias

| Medida | Comprobación |
|---|---|
| Pocas dependencias: cada una justificada en `docs/dependencias.md` | Puerta 11 |
| Versiones exactas y archivo de bloqueo | Puerta 11 |
| Instalación sin ejecutar scripts de los paquetes | El comando de instalación de la integración continua |
| Licencias compatibles con la AGPL: MIT, BSD, ISC, Apache-2.0, MPL-2.0, AGPL, GPL-3.0 | Puerta 10 |
| Avisos de seguridad conocidos | `pnpm audit` dentro de la puerta 11 |
| Actualizar es un cambio revisado, uno por dependencia, con su registro de cambios leído | Convención; lo exige la plantilla de acuerdo |
| La criptografía usa lo que trae el navegador y bibliotecas auditadas (`noble`, `scure`); nunca código propio para cifrar o firmar | Revisión de la tarea de identidad |
| La app construida no contiene direcciones de terceros | Puerta 12 |

## Versiones y lanzamientos

| Qué | Cómo se versiona |
|---|---|
| La app | Versionado semántico: `mayor.menor.parche`. Mientras dure la v1 en construcción, `0.<hito>.<parche>` |
| El esquema de datos | Un entero aparte (`schema`). Sube solo con una migración |
| El formato público (red cero) | Sigue al esquema de datos |
| Los contratos de plugins | Versionado semántico propio cuando se abra el SDK |

Un lanzamiento es:

1. `pnpm verify` en verde sobre la rama principal.
2. Las tareas de verificación del hito cerradas.
3. Una entrada en `CHANGELOG.md`, en español: qué cambia para la persona, permisos nuevos y migraciones.
4. Una etiqueta de Git y `version.json` con la versión, el commit y el hash de la construcción.
5. Los catálogos en inglés completos (puerta 9 en modo de hito).

Cada persona decide cuándo trae un lanzamiento a su instancia (D63).

## Definición de terminado

Una tarea está terminada cuando se cumplen todas:

1. Su **criterio de terminado** (el comando o la comprobación de su ficha) pasa.
2. `pnpm verify` pasa en un directorio limpio.
3. Solo tocó los archivos que su ficha dice que posee. Lo demás fue por acuerdo.
4. Implementa los contratos que cita sin cambiarlos, o el cambio pasó por un acuerdo.
5. Tiene pruebas del tipo que le corresponde según la tabla de pruebas.
6. Sus textos visibles están en el catálogo en español.
7. Si añadió una pantalla o un flujo, tiene su prueba de accesibilidad.
8. La **pieza del usuario** quedó escrita por él y anotada en `docs/aprendizaje/<tarea>.md`.
9. Otra sesión la **revisó** contra su ficha, los contratos y las pruebas de `principios.md`.
10. Su **nota de traspaso** está en `docs/plan/estado/<tarea>.md`: qué se hizo, qué quedó fuera, qué descubrió.
11. Si cambió algo de lo que dice `decisiones.md`, el usuario lo aprobó y quedó registrado.
12. Su nota de traspaso responde a **la prueba de la persona que no programa** (D84): ¿puede usar esto alguien que nunca abrió una terminal, desde el aparato que ya tiene, sin pagar y sin pedir ayuda? Si no tiene parte visible, dice "no aplica".
13. Su nota de traspaso dice **cómo se abusa de esto** y qué lo impide (D94).
14. Si lee archivos o texto que vienen de fuera, tiene su prueba con entradas hostiles.

Un hito está terminado cuando sus tareas lo están, su tarea de verificación pasa, se hizo el recorrido con lector de pantalla, se hizo la **prueba con cinco personas que no programan** (`docs/uso/guion.md`) y se recorrió el modelo de amenazas por elemento.
