# Plan de construcción

Cómo se construye el sistema con varios agentes de Opus 5.5 en paralelo. Lo escribió Fable el 11 de noviembre de 2026 (pasos 7, 8 y 9 de `../prompt-plan-fable.md`).

- La arquitectura está en `../arquitectura/`; las puertas de calidad y la definición de terminado, en `../ingenieria.md`.
- Las fichas de tarea están en los archivos de cada fase. Este índice dice cómo se trabaja con ellas.
- Dónde va el trabajo: `estado.md` y las notas de `estado/`.

## Fases

| Fase | Archivo | Qué entrega | Tareas |
|---|---|---|---|
| M0 · Contratos y esqueleto andante | `01-m0-esqueleto.md` | El recorrido completo más delgado: perfil, fuente, edición, retener, maleta, publicar | 19 |
| M1 · Lector de verdad | `02-m1-lector.md` | Fuentes reales por tres transportes, espejos, resguardo, instancia propia | 23 |
| M2 · Intereses y lentes | `03-m2-lentes.md` | "Más / menos", recetas, porqué, vista previa, reencuentro, taller, enlazar | 15 |
| M3 · Mundo | `04-m3-mundo.md` | Mundo desde una marca, caja aislada, bitácora, publicar, IA que propone, red cero | 17 |
| M4 · Exploración y cierre | `05-m4-exploracion.md` | Deriva, mapa, bola de nieve, convergencias, plugins con permisos; versión 1.0 | 11 |
| **Consolidación** | `09-consolidacion.md` | Veinte tareas nuevas, cambios a fichas existentes, etapas de lanzamiento y lo aplazado a la 1.1. **Manda sobre los archivos de fase** | +20, −5 |
| **Giro del territorio** | `10-territorio.md` | El mundo se hace fuera y se conecta (D102 a D111): quince fichas en cuatro cortes verticales, el prototipo PT1 y seis encargos de arranque. **Manda sobre los archivos de fase y sobre `09-consolidacion.md`** | +15; retoma 10 y saca 3 |
| Prototipos | `06-prototipos.md` | Respuestas a las propuestas "explorar" | 16 |
| Fase de red | `07-fase-de-red.md` | Planificada hasta sus prototipos y sus criterios de decisión | — |
| Lo posterior | `08-posterior.md` | Enumerado, con la condición para planificar cada punto | — |

Cada hito se usa por sí solo y suma sin romper el anterior (D07, D67).

Tras la consolidación del 12 de noviembre de 2026, la versión 1.0 tiene **100 tareas**: M0 26, M1 29, M2 16, M3 17 y M4 12. El detalle de la cuenta está en `09-consolidacion.md`.

### Etapas de lanzamiento (D84)

| Etapa | Al cerrar | Quién puede usarla con comodidad | Condición |
|---|---|---|---|
| Alfa del constructor | M1 | El usuario | — |
| Alfa invitada | M2 | Pocas personas invitadas y acompañadas | Pruebas con cinco personas de M0, M1 y M2 |
| Beta pública | M3 | Cualquiera, con aviso de beta | Revisión externa de seguridad (M3-SG4) |
| 1.0 | M4 | Cualquiera | — |

### Lo que la v1 no hace

Se revisa al cerrar cada hito (D67). Si algo de esta lista empieza a colarse, se detiene y se lleva al usuario.

- No avisa a quien no te sigue, ni envía mensajes, ni tiene grupos: es la fase de red.
- No captura plataformas cerradas desde la extensión (D66).
- No tiene SDK público ni tienda de plugins (D49, D67).
- No tiene app de escritorio ni móvil (salvo que el prototipo X06 cambie la decisión).
- No edita a varias manos a la vez.
- No firma lo privado; no reparte la semilla ni tiene llaves por dispositivo (D65).
- No usa IA en las tareas programadas; la IA no escribe por su cuenta (D47).
- No tiene instancia central ni se actualiza sola (D63).
- No tiene contadores, rachas, notificaciones por defecto ni reproducción automática (D38, D51).
- No trae receta por defecto (D31).
- No trae IA dentro de la app ni pantalla de plugins: llegan en la 1.1 (D101). La persona usa su IA fuera, con el kit.
- No tiene posadas que reciban solas, ni mundos colectivos, ni editor visual del mundo.
- No guarda nada de nadie en ninguna puerta (D85).
- No tiene constructor ni editor del mundo: el mundo se hace fuera de la app (D102).
- No tiene carrito, pagos ni datos de compradores (D108).
- El código del mundo no hace peticiones a la red (D105).

## Grafo de dependencias

Las flechas van de lo que se necesita a lo que lo usa. Dentro de cada caja, las tareas pueden correr a la vez.

```mermaid
flowchart TB
  subgraph arranque [Arranque: empiezan ya, a la vez]
    C1[M0-C1 andamiaje]
    C2[M0-C2 contratos]
    C4[M0-C4 datos de fábrica]
    R4[M1-R4 matriz de fuentes]
  end
  C3[M0-C3 banco de pruebas]
  subgraph m0a [M0, primera ola]
    N1[N1 codec]
    S[S2 OPFS · S4 maleta]
    I2[I2 llavero]
    F1[F1 plegar]
    R1[R1 feeds]
    A1[A1 armazón de la app]
  end
  subgraph m0b [M0, segunda ola]
    N2[N2 retener]
    I1[I1 firmas]
    X1[X1 índice]
    P1[P1 publicador]
  end
  subgraph m0c [M0, app]
    A2[A2 puerta]
    A3[A3 feed]
    A4[A4 publicar]
  end
  V0{{M0-V1 y revisión de contratos}}
  C1 & C2 --> C3 --> m0a --> m0b --> m0c --> V0
  subgraph m1 [M1: seis carriles]
    m1r[R recolección]
    m1e[E extensión]
    m1s[S almacenes]
    m1d[D instancia]
    m1f[F y X]
    m1a[A app]
  end
  V0 --> m1 --> V1{{M1-V1}}
  subgraph m2 [M2: dos carriles]
    m2f[F feed puro]
    m2a[A app]
  end
  V1 --> m2 --> V2{{M2-V1}}
  subgraph m3 [M3: seis carriles]
    m3w[W mundo]
    m3i[I facetas]
    m3p[P publicar]
    m3ia[IA]
    m3rd[RD red cero]
    m3a[A app]
  end
  V2 --> m3 --> V3{{M3-V1}}
  subgraph m4 [M4: cinco carriles]
    m4f[F y M]
    m4r[R fuentes]
    m4rd[RD convergencias]
    m4pl[PL plugins]
    m4a[A ajustes]
  end
  V3 --> m4 --> V4{{M4-V1: versión 1.0}}
  V4 --> red[Fase de red: RED-0 y prototipos]
```

Las dependencias exactas de cada tarea están en su ficha, en "Depende de" y "Paralela con".

### Carriles

Un carril es una secuencia de tareas que comparten un paquete. Dos carriles distintos nunca poseen el mismo archivo.

| Carril | Paquetes | Tareas |
|---|---|---|
| C · Contratos y base | `contracts`, `testkit`, `starter`, raíz, `tools` | M0-C1 a C4 |
| N · Núcleo | `core` | M0-N1, N2; M1-N3; M2-F7 (humus); M2-A13 (enlaces) |
| S · Almacenes | `stores` | M0-S2, S4; M1-S1, S3, S5, S6, S7, S8 |
| I · Identidad | `identity` | M0-I1, I2; M3-I3 |
| F · Feed | `feed` | M0-F1; M1-F2; M2-F3 a F11; M4-F12 |
| R · Recolección | `collector`, `connectors` | M0-R1; M1-R2 a R7; M4-R8 a R11 |
| X y M · Índice y mapa | `index` | M0-X1; M1-X2; M4-M1, M2 |
| E · Extensión | `apps/extension` | M1-E1, E2 |
| D · Instancia | `apps/web/src/sw`, flujos | M1-D1, D2 |
| W · Mundo | `world` | M3-W1 a W6 |
| P · Publicar | `publisher` | M0-P1; M3-P2, P3 |
| IA | `ai` | M3-IA1 a IA4 |
| RD · Red | `network` | M3-RD1; M4-RD2 |
| PL · Plugins | `plugins` | M4-PL1 |
| A · App | `apps/web/src/areas/*` | una carpeta por tarea |
| V · Verificación | `apps/web/e2e`, `tools/principles` | una por hito |
| U · Experiencia | `apps/web/src/ui`, `docs/uso`, `docs/guias` | M0-U1, U2; M1-U3 |
| K · Kit y entrada | `kit`, `core/entry` | M0-K1, K2 |
| SF · Superficies | `surface` | M0-SF1 |
| SG · Seguridad | `docs/seguridad`, `testkit/hostile` | M0-SG1; M1-SG2; M2-SG3; M3-SG4 |

## Cada elemento de la arquitectura tiene su tarea

| Elemento de `arquitectura/` | Tareas |
|---|---|
| `contracts` | M0-C2 |
| `core`: codec, forma canónica, hash | M0-N1 |
| `core`: retener, tocar, migraciones | M0-N2 |
| `core`: plan de sincronización | M1-N3 |
| `core`: humus, enlaces, medios | M2-F7, M2-A13, M1-A6 |
| `identity`: semilla, firmas, llavero | M0-I1, M0-I2 |
| `identity`: facetas y documento de identidad | M3-I3 |
| `stores`: memoria, OPFS, maleta | M0-C3, M0-S2, M0-S4 |
| `stores`: sistema de archivos, carpeta, GitHub, sellado, sincronización | M1-S1, S3, S6, S7, S5 |
| `index` | M0-X1, M1-X2, M4-M1 |
| `collector`, `connectors`, transportes | M0-R1, M1-R2, R3, R5, R6, M1-E1 |
| Importadores | M1-R7, M4-R11 |
| Matriz de fuentes | M1-R4 |
| `feed`: plegar, lentes, recetas, vista previa | M0-F1, M1-F2, M2-F3 a F10, M4-F12 |
| `feed`: taller | M2-F11 |
| `world`: marca, vista pública, puente, caja, cáscara, versiones | M3-W1 a W5 |
| `publisher` y red cero | M0-P1, M3-P2, M3-RD1 |
| Convergencias | M4-RD2 |
| `ai` | M3-IA1 a IA4 |
| `plugins` | M4-PL1 |
| `app`: puerta, feed, fuentes, lector, espejos, recetas, mundo… | carril A |
| `extension` | M1-E1, E2 |
| `cli` | M1-R2 |
| Instancia y actualización (ADR 0014) | M1-D2 |
| Recolección programada (ADR 0007) | M1-D1 |
| Datos de fábrica (D71) | M0-C4, M3-W6, M4-R10 |
| Pruebas de principios (D70) | M0-V1, y cada verificación de hito |
| Modelo de amenazas | M1-R6, M3-W3, M3-W4, M3-IA3, y la revisión de cada hito |
| Puertas (ADR 0021) | M1-D2, M1-D3; prototipos X15 y X06 |
| Kit, perfil modular y revisión de entrada (ADR 0022) | M0-K1, M0-K2, M0-C2 |
| Sobres, huéspedes, anillos y posadas (ADR 0023) | M3-RD3, M3-RD4, M4-RD5, M4-RD6 |
| Cifrado con age, maleta en dos y hoja de rescate (ADR 0024) | M0-I2, M0-S4, M1-S7, M0-I3 |
| Superficies e intenciones (ADR 0025) | M0-SF1, M1-A9 |
| Seguridad como método (ADR 0026) | M0-SG1, M1-SG2, M2-SG3, M3-SG4, M1-A10 |
| Escribir, perillas, publicar sin Git (D91 a D93) | M1-A8, M3-W7, M0-A4 y M1-U3 |
| Experiencia (D99) | M0-U1, M0-U2, M1-U3 y cada verificación de hito |
| Flujos 1 a 10 de `02-flujos.md` | M0-A2; M0-R1 y F1; M0-A3 y M2-A13; M2-A10; M1-S8; M3-A13; M3-P3; M3-RD1; M3-IA4; M1-D2 |

## Cómo se trabaja: un sistema acentrado

La filosofía también organiza a los agentes. Un *sistema acentrado* (p. 22 de *Mil mesetas*) coordina vecinos sin una instancia central. Aquí significa cuatro cosas:

1. **Nadie reparte el trabajo.** Las sesiones **toman** una ficha disponible; ninguna asigna tareas a otra. El usuario abre las sesiones que quiere.
2. **Los contratos coordinan.** Dos tareas no se hablan: cada una trabaja contra una interfaz estable. Por eso los contratos van primero.
3. **Los desacuerdos se resuelven entre vecinos.** Un cambio de contrato se acuerda entre las tareas que lo tocan, no lo decreta nadie.
4. **Lo que decide el usuario es lo que le corresponde:** las decisiones de `decisiones.md`. Integrar un cambio que cumple las reglas no es una decisión: es mecánico.

### Roles

Un rol es lo que hace una sesión en una tarea, no una identidad fija. La misma sesión puede construir una tarea y revisar otra. Nunca revisa la suya.

| Rol | Qué hace | Qué no hace |
|---|---|---|
| **Constructor** | Toma una ficha, lee lo que cita, construye en su rama, deja la pieza del usuario señalada, corre su criterio y las puertas, escribe la nota de traspaso | No toca archivos que la ficha no posee. No cambia contratos. No decide lo que está Propuesto o Abierto |
| **Revisor** | En una sesión distinta y en frío: lee solo la ficha, los documentos que cita y la diferencia. Corre él mismo el criterio. Aplica las cuatro pruebas de `principios.md` y deja su resultado por escrito | No reescribe el trabajo. Objeta con evidencia, no con autoridad. Si no hay acuerdo, escribe las dos posiciones como opciones para el usuario |
| **Verificador** | Toma la ficha V de un hito: corre todo en un directorio limpio, hace el recorrido con lector de pantalla y revisa amenazas | No construye funciones |
| **El usuario** | Decide lo que `decisiones.md` deja abierto, escribe su pieza en cada tarea, usa cada hito de verdad y abre o cierra carriles | No tiene que aprobar cada integración |

No existe un agente coordinador. Si alguna vez hace falta uno, es señal de que falta un contrato.

### Trabajo en paralelo: árboles de trabajo de Git

Un **árbol de trabajo** (*worktree*) es una segunda carpeta del mismo repositorio, con otra rama. Permite que varias sesiones trabajen a la vez sin pisarse los archivos.

1. Cada tarea vive en su rama `tarea/<id>-<nombre>` y en su propio árbol de trabajo.
2. Una sesión de Opus 5.5 por árbol de trabajo. La app de escritorio de Claude Code puede crearlos al abrir la sesión.
3. La rama principal siempre pasa `pnpm verify`.
4. **Cuántos carriles a la vez:** el plan permite hasta seis, pero el límite real es el usuario. Se recomienda empezar con **tres** y subir cuando el ritmo sea cómodo. Que algo pueda correr en paralelo no obliga a hacerlo.

### Archivos compartidos

Todo archivo tiene un solo dueño por tarea. Donde hacía falta un archivo común, se eliminó:

| Lo que sería compartido | Cómo se evita |
|---|---|
| El `package.json` de cada paquete | Los crea M0-C1 con todas las subrutas declaradas |
| El registro de lentes y conectores | Lo genera un programa a partir de las carpetas; nadie lo edita |
| Los textos de la interfaz | Un catálogo por área, con su dueño |
| Las rutas de la app | La app las descubre por carpeta |
| El estado del plan | Una nota por tarea en `estado/`; no hay tablero común |
| La bitácora de aprendizaje | Un archivo por tarea en `docs/aprendizaje/` |
| El archivo de bloqueo de dependencias | Nunca se une a mano: se regenera al integrar |
| `decisiones.md` | Solo cambia en la sesión donde el usuario decidió, directo sobre la rama principal |

"Posee" vale mientras la tarea está abierta. Una tarea posterior puede retomar una carpeta de una tarea cerrada; su ficha lo dice ("lo retoma de…").

### Protocolo de traspaso e integración

**Tomar una tarea**

1. Comprobar que sus dependencias tienen nota de traspaso en `estado/` con estado "integrada".
2. Crear `estado/<id>.md` con estado "en curso", en un primer commit de la rama. Si otra sesión ya la tomó, se elige otra.
3. Leer: la ficha, los documentos que cita y las notas de traspaso de sus dependencias.

**Construir**

4. Trabajar solo en los archivos que la ficha posee.
5. Dejar la pieza del usuario como una función vacía marcada `TODO(human)`, con una prueba que la describe. Hay una sola por tarea.
6. Pedir al usuario su pieza. Mientras llega, seguir con el resto.
7. Correr el criterio de la ficha y `pnpm verify`.

**Entregar**

8. Completar `estado/<id>.md` con la **nota de traspaso**:
   - qué se hizo y qué quedó fuera;
   - el resultado del criterio (el comando y su salida resumida);
   - qué descubrió que le sirva a quien venga después;
   - las cuatro pruebas de `principios.md` en una línea cada una, y el peligro que vigiló;
   - los acuerdos que abrió.
9. Estado "lista para revisar".

**Revisar**

10. Otra sesión toma la revisión, en frío, y añade su resultado a la nota. O "sin objeciones" tras recorrer la lista de la definición de terminado, u objeciones concretas con su evidencia.
11. El constructor responde a cada objeción: corrige, o explica. Si no hay acuerdo, las dos posiciones van al usuario como opciones.

**Integrar**

12. Cuando la revisión no deja objeciones y las puertas pasan, cualquier sesión integra la rama: reorganizar sobre la principal, regenerar el archivo de bloqueo si cambió, correr `pnpm verify` y unir. Es mecánico: no se decide nada.
13. Estado "integrada". Se borra el árbol de trabajo.

**La pieza del usuario pendiente.** Si el usuario no puede escribir su pieza a tiempo, la tarea se integra con la prueba de esa pieza marcada como pendiente. `pnpm check:pending` lista las pendientes, y ninguna verificación de hito pasa mientras haya alguna. El usuario también puede **ceder** una pieza ("esta escríbela tú"): queda anotado en `docs/aprendizaje/<id>.md`.

### Acuerdos locales

Un **acuerdo** es la forma de cambiar algo que no es de una sola tarea: un contrato, una dependencia nueva, la propiedad de un archivo o una ficha del plan.

1. Quien lo necesita escribe `acuerdos/<fecha>-<nombre>.md`: qué quiere cambiar, por qué, qué tareas toca (se sabe por el campo "Contratos" de las fichas) y las cuatro pruebas de `principios.md` en una línea cada una.
2. Lo aceptan las sesiones de las tareas tocadas que estén abiertas. Las tareas cerradas las representa el usuario.
3. Si toca una decisión de `decisiones.md` o algo Propuesto o Abierto, decide el usuario.
4. El cambio se integra aparte y antes que el trabajo que lo necesita, con sus archivos dorados y su migración si cambia el formato.

Un acuerdo no pide permiso a una autoridad: avisa a los vecinos. Si nadie más está tocado, basta con escribirlo.

### El papel del usuario

| Momento | Qué hace |
|---|---|
| **Decisiones** | Todo lo que esté Propuesto o Abierto, cada acuerdo que toque una decisión, cada prototipo y los valores por defecto (D10). Siempre con opciones, efectos y una recomendación |
| **Aprender haciendo** | Una pieza de 2 a 10 líneas por tarea: una decisión de diseño, no un relleno. Cada ficha la nombra. Se anota en `docs/aprendizaje/<id>.md` con el concepto y lo que decidió |
| **Sesiones de aprendizaje** | Para no interrumpirse a cada rato, las piezas de un carril se pueden juntar: varias tareas dejan su `TODO(human)` y el usuario las escribe en una sentada, con el agente explicando cada concepto la primera vez |
| **Usar cada hito** | Cada verificación incluye uso real: una fuente suya, una semana de lectura, su propio mundo publicado. Sus notas son la entrada del hito siguiente |
| **Abrir y cerrar carriles** | Decide cuántas sesiones corren a la vez |
| **Muestreo** | Lee entera una tarea por carril y por hito, elegida al azar, para comprobar que las revisiones revisan |

El usuario no es un cuello de botella por diseño: las integraciones no esperan su firma, y su pieza puede quedar pendiente. Lo que sí espera por él son las decisiones, porque son suyas.

## Revisión del plan

Paso 8 del encargo: el plan revisado como lo haría un revisor externo, con las cuatro pruebas y los peligros de `principios.md`, y un premortem.

### Lo que la revisión encontró y se corrigió

| # | Hallazgo | Corrección |
|---|---|---|
| 1 | **M0 no era un esqueleto delgado.** Tenía 23 tareas, entre ellas la sincronización entre almacenes, la carpeta local y el sistema de archivos, que el recorrido de M0 no usa. Era la causa 1 del premortem repetida dentro del plan | Cuatro tareas pasaron a M1 (M1-N3, M1-S1, M1-S3, M1-S5). M0 queda en 19 y usa solo la copia de trabajo y la maleta |
| 2 | **Dos piezas de la arquitectura no tenían tarea:** crear y cortar enlaces (el centro del modelo de datos) y gestionar facetas | Se añadieron M2-A13 y M3-I3 |
| 3 | **Dos choques de propiedad entre tareas paralelas:** los manifiestos de plugins dentro de carpetas de otras tareas, y el `package.json` de la app | Los manifiestos viven en `packages/plugins/src/builtin/`; el `package.json` es de M0-C1 |
| 4 | **Un registro común de lentes** habría sido editado por todas las tareas de lentes a la vez | Se genera a partir de las carpetas |
| 5 | **El usuario como cuello de botella:** 85 piezas de aprendizaje podían detener todos los carriles | La pieza puede quedar pendiente o cederse; las piezas se agrupan en sesiones de aprendizaje |
| 6 | **Contratos equivocados descubiertos tarde** | M0-V1 incluye una revisión de contratos antes de abrir M1 |
| 7 | **Un criterio dependía de un comando que aún no existía** (la matriz de fuentes arranca antes que el andamiaje) | Su criterio usa el programa directamente |
| 8 | **Tres fichas de verificación sin el campo de contratos** | Completadas. Una comprobación automática recorrió las 85 fichas: todas tienen sus ocho campos |

### Las cuatro pruebas, aplicadas al plan y a la organización

| Prueba | Resultado |
|---|---|
| **Tres cuerpos** | Riesgo **canceroso:** que el proceso prolifere. Se limita a tres artefactos: la ficha, la nota de traspaso y el acuerdo. No hay tablero, reuniones ni roles fijos. Riesgo **vacío:** que no haya coordinación. Lo evitan los contratos y las puertas |
| **Dos preguntas** | *Cómo está hecho y qué prejuzga:* supone que el usuario abre sesiones en su equipo con árboles de trabajo, y que hay tiempo para usar cada hito. No supone GitHub: todo corre en local. *Qué pasa de verdad:* se sabrá en M0; por eso M0 es corto y termina revisando contratos y protocolo |
| **Abre o cierra** | Un plan que solo Fable puede cambiar cerraría. Los acuerdos lo abren: cualquier sesión puede proponer partir, unir o cambiar una ficha |
| **Cuatro desvíos** | *Reglas fijas que bloquean:* la propiedad de archivos es rígida, y el acuerdo la mueve. *Organización que endurece:* los roles rotan. *Agujero negro:* las notas de traspaso podrían no leerse; por eso tomar una tarea obliga a leer las de sus dependencias. *Fuga que se vuelve destrucción:* una sesión que se salta el protocolo para ir rápido choca con las puertas, no con una persona |

### Los seis peligros

| Peligro | Cómo se vería en el plan | Qué lo vigila |
|---|---|---|
| Miedo | Copiar un proceso corporativo porque da seguridad | Tres artefactos y nada más |
| Claridad | Revisores convertidos en policías | El revisor objeta con evidencia; el desacuerdo va al usuario como opciones, no como veredicto |
| Poder | Un agente coordinador; Fable como General; el usuario firmando todo | Las sesiones toman, nadie asigna; integrar es mecánico; el plan se cambia por acuerdos |
| Abolición | Rechazar todo proceso y perder el trabajo en choques | Contratos primero y un dueño por archivo |
| Intérprete universal | Una sola sesión que interpreta los principios para todas | Cada ficha cita sus propias líneas y su peligro; cada nota de traspaso aplica las cuatro pruebas con sus palabras |
| Hipnosis | Medir velocidad, contar tareas cerradas, perseguir una cifra | No hay métricas de avance. Un hito se cierra cuando se usa, no cuando se cuenta |

### Premortem del plan: seis meses después, el plan fracasó

| Causa | Probabilidad | Mitigación | Riesgo que queda |
|---|---|---|---|
| Los contratos estaban mal y cada carril los parchó a su modo | Media | M0 los ejercita de extremo a extremo; revisión de contratos en M0-V1; acuerdos con archivos dorados | Un error que solo aparece con uso real en M2 o M3. Costará una migración |
| El usuario no dio abasto y los carriles se enfriaron | Alta | Tres carriles al inicio; pieza pendiente o cedida; sesiones de aprendizaje | El ritmo lo marca una persona. Es correcto: el proyecto es suyo (D02) |
| Las revisiones aprobaban todo: el mismo modelo se revisaba a sí mismo | Media | Revisión en frío, que corre el criterio por su cuenta; muestreo del usuario; las puertas no dependen de opiniones | Errores de diseño que pasan pruebas. Los destapa el uso real de cada hito |
| Las fichas no bastaban para trabajar en frío | Media | Cada ficha cita sus documentos y contratos; las notas de traspaso acumulan lo descubierto | Las fichas de M3 y M4 son menos detalladas que las de M0. Se afinan con un acuerdo al abrir cada hito |
| Una herramienta del stack cambió o no servía | Baja | M0-C1 verifica versiones y licencias antes de instalar; cada elección tiene su ADR con alternativas | Cambiar una pieza cuesta su ADR nuevo y su tarea |
| El plan se volvió sagrado y nadie lo corrigió | Media | Los acuerdos; la lista "lo que la v1 no hace" revisada en cada hito; `estado.md` | Depende de que alguien lo diga. La nota de traspaso lo pregunta siempre: "¿qué de esta ficha estaba mal?" |

### Riesgos residuales

| Riesgo | Mitigación | Quién lo vigila |
|---|---|---|
| El detalle de las fichas baja de M0 a M4 | Al abrir cada hito, la primera sesión revisa sus fichas contra las notas del hito anterior y propone acuerdos | La verificación del hito anterior |
| El archivo de bloqueo de dependencias choca al integrar | Se regenera, nunca se une a mano | Quien integra |
| Los hechos externos cambian (límites de GitHub, CORS de una fuente) | La matriz de fuentes corre cada semana; `evaluacion.md` fecha cada hecho | M1-R4 y cada verificación |
| El código lo escriben sobre todo agentes: el derecho de autor sobre él es incierto (E24) | Las piezas del usuario y sus decisiones quedan documentadas en `docs/aprendizaje/` | El usuario |
| No hay migración de perfil con interfaz, porque solo existe el esquema 1 | El camino de migraciones se prueba en M0-N2. La interfaz se hace con el primer cambio de esquema | Quien proponga ese cambio |
| El recorrido con lector de pantalla es la única comprobación manual | Tiene una lista de comprobación en cada ficha V | El verificador |
| Los nombres de carpetas del perfil van en inglés y el usuario no lo confirmó expresamente (ADR 0004) | Es la primera pregunta de M0-C2 al usuario | M0-C2 |

## Arranque

### Antes de abrir cualquier carril

1. **Hacer el primer commit** (paso 0 del encargo, que quedó pendiente): configurar el nombre y el correo de Git y confirmar los documentos originales, que ya están preparados. Después, un segundo commit con todo lo que escribió Fable.
2. Leer `../evaluacion.md` y este índice. Si algo no convence, se cambia ahora: es más barato que después.
3. Elegir cuántos carriles abrir. Recomendado: los cuatro de abajo no exigen atención a la vez; M0-C1 y M0-C2 son los que más preguntas harán.

### Encargos de las primeras tareas

Cuatro carriles pueden empezar de inmediato y a la vez: ninguno necesita a otro para empezar y ninguno comparte archivos. Cada encargo está listo para pegar en una sesión nueva de Opus 5.5, en su propio árbol de trabajo.

---

**Encargo 1 · M0-C1 · Andamiaje del repositorio**

```
Eres constructor de la tarea M0-C1 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca.

Lee, en este orden: CLAUDE.md; docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"); la ficha M0-C1 en docs/plan/01-m0-esqueleto.md; docs/ingenieria.md completo; docs/arquitectura/README.md (stack aprobado) y docs/arquitectura/adr/0018-repositorio-pruebas-y-herramientas.md.

Tu tarea: dejar el repositorio listo para que muchas tareas trabajen sin pisarse. Antes de instalar nada, verifica la versión vigente y la licencia de cada herramienta del stack y anótalas en docs/dependencias.md.

Posees solo estos archivos: los de la raíz (package.json, pnpm-workspace.yaml, tsconfig.base.json, eslint.config.js, .prettierrc, vitest.workspace.ts, .gitattributes, .gitignore, LICENSE); tools/** salvo tools/source-matrix/, tools/principles/ y tools/perf/; .github/workflows/ci.yml; docs/dependencias.md; y el package.json, tsconfig.json y src/index.ts vacío de cada paquete y app de docs/ingenieria.md, salvo packages/contracts y packages/starter. No toques nada más.

Deja una sola pieza para el usuario, marcada TODO(human): la lista de licencias permitidas en tools/check-licenses/allowed.ts. Pídesela con contexto y sigue con lo demás mientras llega.

Terminado cuando: en un directorio limpio, `pnpm install --frozen-lockfile --ignore-scripts && pnpm verify` pasa; y `pnpm --filter tools test` demuestra que `pnpm lint` falla ante tres casos sembrados (un paquete puro que importa node:fs, un paquete que importa otro sin declararlo, un {@html} fuera del saneador).

Al terminar, escribe la nota de traspaso en docs/plan/estado/M0-C1.md como indica el protocolo. No cambies decisiones.md ni los contratos: si algo estorba, abre un acuerdo en docs/plan/acuerdos/.
```

---

**Encargo 2 · M0-C2 · Los contratos como paquete**

```
Eres constructor de la tarea M0-C2 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca.

Lee, en este orden: CLAUDE.md; docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"); la ficha M0-C2 en docs/plan/01-m0-esqueleto.md; docs/arquitectura/README.md; los ocho archivos de docs/arquitectura/contratos/; y los ADR 0002, 0003 y 0004 de docs/arquitectura/adr/.

Tu tarea: mover los contratos a packages/contracts/src/, escribir un validador Zod por cada tipo que se guarda en disco, generar su JSON Schema y crear los primeros archivos dorados del formato en golden/v1/format/ (uno válido por tipo de nodo, más ejemplos inválidos en golden/v1/format/invalid/).

Antes de escribir los dorados, haz al usuario una pregunta que quedó abierta en el ADR 0004: si los nombres de las carpetas del perfil van en inglés (territory, sediment, world) o en español. Dale las dos opciones con sus efectos y tu recomendación.

Posees solo: packages/contracts/**; golden/v1/format/**; y docs/arquitectura/contratos/, donde al final queda un README.md que apunta al paquete. La tarea M0-C1 corre a la vez y crea la raíz del repositorio: no toques sus archivos. Mientras no esté integrada, instala y prueba dentro de tu paquete.

No cambies ningún contrato. Si al escribir un validador descubres que un tipo está mal, abre un acuerdo en docs/plan/acuerdos/.

Deja una sola pieza para el usuario, marcada TODO(human): un dorado escrito a mano, golden/v1/format/quote-ejemplo.md, una cita de algo que le importe, con sus metadatos y su ancla.

Terminado cuando: `pnpm --filter @rz/contracts test` valida cada dorado contra su esquema y rechaza los inválidos; packages/contracts/schema/*.json se regenera sin diferencias; y una prueba demuestra que alterar un dorado sin subir SCHEMA_VERSION hace fallar la comprobación de contratos.

Al terminar, escribe la nota de traspaso en docs/plan/estado/M0-C2.md como indica el protocolo.
```

---

**Encargo 3 · M0-C4 · Datos de fábrica**

```
Eres constructor de la tarea M0-C4 del proyecto de esta carpeta. Trabaja en español; los identificadores de código y las claves de datos van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca.

Lee, en este orden: CLAUDE.md; docs/principios.md; docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"); la ficha M0-C4 en docs/plan/01-m0-esqueleto.md; docs/arquitectura/contratos/datos.ts, feed.ts, recoleccion.ts y mundo.ts; el ADR 0004; y la sección "Modelo de datos" de docs/referencias/especificacion-rizomatica.md (de ahí salen los doce tipos de enlace).

Tu tarea: escribir los archivos con que nace un perfil, como datos que la persona puede editar o reemplazar (D71): el vocabulario local, doce tipos de enlace con sus textos en español e inglés, tres recetas de ejemplo (ninguna marcada como "por defecto"), una plantilla de mundo sin JavaScript llamada "hoja", listas de palabras vacías en español e inglés, la plantilla de AGENTS.md del perfil y un primer paquete de fuentes del afuera con cada fuente marcada como "sin verificar".

Posees solo packages/starter/**, salvo packages/starter/workflows/ y las plantillas distintas de "hoja". No toques nada más.

Deja una sola pieza para el usuario, marcada TODO(human): que añada un tipo de enlace propio a link-types.json y escriba el texto inverso de tres de los doce.

Terminado cuando: `pnpm --filter @rz/starter test` valida cada archivo contra su esquema de @rz/contracts y confirma que ninguna receta se marca como "por defecto". Ese paquete lo crea la tarea M0-C2, que corre a la vez: hasta que esté integrada, deja las pruebas escritas y anota en tu traspaso que el criterio espera a M0-C2.

Al terminar, escribe la nota de traspaso en docs/plan/estado/M0-C4.md. En ella aplica las cuatro pruebas de docs/principios.md a los datos que escribiste: en especial, si alguno puede volverse canon (peligro Poder).
```

---

**Encargo 4 · M1-R4 · Matriz de fuentes**

```
Eres constructor de la tarea M1-R4 del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí es CORS: explícalo con un ejemplo antes de escribir código.

Lee, en este orden: CLAUDE.md; docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"); la ficha M1-R4 en docs/plan/02-m1-lector.md; el hallazgo E01 y la sección "Fuentes" de docs/evaluacion.md; el ADR 0007; y el tipo SourceMatrixEntry en docs/arquitectura/contratos/recoleccion.ts.

Tu tarea: un programa independiente que compruebe con hechos qué transporte sirve para cada tipo de fuente. Para cada una, pide una dirección de ejemplo de dos maneras: desde una página web (con Playwright, para ver si el navegador lo permite) y desde Node (como lo haría el recolector). Anota el resultado, el tiempo y si la fuente pide llave o cuenta. La columna de la extensión queda "sin probar" por ahora.

Fuentes mínimas: un blog con RSS, un canal de YouTube, un subreddit, un perfil de Mastodon, la búsqueda de Bluesky, Hacker News, arXiv, Wikipedia, y las del paquete de fuentes del afuera si ya existe packages/starter/.

Posees solo tools/source-matrix/** y docs/fuentes.md. Este programa no depende del resto del repositorio: lleva su propio package.json dentro de tools/source-matrix/.

Deja una sola pieza para el usuario, marcada TODO(human): la función que clasifica una respuesta fallida como cors, blocked u otra. Pídele además tres fuentes suyas para añadir a la lista.

Terminado cuando: `node tools/source-matrix/run.mjs` escribe docs/fuentes.md con una fila por fuente y por transporte, con fecha. No "arregles" una fuente que falla: que falle es el resultado.

Al terminar, escribe la nota de traspaso en docs/plan/estado/M1-R4.md. Incluye qué hechos de docs/evaluacion.md confirmaste y cuáles resultaron distintos: si alguno cambia, dilo al usuario, porque puede tocar una decisión.
```

---

### Dos carriles más que pueden empezar ya (consolidación)

No dependen de código. Sus fichas están en `09-consolidacion.md`.

---

**Encargo 5 · M0-U2 · Guion de pruebas con personas**

```
Eres constructor de la tarea M0-U2 del proyecto de esta carpeta. Trabaja en español. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca.

Lee, en este orden: CLAUDE.md; docs/principios.md; docs/consolidacion.md (secciones 1, 4 y 5); docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"); y la ficha M0-U2 en docs/plan/09-consolidacion.md.

Tu tarea: escribir el método para probar la herramienta con cinco personas que no programan: cómo invitarlas, tres tareas por hito, qué se observa, qué no se dice mientras prueban y cómo se anota. No se graba ni se guarda nada que identifique a quien prueba.

Posees solo docs/uso/**. No toques nada más.

Deja una sola pieza para el usuario, marcada TODO(human) en docs/uso/guion.md: las tres tareas de M0, escritas con sus palabras y sin nombrar ninguna pieza de la interfaz.

Terminado cuando: existe docs/uso/guion.md con las tres tareas de M0 y una hoja de observación, y el usuario lo ensayó con una persona sobre un prototipo en papel.

Al terminar, escribe la nota de traspaso en docs/plan/estado/M0-U2.md, con la prueba de la persona que no programa y la línea "cómo se abusa de esto".
```

---

**Encargo 6 · M0-SG1 · Modelo de amenazas vivo**

```
Eres constructor de la tarea M0-SG1 del proyecto de esta carpeta. Trabaja en español. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca. El primero aquí es STRIDE: explícalo con un ejemplo de este proyecto antes de empezar.

Lee, en este orden: CLAUDE.md; docs/arquitectura/README.md; docs/arquitectura/01-contexto-y-componentes.md; docs/arquitectura/02-flujos.md; docs/arquitectura/03-amenazas.md; el ADR 0026; la sección 6 de docs/consolidacion.md; docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"); y la ficha M0-SG1 en docs/plan/09-consolidacion.md.

Tu tarea: dibujar el modelo de amenazas con OWASP Threat Dragon a partir de la arquitectura, recorrer cada componente y cada flecha con las seis preguntas de STRIDE, y dejar una plantilla de "casos de abuso" para las fichas.

Posees solo docs/seguridad/**, salvo privacidad.md y revision-externa.md. Si el recorrido encuentra una amenaza que no está en docs/arquitectura/03-amenazas.md, no edites ese archivo: abre un acuerdo en docs/plan/acuerdos/.

Deja una sola pieza para el usuario, marcada TODO(human): que recorra él mismo un componente, la puerta, con las seis preguntas, y escriba lo que encuentra antes de leer lo tuyo.

Terminado cuando: docs/seguridad/modelo.json abre en Threat Dragon y cubre cada componente y cada flujo; cada una de las 27 amenazas de 03-amenazas.md está en el modelo; y las que encontraste de más están en un acuerdo.

Al terminar, escribe la nota de traspaso en docs/plan/estado/M0-SG1.md. El criterio de tu trabajo es encontrar, no tranquilizar.
```

---

### Lo que sigue al arranque

Cuando M0-C1 y M0-C2 estén integradas, se abren M0-C3, M0-K1 y M0-U1. Con M0-C3 integrada se abren a la vez las tareas de la primera ola de M0 (M0-N1, S2, S4, I2, F1, R1 y M0-SF1) y M0-A1. Cada sesión nueva recibe este encargo, cambiando el identificador:

```
Eres constructor de la tarea <ID> del proyecto de esta carpeta. Trabaja en español; los identificadores de código van en inglés. El usuario aprende construyendo: explica cada concepto nuevo la primera vez que aparezca.

Lee CLAUDE.md, docs/plan/00-indice.md (secciones "Cómo se trabaja" y "Protocolo de traspaso e integración"), tu ficha en docs/plan/, los documentos y contratos que la ficha cita, y las notas de traspaso de tus dependencias en docs/plan/estado/.

Sigue el protocolo: toma la tarea, trabaja solo en los archivos que la ficha posee, deja la pieza del usuario marcada TODO(human), corre el criterio de la ficha y `pnpm verify`, y escribe tu nota de traspaso. Si un contrato, una dependencia o la propia ficha estorban, abre un acuerdo: no los cambies por tu cuenta.
```

Y para revisar:

```
Eres revisor de la tarea <ID>. Revisa en frío: lee solo su ficha en docs/plan/, los documentos que cita, docs/ingenieria.md (definición de terminado) y la diferencia de la rama tarea/<ID>. Corre tú mismo el criterio de la ficha y `pnpm verify`. Aplica las cuatro pruebas de docs/principios.md y escribe tu resultado en docs/plan/estado/<ID>.md: "sin objeciones", u objeciones concretas con su evidencia. No reescribas el trabajo. Si no hay acuerdo con el constructor, escribe las dos posiciones como opciones para el usuario.
```
