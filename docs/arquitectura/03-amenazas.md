# Modelo de amenazas

Qué se protege, de quién y cómo. Se revisa al cerrar cada hito y antes de abrir la fase de red.

## Qué se protege

| ID | Activo | Por qué importa |
|---|---|---|
| A1 | La semilla y las llaves de faceta | Con ellas se actúa como el mundo de la persona |
| A2 | Los secretos: tokens de almacenes y claves de IA | Dan acceso a espejos y cuestan dinero |
| A3 | El territorio privado y los actos | Es la vida intelectual de la persona |
| A4 | La integridad del perfil | Que nadie cambie recetas, fuentes o nodos sin que se note |
| A5 | La identidad pública | Que nadie publique en nombre de una faceta |
| A6 | La disponibilidad | Que el perfil se pueda abrir y usar |
| A7 | Lo que la persona lee | Qué fuentes sigue y cuándo |

## De quién

| ID | Actor | Qué puede hacer |
|---|---|---|
| T1 | Contenido de la web: un artículo, un feed, otro mundo | Traer HTML o texto hostil |
| T2 | Código del mundo: escrito por IA, por una plantilla ajena o copiado | Ejecutar JavaScript dentro de la caja |
| T3 | Un plugin o conector | Ejecutar código con los permisos concedidos |
| T4 | Un proveedor: GitHub, el hosting, el servicio de IA | Leer lo que se le entrega; cortar el servicio |
| T5 | Quien encuentra o roba la USB o la maleta | Leer el soporte; intentar adivinar la frase |
| T6 | Un equipo ajeno o comprometido | Ver todo lo que pasa mientras la persona está dentro |
| T7 | La cadena de suministro: una dependencia, o los mantenedores del proyecto | Introducir código en la app |
| T8 | Otra persona en la red cero | Publicar datos firmados diseñados para dañar o engañar |
| T9 | Una plataforma cerrada | Suspender la cuenta de la persona por la captura |

## Amenazas y mitigaciones

| # | Amenaza | Actor | Activo | Mitigación | Riesgo que queda |
|---|---|---|---|---|---|
| 1 | Un feed trae HTML con código que se ejecuta en la app | T1 | A1–A4 | El contenido se guarda como texto y Markdown. Al mostrar se sanea con una lista de etiquetas permitidas. La app tiene una política de contenido estricta: solo sus propios scripts, sin código en línea. Ningún contenido se inserta como HTML sin sanear | Un fallo del saneador. Lo acota la política de contenido |
| 2 | Un texto leído por la IA le da órdenes | T1 | A4 | La IA no escribe: propone (D47). El material va marcado como no confiable. La respuesta tiene forma fija y se valida. Recetas, fuentes, llaves y código del mundo siempre piden aprobación | Una sugerencia engañosa que la persona acepta |
| 3 | El código del mundo saca datos | T2 | A3 | Barrera 1: el mundo solo recibe la vista pública (D64). Barrera 2: caja aislada sin acceso al origen de la app y sin red | Lo que saque ya era público |
| 4 | El código del mundo publicado lee el almacenamiento de la app por compartir dirección | T2 | A1–A3 | Barrera 3: la carpeta pública no sirve el código del mundo como página; una cáscara lo carga como dato dentro de una caja aislada (ADR 0011). Se recomienda además una dirección distinta | Un error en la cáscara. Lo cubren pruebas de extremo a extremo |
| 5 | Un plugin excede lo que declaró | T3 | A2–A4 | Recibe un transporte y un almacén ya recortados a sus permisos. Nunca recibe el firmante. Si cambia su hash, vuelve a pedir permiso. En la v1 solo hay módulos de fábrica | Código malicioso dentro de un módulo de fábrica: ver 9 |
| 6 | El espejo lee lo privado | T4 | A3 | La persona elige qué va a cada espejo (`MirrorScope`). Un espejo puede recibir una maleta sellada. El llavero viaja cifrado | Un espejo sin sellar con alcance "todo" expone el territorio al proveedor. Es una elección visible |
| 7 | Se pierde o roban la USB | T5 | A1–A3 | La semilla y los secretos van cifrados con una función lenta (scrypt). El resto es legible salvo que la maleta esté sellada | Una frase débil se puede adivinar. Lo privado sin sellar se lee. La app lo dice al crear el perfil |
| 8 | Un equipo ajeno registra la frase o copia el perfil | T6 | A1–A3 | El modo "equipo ajeno" no deja rastro al cerrar. La app avisa de que ningún programa protege de un equipo comprometido | Total mientras dure la sesión. Tras usar un equipo dudoso conviene retirar la faceta y crear otra |
| 9 | Una dependencia o una versión del proyecto trae código malicioso | T7 | Todos | Cada persona despliega su copia con versión fijada (D63). Pocas dependencias, versiones exactas, instalación sin scripts, revisión de cada alta. La actualización muestra los cambios y se puede revertir. La app no carga nada de terceros | Una dependencia comprometida antes de fijarla. Lo reduce el número pequeño de dependencias |
| 10 | Alguien publica en nombre de una faceta | T5, T8 | A5 | Cada nodo público va firmado. El documento de identidad del mundo lista las llaves vigentes y retiradas | Si roban la semilla, el atacante firma como la persona hasta que ella retire la faceta. En la red cero, el desempate es la dirección del mundo |
| 11 | Otro mundo publica nodos enormes, mal formados o con HTML hostil | T8 | A4, A6 | Límites de tamaño y cantidad por lectura. Validación de esquema. Mismo saneado que cualquier contenido. Lo ajeno entra como sedimento | Ruido. La persona deja de seguirlo |
| 12 | Una fuente rastrea a la persona con imágenes | T1 | A7 | Las imágenes remotas se piden sin referente y solo al acercarse a la vista. Un ajuste permite no cargarlas | El servidor de la imagen ve la dirección IP y la hora. Sin un intermediario no se evita |
| 13 | El proveedor de IA ve lo que se le envía | T4 | A3 | La persona elige el modelo, puede usar uno local y ve qué material sale en cada petición | Lo enviado a un servicio remoto queda bajo sus términos |
| 14 | El navegador borra la copia de trabajo | — | A6 | Indicador de resguardo permanente. Se pide almacenamiento persistente. Guardar en el origen es el gesto normal al cerrar | Lo no guardado desde el último resguardo |
| 15 | Un token de GitHub se filtra | T1, T7 | A2 | Vive cifrado en el llavero. Tiene permisos mínimos: solo los repositorios del espejo y del mundo. No va a ningún espejo sin sellar ni a las tareas programadas, que usan su propio permiso | Acceso a esos repositorios hasta que se revoque |
| 16 | La tarea programada corre código alterado | T7 | A4 | Fija la versión del recolector por hash. No tiene la llave: solo puede añadir sedimento. El sedimento no se firma ni se publica | Sedimento falso. Se ve en el feed con su procedencia |
| 17 | La extensión recibe órdenes de una página cualquiera | T1 | A7 | Solo acepta mensajes de la dirección de la instancia de la persona. Sus permisos de red se limitan a las fuentes agregadas | Una instancia comprometida podría usarla como transporte |
| 18 | La plataforma suspende la cuenta por la captura | T9 | — | La pieza de núcleo no captura plataformas cerradas (D66). Primero van las exportaciones oficiales | El plugin aparte avisa del riesgo; lo asume quien lo instala |
| 19 | Una cita pública infringe derechos o expone a un tercero | — | Legal | Cita por referencia. El publicador bloquea medios ajenos. El mundo ofrece contacto para retiros (D45) | Fragmentos que excedan el uso honrado. Es criterio de la persona |
| 20 | Dos sesiones escriben el mismo perfil | — | A4 | La sincronización nunca descarta una versión: guarda ambas y avisa | Trabajo manual para unir |

## Amenazas añadidas en la consolidación

De `../consolidacion.md`, sección 6, y del ADR 0026. Aparecen porque el proyecto es ahora para todo el mundo (D84) y gana entradas nuevas: perfiles hechos fuera, puertas ajenas y sobres.

| # | Amenaza | Actor | Activo | Mitigación | Riesgo que queda |
|---|---|---|---|---|---|
| 21 | **Perfil hostil.** Alguien, o una IA, entrega una maleta o un "mundo en un texto" preparado para dañar: rutas que salen de la carpeta, archivos que se expanden sin fin, un llavero o permisos plantados | T1, T8 | A3, A4, A6 | Revisión de entrada (ADR 0022): no ejecuta nada; límites de tamaño y de número de archivos; rutas comprobadas; el llavero, los permisos y los espejos ajenos se dejan fuera; el mundo solo corre en la caja aislada | Un fallo en un lector de archivos. Lo cubren las pruebas con entradas hostiles |
| 22 | **Puerta falsa.** Una copia de la app que roba la frase | T7 | A1 | Cada puerta muestra la huella de su versión, comparable con la de varios firmantes (ADR 0021). La puerta de archivo único viaja con el perfil. La interfaz recomienda una puerta propia | Quien no compara la huella. Es el riesgo principal de las puertas comunitarias y se dice en pantalla |
| 23 | **Sobre hostil.** Trae HTML dañino, suplanta a alguien o es correo no deseado | T1, T8 | A4, A5 | No hay bandeja automática. Verificación de pruebas; sin firma válida se muestra como anónimo. Mismo saneado y mismos límites que todo contenido ajeno. Entra como sedimento | Un sobre engañoso que la persona acepta |
| 24 | **La hoja de rescate.** Quien la encuentra tiene la semilla | T5 | A1 | La hoja lo dice en grande. No se guarda en ningún archivo ni queda en caché. Opción de protegerla con la frase | Papel mal guardado |
| 25 | **El registro de salidas.** Revela qué lee la persona a quien tenga su equipo | T5, T6 | A7 | Solo guarda servidor y propósito, nunca direcciones completas ni contenido. Vive en `.rz/`, no viaja, y se borra en "equipo ajeno" | Quien tenga el equipo propio desbloqueado |
| 26 | **Correlación de facetas.** Dos facetas publicadas con la misma plantilla, a la misma hora o en el mismo hosting | T4, T8 | A5 | Recorrido de privacidad antes de M3 (M2-SG3). La app avisa, al publicar una segunda faceta, de lo que la delata | Las facetas separan contextos; no dan anonimato |
| 27 | **Kit falso.** Un texto que se hace pasar por el kit y pide a la persona su frase o datos privados | T1 | A1, A3 | El kit verdadero dice que ninguna IA necesita la frase. La llave nace en la puerta, después de la revisión de entrada | Ingeniería social fuera del alcance de la app |

## Amenazas añadidas con el giro del territorio

Del 16 de noviembre de 2026 (`../territorio.md`, ADR 0027). Aparecen porque el mundo ya no nace en la app: lo escribe una IA o un tercero, trae fotos de la persona y puede mostrar ofertas.

| # | Amenaza | Actor | Activo | Mitigación | Riesgo que queda |
|---|---|---|---|---|---|
| 28 | **Un mundo que llama a casa.** El código pide imágenes o medios a un servidor ajeno: quien lo abre revela su dirección y la hora, y el mundo puede cambiar después de la revisión | T2 | A7 | La revisión de entrada lista toda referencia externa sin ejecutar nada (`external-reference`). Mientras un mundo no se ha aceptado, la caja aislada no carga nada remoto, ni siquiera imágenes. Después solo admite imágenes y medios por `https` (ADR 0011) | Un mundo aceptado que muestra una imagen remota expone la dirección de quien lo visita, como cualquier página |
| 29 | **Una foto que delata.** Los metadatos de una imagen llevan ubicación, fecha y aparato | — | A3 | Las imágenes se vuelven a codificar al entrar; a la carpeta pública solo llegan esas copias (D107). El publicador bloquea una imagen pública sin copia reducida (`media-not-reduced`) | Lo que se ve en la foto. Es criterio de la persona |
| 30 | **Lo que la persona le cuenta a su IA.** Para hacer su mundo le entrega datos privados que quedan en un proveedor | T4 | A3 | El kit pide solo lo que se va a mostrar y dice que lo privado se añade después, en la app. Nunca pide la frase ni la llave | Lo ya contado queda bajo los términos de ese proveedor |
| 31 | **Un mundo que imita a la app.** El código dibuja una pantalla que pide la frase o las 24 palabras | T2 | A1 | La caja no envía formularios ni tiene red: no puede sacar lo escrito. La app nunca pide la frase dentro del área del mundo, y esa área lleva un marco que dice que es contenido traído | Que el mundo convenza a la persona de enviarla por otro canal |
| 32 | **Una oferta que engaña.** Un mundo muestra servicios o productos haciéndose pasar por otro, o un enlace de contacto lleva a un sitio falso | T8 | A5 | El feed muestra una oferta como contenido de esa dirección y de esa llave, nunca como botón de compra. Los enlaces se abren fuera, con el servidor a la vista. No hay pagos dentro (D108) | La app no comprueba quién es nadie. Es criterio de quien trata |
| 33 | **Un mundo que agota el equipo.** Un bucle sin fin o un cálculo pesado dentro de la caja | T2 | A6 | El mundo traído no corre hasta que la persona lo pide; se puede detener y descartar el marco. Límites de tamaño en la revisión | El navegador puede quedarse lento hasta detenerlo |

### Cómo se mantiene este modelo

Con el método del ADR 0026: recorrido por elemento en cada verificación de hito, recorrido de privacidad antes de M3, una línea de abuso en cada ficha, pruebas con entradas hostiles y una revisión externa antes de la beta pública. El modelo dibujado vive en `docs/seguridad/`.

## Lo que queda fuera del alcance

- **Un equipo comprometido.** Ninguna app web protege de un sistema operativo hostil.
- **El anonimato.** Facetas separadas no son anonimato: la dirección IP, los horarios y el estilo permiten relacionarlas. La interfaz promete separación de contextos, nunca anonimato.
- **Que desaparezca lo ya publicado.** Otros pueden haber copiado lo público. La app lo dice antes de publicar.

## Reglas que salen de aquí para todo el código

1. Nada que venga de fuera se inserta como HTML sin sanear.
2. La app no carga scripts, fuentes ni estilos de terceros.
3. Los secretos solo existen descifrados en memoria, con el perfil abierto. Nunca se escriben en registros.
4. Ningún módulo recibe el firmante salvo el publicador y la exportación, y solo durante un acto de la persona.
5. Todo lo que cruza la membrana hacia afuera se firma; todo lo que entra de la red se verifica.
6. Ante la duda, no se pierde nada: se guardan las dos versiones y se avisa.
7. Todo perfil, sobre o archivo que no creó esta puerta se revisa antes de entrar, y nada de lo que trae se ejecuta fuera de la caja aislada.
8. Ninguna IA crea, ve ni recibe la llave.
9. Toda petición a la red queda en el registro de salidas.

Estas nueve reglas son puertas de calidad o criterios de ficha en `../ingenieria.md` y en `../plan/09-consolidacion.md`.
