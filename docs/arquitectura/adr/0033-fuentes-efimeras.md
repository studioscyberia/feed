# ADR 0033: Fuentes efímeras: el inicio de una plataforma se lee como una foto que se olvida

- **Estado:** Propuesto (2026-12-15). El encargo lo hizo el usuario: usar como fuente el inicio de YouTube o de Instagram, que cambia siempre; que en cada actualización el Feed lea lo que aparezca, filtre lo nuevo según su configuración y lo muestre, y que él guarde lo que le sirve mientras lo demás «se va en un olvido». El diseño lo propone Claude; el choque con D50 (más abajo) lo resolvió el usuario el 15 de diciembre de 2026 con una tarjeta de decisión: lectura activa solo con su gesto.
- **Decisiones:** D124. Se apoya en D60 y D110 (sedimento que caduca, plazo de la persona), D66/D117/D119 (extensión y lectura con el navegador), D38 (contra la hipnosis) y D69 (nada se calcula sobre la persona).
- **Contrato:** `SourceNode` gana el campo opcional `ephemeral` (`EphemeralPolicy`); `SourceState` gana `lastRead`; `RunReport` gana `forgotten` y, por fuente, `filtered`, `known` y `waitMinutes`; el recolector acepta `scheduled` y salta `manual-only`. Todo aditivo: una fuente sin `ephemeral` se comporta exactamente como antes (hay una prueba que lo fija).

## Contexto

Todo lo que el Feed lee hoy **crece**: un blog publica una entrada y ahí queda. El inicio de YouTube o de Instagram no es así: es la foto de un instante, armada por la plataforma para esa persona y esa hora, y la próxima vez será otra. Tratarla como un blog trae cuatro problemas, y cada uno tiene su pieza aquí.

1. **No es la misma entrada.** El mismo vídeo llega en una lectura con `&pp=…` y en la siguiente con otro `pp`. Para el Feed son dos entradas, y todo lo que repite el inicio vuelve como «nuevo».
2. **Treinta días es demasiado.** El plazo de fábrica del sedimento (D110) está pensado para blogs. Una foto del inicio de ayer ya no sirve.
3. **Lo que la persona no quiere no debería ni entrar.** El inicio mezcla lo que sirve con lo que engancha.
4. **Es el terreno del efecto hipnótico.** Jalar a ver qué sale, un flujo que nunca acaba y un orden que decide un algoritmo ajeno son exactamente lo que `principios.md` (peligro «Hipnosis», línea 5) quiere evitar.

### Conceptos nuevos, con su efecto práctico

- **Identidad estable.** La dirección de una entrada sin el ruido de seguimiento (`pp`, `si`, `igsh`, `utm_…`). Es lo que el Feed usa para reconocer «esto ya lo vi». *Efecto:* lo que sigue en el inicio no vuelve como nuevo, y lo que retuviste no reaparece.
- **Efímera.** Una fuente que la persona marca así. *Efecto:* se lee solo cuando ella lo pide, se filtra al entrar y lo no retenido se olvida pronto.
- **Olvido.** Borrar la copia del sedimento. *Efecto:* lo que retuviste es un nodo de tu territorio y no se toca; lo demás se va. Antes de borrarse, deja de verse.
- **Retener.** Sin cambios: el gesto de siempre (`retainItem`) pasa una entrada al territorio con su enlace. Es el único camino para que algo de una fuente efímera dure.

## Decisión

Una fuente es efímera cuando su ficha trae `ephemeral`. Lo fija la persona, fuente por fuente, en el botón «Efímera…» de «Mis fuentes». Son cinco reglas.

**1. Se lee cuando la persona lo pide.**
- El recolector salta las fuentes efímeras si lo pide un programa (`scheduled`), con `skipped: 'manual-only'`. Hoy no hay recolector programado; la regla queda escrita para cuando exista.
- Entre dos lecturas buenas hay un **freno** (`minGapMinutes`, 30 de fábrica, 0 lo quita). Se cuenta desde la última lectura que salió bien; un intento fallido no bloquea el siguiente. Pedir antes de tiempo no abre ninguna página y dice cuántos minutos faltan.

**2. Se reconoce lo ya visto.**
- Cada entrada se guarda con su dirección estable y la clave que sale de ella (`stableUrl`, `withStableIdentity` en `src/collector/ephemeral.ts`).
- De YouTube cuenta solo el vídeo (`v`) o la lista (`list`); de Instagram, la ruta. En cualquier otro sitio se quita solo el ruido de seguimiento y el ancla: no se adivina qué parámetro importa.
- La lista de claves vistas (`SourceState.seen`, tope de 2000) **sobrevive al olvido**: lo que se olvidó no vuelve como nuevo mientras siga en esa lista. Sin eso, un vídeo que lleva una semana en el inicio reaparecería cada día.
- Al hacer efímera una fuente que ya había traído cosas (lo normal: se agrega y luego se ajusta), lo que ya tenía pasa a la identidad estable (`adoptStableIdentity`). Si no, la lectura siguiente lo duplicaría. Esto lo encontró la prueba en un navegador real, no las pruebas unitarias.
- Una entrada retenida antes de que la fuente fuera efímera, con el enlace de entonces, también se reconoce.

**3. Se filtra al entrar.**
- `exclude`: se deja fuera lo que mencione alguna de esas palabras en el título, el resumen o el autor. `include` (opcional): solo entra lo que mencione alguna.
- Una palabra vale **entera** («arte» no deja fuera «partes»); con `*` al final vale como comienzo («reaccion*»). Sin tildes ni mayúsculas; la eñe cuenta como letra aparte. Se prefiere dejar pasar de más a esconder lo que nadie pidió esconder.
- Lo que se deja fuera no se guarda **ni se anota como visto**: un filtro es provisional (`principios.md`, p. 15). Si la persona quita la palabra, esas entradas pueden volver en la lectura siguiente.
- Cada lectura anota qué pasó (`SourceState.lastRead`): cuántas entradas vio, cuántas ya conocía, cuántas dejó fuera **y qué palabra las dejó fuera**, y cuántas son nuevas. La pantalla lo muestra. Un filtro que no se puede revisar es un algoritmo oculto (línea 4).
- Cambiar un filtro actúa también sobre lo que ya había entrado (se oculta al instante y se borra al guardar). La vista previa dice cuántas se irían **antes** de guardar (D110, D39).

**4. Lo que no se retiene se olvida.**
- Por plazo: `forgetAfterHours` (24 de fábrica; de 1 hora a 30 días), contado desde que el Feed leyó la entrada.
- O, si la persona lo pide (`replaceOnRead`), en cuanto llega una lectura buena más nueva: «siempre es el inicio de ahora».
- Una lectura que **falla** (la extensión no contesta, un muro de inicio de sesión) no olvida nada: no actualiza `lastOk`, y el plazo no se acelera.
- Lo olvidado deja de verse enseguida (`livePool` filtra al armar la lista y la edición) y se borra de verdad en la lectura siguiente o al guardar los ajustes (`forgetEphemeral`). Líneas dañadas no se tocan.
- Qué se olvida y cuándo es la **pieza del usuario**: `isForgotten`.

**5. Cada freno contra el efecto hipnótico es un ajuste de la persona, no una prohibición.** Igual que el modo «sin fin» de D109: de fábrica protege, y la persona puede soltarlo sabiendo qué suelta.

### Los frenos contra el efecto hipnótico

| Lo que engancha en la plataforma | Qué pasa aquí |
|---|---|
| Jalar para ver qué sale (recompensa variable) | Solo con el gesto de la persona; freno de 30 min entre lecturas buenas; ningún programa la lee |
| Desplazamiento sin fin | Una lectura es **una pantalla** (la primera, ADR 0031), no un recorrido; la lista dice «aquí termina» y nada se carga solo |
| Un algoritmo ajeno decide el orden | El Feed **no conserva el orden de la plataforma**: la entrada no guarda su puesto (`SedimentItem` no tiene posición) y dentro de una lectura se ordena por clave. Lo fija una prueba. Es un efecto del orden por fecha de lectura y desempate por clave, no una regla escrita: si se agrega un campo de fecha a la receta, manda la fecha |
| Cifras que empujan (vistas, «me gusta») | Una receta solo lee título, enlace, imagen, fecha y resumen: no hay dónde meter una cifra |
| Urgencia («se acaba en 3 h») | Plazo largo de fábrica, dicho una vez por fuente; **sin cuenta regresiva por entrada ni insignia de «N nuevos»** |
| Reproducción automática, notificaciones | No existen (D38) |
| El eco: ver solo lo que ya conoces | «Dejar entrar solo» avisa de ese riesgo en la propia pantalla, y los filtros **no alimentan ningún perfil**: no se aprende nada de la persona (D82) |

### Cómo se usa con YouTube o Instagram

1. Abrir el inicio en el navegador, pulsar el icono de la extensión de **recetas** y señalar una tarjeta (ADR 0030). Sirve para YouTube, que usa etiquetas con nombre propio (`ytd-rich-item-renderer`). La receta lleva `"lectura": "navegador"` (ADR 0031) porque la página se pinta con JavaScript y la persona tiene que haber iniciado sesión.
2. En la receta, el nombre del canal puede ir en el campo `resumen`: así «dejar fuera» sirve para canales, porque la receta aún no tiene un campo de autor.
3. En «Mis fuentes», pulsar «Efímera…», activarla y escribir las palabras que se quieren dejar fuera.
4. Pulsar «Actualizar todas» cuando se quiera mirar. Retener lo que sirva.

## Lo que esto no arregla (riesgos)

- **Las reglas de uso.** YouTube e Instagram prohíben en sus condiciones el acceso automatizado fuera de sus herramientas oficiales. La lectura sale del navegador real de la persona y con su sesión, una sola pantalla, solo cuando pulsa y con freno: eso baja la huella pero **no vuelve permitido lo que no lo es**. Si la plataforma lo detecta, quien se arriesga es la cuenta de la persona. La pantalla de ajustes lo dice cuando la fuente se lee con el navegador. Hay caminos oficiales y estables para parte de esto: YouTube publica un feed RSS por canal (capa 1, que ya funciona); Instagram no tiene equivalente.
- **Choque con D50 (Decidido), resuelto.** D50 y A12 dicen que la captura de plataformas cerradas es un plugin aparte y **pasivo** (el usuario navega y la extensión captura), y que el agente activo queda para una fase posterior. Leer el inicio de YouTube al pulsar «Actualizar» es lectura **activa**, con D119 (Propuesto). El usuario eligió, con la tarjeta de decisión del 15 de diciembre de 2026, **la lectura activa solo con su gesto**, sabiendo que va contra las reglas de uso de las plataformas y que el riesgo es de su cuenta. D50 queda precisado en D124: lectura activa del inicio de una plataforma, solo con el gesto de la persona y nunca programada. Las otras dos salidas que se le ofrecieron (captura pasiva con envío repetido desde la extensión; solo suscripciones por RSS) no se construyeron.
- **El Feed no puede probar que el inicio se leyó entero.** El navegador pinta por tandas y la espera de «terminó de pintarse» es una heurística (ADR 0031); un muro de cookies o de inicio de sesión se lee tal cual y falla con «la receta no encontró entradas», sin olvidar nada.
- **Instagram.** Su marcado usa clases ofuscadas y las tarjetas no traen título; una receta tendría que apoyarse en la estructura (`article`, enlaces `/p/…` y `/reel/…`) y quizá en el texto alternativo de la imagen. No se probó.
- **Los selectores se rompen.** Si la plataforma cambia su marcado, la receta deja de encontrar entradas: falla con un mensaje y conserva lo ya leído. Hay que volver a señalar una tarjeta.

## Opciones descartadas

- **Olvidar «al pasar»** (lo que sales de ver al bajar). Exigiría medir qué entró en pantalla y cuánto tiempo, es decir, vigilar la atención de la persona: choca con la línea 4 y 5. Se descartó antes de construir.
- **Que lo no retenido se vaya siempre al llegar la lectura siguiente.** Crea urgencia («si no lo retengo ahora se pierde»), que es lo que la línea 5 rechaza. Queda como ajuste (`replaceOnRead`), no como regla.
- **Filtrar al mostrar, no al entrar.** Dejaría guardado lo que la persona no quiere. Filtrar al entrar es más coherente con el olvido; el costo es que cambiar un filtro actúa también sobre lo guardado (por eso hay vista previa).
- **Quitar el ruido de las direcciones en todas las fuentes.** Cambiaría las claves de lo que ya está guardado y lo duplicaría. Solo vale para las efímeras.
- **Un campo `autor` en la receta.** Es la forma limpia de filtrar por canal, pero toca el formato de la receta (4 KB, validación, las dos extensiones). Queda como siguiente paso.
- **Una lectura programada «para tenerlo listo».** Es la fuente más fácil de abuso y de hábito. No se construye.

## Límites conocidos

- **No se probó contra YouTube ni contra Instagram.** Este entorno no llega a ellos y la lectura necesita la sesión de la persona. Las pruebas usan un inicio **de mentira con la forma que tiene el de YouTube**, escrito de memoria: prueban la mecánica, **no** que los selectores sirvan en el sitio real.
- Qué sí se verificó: 55 pruebas nuevas (identidad, filtros, ritmo, olvido, migración, orden, lectura por el navegador simulado) y una prueba en Chromium real de la pantalla (escritorio y móvil) con un recolector de mentira que sirve un inicio distinto en cada lectura. No se probó con la extensión cargada ni en Firefox ni en Windows.
- La capa 6 **no llega a la app de escritorio** (D123): para leer el inicio con el navegador hace falta la versión web (`pnpm start`) con la extensión de recetas. Las fuentes efímeras sin navegador (un feed, una página que se sirve completa) funcionan igual en escritorio.
- Los límites del sedimento no cambian: una fuente efímera es una fuente más para el tope de la corrida (D113) y para el presupuesto de peticiones.
- La lista de claves vistas tiene tope (2000): una entrada que sale de esa lista y sigue en el inicio puede volver como nueva. Con unas 30 entradas nuevas por lectura, son semanas.
- La vista previa cuenta lo que hay **ahora**; no predice lo que traerá la próxima lectura.

## Pruebas de principios.md

- **Tres cuerpos:** lleno (el inicio de una plataforma pasa por la casa de la persona, filtrado y con olvido; no canceroso: una lectura = una pantalla, freno entre lecturas, 50 entradas por lectura como máximo en una receta, plazo de olvido y tope de 30 días); no vacío (lo retenido no se toca; una lectura fallida no borra).
- **Dos preguntas:** cómo está hecho (el olvido y los filtros son reglas fijas de palabras, sin IA ni aprendizaje: prejuzgan que lo que la persona quiere dejar fuera se dice con palabras) y qué pasa de verdad (la prueba en el navegador mostró un error real: la fuente que se hacía efímera después de leerse duplicaba su sedimento; se corrigió con `adoptStableIdentity`).
- **Abre o cierra:** abre (una fuente que no se podía seguir sin volverse archivo); cierra en un punto, «dejar entrar solo», que puede encerrar en eco: por eso está apartado, avisa y no aprende.
- **Cuatro desvíos:** (a) *reglas fijas que bloquean*: las palabras lo son; se mitigan con que cada una se cuenta y se explica, el filtro es provisional (no se anota como visto) y la persona lo edita con vista previa; (b) *organización que endurece*: no, los ajustes son por fuente y se apagan con un clic; (c) *agujero negro*: no, lo retenido sale como cualquier nodo; (d) *fuga en destrucción*: olvidar es destruir. Se acota con un plazo visible, con vista previa antes de cambiarlo, con ocultar antes de borrar y con retener siempre a mano.
- **Líneas:** 4 (memoria corta: el olvido forma parte del proceso, y es visible y revisable), 5 (sin urgencia, sin cifras, sin recompensa variable) y 3 (todo es un archivo de la persona). **Peligros que vigila:** Hipnosis (la tabla de arriba), Abolición (olvidar lo valioso: se retiene con un gesto y el plazo es largo de fábrica) e Intérprete universal (los filtros no se guardan como rasgo de la persona).
- **Salvaguardas:** 1 (salida: lo retenido es un nodo; todo exportable) y 3 (seguridad y piso legal: **el usuario aceptó el riesgo de las reglas de uso con la tarjeta del 15 de diciembre**, ver arriba).

## Pieza del usuario

`isForgotten` en `src/collector/ephemeral.ts` (pieza 28 de `docs/aprendizaje/pendientes.md`): cuándo se olvida una entrada que no retuviste. La versión que funciona usa el plazo y, si la fuente lo pide, la lectura nueva; tú decides si el plazo cuenta desde que la leyó el Feed o desde que la publicó la plataforma, si debe haber un mínimo aunque llegue una lectura nueva, y si abrirla cambia algo.
