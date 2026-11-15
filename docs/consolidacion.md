# Consolidación: herramientas, comodidad, seguridad y composición

Segunda revisión de Fable, del 12 de noviembre de 2026, a pedido del usuario. Reanaliza lo hecho (`evaluacion.md`, `propuestas.md`, `arquitectura/`, `plan/`) con un criterio nuevo y propone cómo consolidarlo.

- Los puntos de mejora se citan como **C01…C15**; las propuestas nuevas, como **Q01…Q20**.
- Las fuentes nuevas se citan como **[F-38]…[F-52]** y están al final. Todas se consultaron el 2026-11-12. Lo que no pude verificar hoy lo digo.
- Este documento **no decide nada**: las decisiones están en `decisiones.md`.

## 1. Qué cambió: el destinatario

Hasta ahora el diseño servía a "una persona que sabe algo de programación" (D01, D02). El usuario lo ha dicho de otra manera:

> Quiero dar una herramienta para que todo el mundo pueda crear su espacio e interactuar con otros espacios. La idea es que todo esto sea funcional y cómodo para las personas que lo vayan a usar.

Eso añade un criterio rector junto a las cuatro pruebas de `principios.md`: **la prueba de la persona que no programa**. De cada pieza se pregunta: *¿puede usarla alguien que nunca abrió una terminal, desde el aparato que ya tiene, sin pagar y sin pedir ayuda?*

No es un criterio ajeno a la filosofía. Es la línea 6 (el círculo se abre por donde la persona decide, sin formulario) y la prueba 3 (abre o cierra) aplicadas a quién puede entrar.

## 2. Reanálisis: quince puntos de mejora

| ID | Punto | Severidad | Dónde está hoy | Mejora |
|---|---|---|---|---|
| C01 | **El destinatario cambió y el diseño no.** Varias decisiones suponen a alguien que programa. | Alta | D01, D63, E13 | Añadir la prueba de la persona que no programa a cada ficha y a cada verificación de hito. |
| C02 | **"Tu instancia es tuya" exige desplegar un repositorio.** Protege de un centro, pero deja fuera a casi todo el mundo. | Alta | D63, ADR 0014 | Varias puertas para el mismo perfil (Q01). El principio se conserva: ninguna puerta guarda nada ni se actualiza sola. |
| C03 | **No hay tarea para escribir.** El plan retiene, cita y enlaza, pero ninguna ficha deja a la persona escribir una nota o una publicación propia con comodidad. | Alta | `plan/` | Un editor de texto cómodo que guarda Markdown (Q05). |
| C04 | **El teléfono casi no existe en el plan.** La mayoría de las personas vive ahí. | Alta | D13, ADR 0015 | Pantalla pequeña como caso principal desde M0; "compartir a mi mundo" en M1; app nativa como prototipo (Q10). |
| C05 | **La maleta se reescribe entera al guardar.** Con fotos será lenta, y en los navegadores que no escriben en el sitio cada guardado es una descarga completa. | Media | ADR 0006 | Maleta en dos: lo que cambia y los medios, que solo se añaden (Q09). |
| C06 | **Dos aparatos de la misma persona chocan a menudo.** El ADR 0008 trata el conflicto como raro. | Media | ADR 0008 | Probar el caso teléfono más portátil en M1; la interfaz de conflictos deja de ser un aviso de excepción. |
| C07 | **La v1 lee y enlaza, pero no conversa.** "Interactuar con otros espacios" pide algo antes de la fase de red. | Alta | D68 | Sobres: respuestas firmadas que viajan por cualquier canal (Q02). |
| C08 | **No hay cómo descubrir otros mundos** sin un directorio, que sería un centro. | Media | D68 | Anillos y vecindarios (Q03). |
| C09 | **El vocabulario es una barrera.** Sedimento, humus, lentes, recetas, plegar: hermosos en los documentos, opacos en una pantalla. | Media | ADR 0015 | Palabras llanas en la interfaz y el término del proyecto como segunda capa (Q13). |
| C10 | **La identidad es incómoda.** 24 palabras y una frase, sin ayuda para guardarlas. | Media | D65, ADR 0005 | Hoja de rescate imprimible y desbloqueo cómodo en el equipo propio (Q04). |
| C11 | **Quien no programa ni paga una IA no puede hacer su mundo** más allá de elegir una plantilla. | Alta | D42 | Plantillas con perillas, editor visual como prototipo e IA gratuita en el equipo (Q06, Q07). |
| C12 | **El plan es para constructores, no para usuarios.** 85 tareas, ninguna de diseño de experiencia ni de prueba con personas, y no dice cuándo puede usarla alguien que no sea el usuario. | Alta | `plan/` | Un carril de experiencia y lanzamientos por etapas (Q13, Q19). |
| C13 | **El método de seguridad es parcial.** Hay un buen modelo de amenazas, pero falta método para la privacidad, faltan dos actores y no hay proceso. | Media-alta | `arquitectura/03-amenazas.md` | Sección 6 de este documento (Q14). |
| C14 | **Un proyecto público necesita sostenerse.** Quién firma los lanzamientos, cuánto cuesta firmar apps, de dónde sale la auditoría. | Media | D05 | Q18. |
| C15 | **Tres hechos cambiaron desde que se eligió el stack.** Trusted Types ya está en todos los navegadores (febrero de 2026) [F-45]; pnpm 11 retiene por defecto las versiones recién publicadas [F-43]; existe un formato estándar de cifrado de archivos con implementación en TypeScript [F-40]. | Baja | ADR 0005, 0006, 0018 | Adoptarlos (tabla de la sección 3). |

## 3. Herramientas, por fase y por parte

Para cada pieza: lo elegido, las alternativas que evalué y el veredicto. **Mantener** significa que no encontré nada mejor. **Cambiar** y **Añadir** se llevan al usuario.

### Construir

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Interfaz | Svelte 5 | React, Lit, Solid | **Mantener.** Sigue siendo lo más cercano al HTML del mundo y lo más ligero. |
| Paquetes | pnpm | npm, Yarn, Bun | **Mantener, y subir a pnpm 11**, que retiene un día las versiones recién publicadas [F-43]. Fijar una semana. |
| Pruebas | Vitest, Playwright, fast-check | Jest, Cypress | **Mantener.** Añadir pruebas con entradas hostiles generadas (sección 6). |
| Estilo | ESLint, Prettier | Biome | **Mantener.** |
| Integración continua | GitHub Actions | Forgejo Actions, local | **Mantener.** Añadir `zizmor`, que revisa los flujos en busca de permisos excesivos y acciones sin fijar [F-49]. |

### Datos, almacén e identidad

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Formato | Markdown y JSON, vocabulario local | Base de datos local, CRDT | **Mantener.** Los archivos legibles son lo que hace posible todo lo demás. |
| Sellado de la maleta | Contenedor propio con AES-GCM y scrypt | **age**, un formato estándar de cifrado de archivos, con implementación en TypeScript (`typage`) que funciona en navegadores, usa las bibliotecas `noble` y admite frase y passkey [F-40] | **Cambiar a age** (Q15). La persona podrá abrir su maleta sellada con una herramienta estándar aunque esta app desaparezca. Nota: `typage` está en la versión 0.3 y con poca actividad; se fija y se prueba con vectores conocidos. |
| Cajas del llavero | AES-GCM y scrypt propios | age | **Cambiar a age**, por la misma razón. |
| Firmas | Ed25519 con WebCrypto, `noble` | — | **Mantener.** |
| Maleta | Un ZIP | ZIP en dos partes; SQLite; carpeta | **Cambiar** a maleta en dos (Q09). |
| Sincronización | Plan de tres lados | Automerge, Yjs, Loro | **Mantener** para la v1. Reevaluar con los datos de C06. |
| Índice | En memoria con MiniSearch | Orama, SQLite | **Mantener.** |
| Almacenes | Navegador, carpeta, GitHub, maleta | Nube de la persona por el selector de archivos del sistema; WebDAV; S3 | **Añadir** como camino documentado: la maleta puede vivir en la nube que la persona ya tiene, abierta con el selector de archivos del sistema, sin integrar ningún servicio. En Android, Chrome abre y guarda archivos en el sitio desde enero de 2025 [F-52]. |

### Recolectar, leer y escribir

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Extraer el artículo | Readability de Mozilla | **Defuddle**, hecha para el recortador web de Obsidian, con licencia MIT, sin dependencias en su versión básica y con salida directa a Markdown [F-39] | **Decidir con evidencia:** la tarea M1-R6 compara las dos sobre los mismos veinte artículos y elige (Q16). |
| Feeds | Analizador propio sobre uno de XML | Bibliotecas de feeds | **Mantener**, y revisar al abrir M0-R1 si existe una biblioteca mantenida que cubra RSS, Atom, JSON Feed y OPML. Sin verificar hoy. |
| Saneado de HTML | Biblioteca de saneado | `setHTML()` del navegador, que solo Firefox ofrece por ahora [F-45] | **Mantener** la biblioteca y **añadir Trusted Types**, que ya está en todos los navegadores [F-45] y hace que insertar HTML sin sanear sea un error del navegador, no solo de la revisión. |
| Escribir | No estaba | Editores que guardan Markdown | **Añadir** (Q05). |
| Capturar en el teléfono | No estaba | Recibir lo compartido desde otras apps: funciona en Android con la app instalada; en iOS no existe para apps web [F-52] | **Añadir** en Android; en iOS, prototipo de app nativa (Q10). |

### Mundo

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Editor de código | CodeMirror 6 | Monaco | **Mantener.** |
| Mundo sin código | No estaba en la v1 | Plantillas con perillas (propio); GrapesJS, un constructor visual de licencia BSD cuya cláusula exacta no pude confirmar [F-41]; lienzo de collage propio | **Añadir** plantillas con perillas; **explorar** el editor visual (Q06). |
| Aislamiento | Caja aislada, cáscara, vista pública | — | **Mantener.** Es lo más sólido del diseño. |

### IA

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Adaptadores | Anthropic e interfaz compatible con OpenAI | La IA integrada de Chrome (Prompt API): gratuita y en el equipo, pero solo en Chrome, con una descarga de 2,7 a 4 GB, con Mozilla y Apple en contra, y con fuentes que discrepan sobre si ya es estable para páginas web [F-42]. WebLLM: modelos abiertos en el navegador, exige WebGPU [F-42] | **Mantener** los dos y **explorar** un tercero local y gratuito (Q07). |

### Publicar, alojar y conectar

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Alojamiento | GitHub Pages u otro hosting estático | Neocities: gratuito, 1 GB, se sube arrastrando, tiene API pero sin CORS (dato antiguo, sin confirmar) [F-44]. Servicios que aceptan una carpeta arrastrada | **Añadir** el camino "descargar y arrastrar", con guías. Publicar no debe exigir saber qué es Git (Q12). |
| Red | Red cero | Sobres (Q02); anillos (Q03); Bridgy Fed, un puente que hace seguible desde el fediverso y desde Bluesky cualquier sitio con feed o microformatos [F-46] | **Añadir** sobres y anillos. **Documentar** el puente como opción externa (Q11). |

### Distribuir: cómo llega la app a una persona

| Pieza | Elegido | Alternativas evaluadas | Veredicto |
|---|---|---|---|
| Puerta | Instancia web propia | **Archivo único**, como TiddlyWiki: una sola página HTML que se guarda junto al perfil y se abre con doble clic; guardar en el sitio depende del navegador [F-47]. **App instalable** con Tauri 2: estable desde octubre de 2024, instaladores de 3 a 10 MB frente a los 85 MB o más de Electron, y móvil que sus propios autores llaman una base, no un producto terminado [F-38]. **Puertas comunitarias** con huella verificable | **Cambiar** a varias puertas (Q01). |
| Firma de instaladores | No estaba | Windows: firma gratuita para proyectos de código abierto con SignPath, a nombre de su fundación [F-48]. macOS: exige el programa de desarrolladores de Apple, de pago (dato conocido, sin verificar hoy). Android: F-Droid, gratuito (ídem) | **Añadir** al plan de la app instalable. |

## 4. La composición: diez elementos para un ritornelo

Lo que una persona tiene, con nombre llano, el término del proyecto y el aspecto del ritornelo al que responde. Es la respuesta a "una composición bien definida de elementos".

| # | Elemento | En palabras llanas | Qué es por dentro | Aspecto del ritornelo |
|---|---|---|---|---|
| 1 | **Marca** | Lo primero que pones: un color, una frase, una imagen | `Mark`; de ella sale el primer diseño | El centro frágil en el caos |
| 2 | **Casa portátil** | Tu carpeta: todo lo tuyo en un lugar que llevas contigo | El perfil y su maleta `.mundo` | La casa |
| 3 | **Llave** | Tu frase, y una hoja de rescate guardada aparte | El llavero cifrado y la semilla | La casa: quién puede actuar |
| 4 | **Puerta** | El programa con que entras: un archivo, una app o una página | La app; no guarda nada tuyo | La casa: cómo se entra |
| 5 | **Territorio** | Lo que guardas, citas, escribes y enlazas | Nodos y enlaces durables | Curar es hacer territorio |
| 6 | **Feed** | Lo que llega de afuera y cómo eliges mirarlo | Fuentes, sedimento, lentes y recetas | La apertura |
| 7 | **Mundo** | Tu página: lo que otros ven de ti | Código en una caja aislada, zonas, bitácora | La casa visible y su estilo |
| 8 | **Membrana** | Qué es privado, qué es público y con qué cara lo muestras | Visibilidad, zonas y facetas | La distancia crítica |
| 9 | **Pasos** | Cómo te encuentras con otros mundos | Feed público, datos firmados, seguir, sobres, anillos, convergencias, puentes | Los inter-agenciamientos y el cosmos |
| 10 | **Resguardo** | Las copias que te protegen de perderlo todo | Espejos, maleta sellada, hoja de rescate | Refugio y éxodo |

Dos acompañantes opcionales: la **cartógrafa** (una IA que propone conexiones) y el **taller** (el modo en que el feed calla mientras haces).

```mermaid
flowchart LR
  marca([1 Marca]) --> casa
  subgraph casa [2 Casa portátil]
    territorio[5 Territorio]
    feed[6 Feed]
    mundo[7 Mundo]
  end
  llave([3 Llave]) --> puerta
  puerta([4 Puerta]) --> casa
  mundo --> membrana{{8 Membrana}}
  membrana --> pasos([9 Pasos])
  pasos <--> otros[(Otros mundos<br>y la web)]
  otros --> feed
  casa --> resguardo([10 Resguardo])
```

**Los pasos, del más simple al más rico.** Es la respuesta a "conectarse e interactuar de manera rizomática". Cada uno funciona sin el siguiente.

| Paso | Qué permite | Qué necesita | Cuándo |
|---|---|---|---|
| Ser leído | Cualquiera sigue tu mundo con un lector de feeds | Publicar | M0 |
| Seguir | Tu feed trae otros mundos y cualquier blog | Añadir una dirección | M3 |
| Enlazar | Respondes a algo ajeno con un enlace con sentido en tu mundo | Un enlace público | M2, M3 |
| **Sobres** | Envías una respuesta firmada por cualquier canal; quien la recibe la abre en su puerta | Un archivo o un enlace | Nuevo (Q02) |
| **Huéspedes** | Alguien te deja una marca por sobre y tú decides publicarla | Sobres | Nuevo (Q02) |
| **Anillos y vecindarios** | Descubres mundos por los que siguen tus vecinos, sin directorio | Que cada mundo publique, si quiere, a quién sigue | Nuevo (Q03) |
| Convergencias | Ves lo que citan varios de tus vecinos | Seguir dos o más mundos | M4 |
| Puentes | Te siguen desde el fediverso o Bluesky | Un servicio externo opcional | Nuevo (Q11) |
| Avisos, mensajes, grupos | Lo que exige relevos | Fase de red | Después |

## 5. Que sea cómodo: el recorrido de quien no programa

| Momento | Hoy, según el plan | Con la consolidación |
|---|---|---|
| Conseguir la app | Copiar un repositorio y desplegarlo | Descargar un archivo o instalar una app. Sin cuentas |
| Minuto uno | Crear un perfil, anotar 24 palabras | Elegir una marca y ver nacer el mundo. La llave se pide cuando hay algo que proteger, con una hoja de rescate lista para imprimir |
| Traer algo | Pegar la dirección de un feed | Lo mismo, más "compartir a mi mundo" desde el teléfono, más importar lo que ya se tiene |
| Escribir algo | No hay tarea | Un editor en el que se escribe como en cualquier app de notas |
| Hacer el mundo | Código, o una IA de pago | Plantilla con perillas; después, si se quiere, editor visual, código o IA |
| Publicar | Un repositorio público | Descargar la carpeta y arrastrarla a un hosting gratuito, con guía |
| Encontrar a otros | Pegar direcciones que ya conoces | El vecindario de quienes sigues; anillos |
| Conversar | Un enlace que el otro quizá vea | Un sobre por el canal que ya usas con esa persona |
| Cambiar de aparato | Maleta y carpeta | Lo mismo, con la maleta en la nube que la persona ya tiene |

**Método para que esto sea verdad y no una intención** (Q13):

1. **Cinco personas por hito.** Antes de cerrar un hito, cinco personas que no programan hacen tres tareas mientras alguien observa sin ayudar. Lo que las detiene se arregla o se anota como deuda visible.
2. **Dos capas de palabras.** La interfaz usa palabras llanas ("lo que llega", "lo que guardas", "tu página"). El término del proyecto aparece como segunda capa, para quien quiera entender cómo está hecho.
3. **Pantalla pequeña primero.** Cada pantalla se diseña en 360 píxeles de ancho y después se amplía.
4. **Un sistema de diseño mínimo:** una docena de componentes con sus estados, accesibles de origen.
5. **Guías con capturas** para lo que ocurre fuera de la app: guardar la hoja de rescate, alojar el mundo, instalar la extensión.

## 6. Seguridad: método, no solo lista

### Lo que ya está bien

- La decisión de fondo: **solo la persona actúa** (D62) y **la IA propone** (D47). Con eso la IA nunca reúne las tres cosas que hacen peligroso a un agente (datos privados, contenido ajeno y una vía de salida), que es la regla que la industria adoptó en 2025 [F-50].
- El mundo solo ve lo público (D64): una fuga no revela nada.
- La sincronización nunca pierde una versión, y se prueba con propiedades.

### Lo que falta, como método

| Método | Qué es | Qué aporta aquí | Dónde entra |
|---|---|---|---|
| **STRIDE por elemento** | Recorrer cada componente y cada flecha del diagrama preguntando seis cosas: suplantar, alterar, negar, revelar, tumbar, escalar | Hoy la tabla de amenazas salió de pensar en actores. Recorrerla por elemento encuentra lo que nadie imaginó | Revisión de amenazas de cada hito |
| **LINDDUN** | Lo mismo para la privacidad: qué se puede enlazar, identificar, detectar, revelar | Las facetas prometen separación; hay que comprobar qué las delata (la hora de publicación, el estilo de la plantilla, el hosting) [F-49] | Antes de M3 (facetas y publicar) |
| **Regla de dos para la IA** | Un agente no reúne a la vez contenido no confiable, datos privados y capacidad de cambiar algo o comunicarse fuera [F-50] | Convierte D47 en una comprobación: cada función nueva de IA se revisa contra las tres | Carril IA |
| **Lista ASVS** | El estándar de verificación de aplicaciones de OWASP, como lista de control | Evita olvidos corrientes. Su versión 5 es de 2025 (dato conocido, sin verificar hoy) | Verificación de M1 y de M4 |
| **Casos de abuso** | Por cada función, escribir cómo la usaría alguien para dañar | Cada ficha de tarea gana una línea: "cómo se abusa de esto" | Todas las fichas nuevas |
| **Entradas hostiles** | Probar cada lector de archivos con datos generados para romperlo | La maleta, los feeds, el Markdown y los sobres son puertas de entrada | Pruebas de los carriles S, R y RD |
| **Cadena de suministro** | Retener una semana las versiones nuevas; instalar sin scripts; lista de materiales de cada lanzamiento; procedencia firmada de lo construido | El ataque de septiembre de 2025 a paquetes muy usados duró dos horas y media: una espera lo habría evitado [F-43] | M0-C1 y cada lanzamiento |
| **Divulgación** | Un archivo que dice cómo avisar de un fallo y en cuánto tiempo se responde | Un proyecto público sin esto recibe los fallos en público o no los recibe | M0-C1 |
| **Auditoría externa** | Que alguien de fuera revise identidad, cifrado y caja aislada | Es lo único que no se puede hacer desde dentro | Antes de la beta pública |
| **Seguridad usable** | Probar con personas la llave, la hoja de rescate y los avisos | La mayoría de las pérdidas reales son olvidos, no ataques | Pruebas con cinco personas |

### Actores y amenazas que faltaban

| # | Amenaza nueva | Por qué aparece ahora | Mitigación |
|---|---|---|---|
| 21 | **Un perfil hostil.** Alguien te pasa una maleta "de plantilla" preparada para dañar | Compartir maletas será normal entre personas que no programan | Al abrir un perfil que no es tuyo: límites de tamaño y de número de archivos, rutas comprobadas, sus permisos de plugins y sus espejos no se heredan, y su mundo solo corre en la caja aislada |
| 22 | **Una puerta falsa.** Una copia de la app que roba la frase | Con puertas comunitarias y descargas, es el fraude evidente | La puerta de archivo único viaja con el perfil. Las demás muestran una huella de su versión que se puede comparar con la publicada por varios firmantes |
| 23 | **Un sobre hostil.** Una respuesta que trae HTML dañino o que suplanta a alguien | Los sobres son una entrada nueva | Se verifican, se sanean y entran como sedimento. Un sobre sin firma válida se muestra como anónimo, nunca con el nombre que dice traer |
| 24 | **La hoja de rescate.** Quien la encuentra tiene la semilla | Es papel | La hoja lo dice en grande. Opción de cifrarla con la frase |
| 25 | **El registro del propio equipo.** Lo que la app pidió a la red revela lo que la persona lee | Aparece con el registro de salidas (Q08) | Vive solo en `.rz/`, no viaja y se borra con el modo "equipo ajeno" |
| 26 | **Correlación de facetas.** Dos facetas publicadas con la misma plantilla, a la misma hora y en el mismo hosting | LINDDUN | La app avisa al publicar una segunda faceta de lo que la delata |

### Herramientas, todas gratuitas

| Para | Herramienta |
|---|---|
| Dibujar y mantener el modelo de amenazas | OWASP Threat Dragon [F-49] |
| Fallos conocidos en dependencias | OSV-Scanner [F-49] |
| Flujos de integración continua | `zizmor` [F-49] |
| Análisis estático del código | CodeQL, gratuito para código abierto (dato conocido) |
| Secretos escritos por error | Un buscador de secretos en cada cambio |
| Inserción de HTML | Trusted Types en la política de contenido de la app [F-45] |
| Versiones recién publicadas | `minimumReleaseAge` de pnpm [F-43] |

## 7. Propuestas

Con los mismos campos de `propuestas.md`: efectos, costo, líneas de `principios.md` que fortalece, peligro que arriesga y veredicto.

### Recomendadas

| ID | Propuesta | Efectos | Costo | Líneas | Peligro | Veredicto |
|---|---|---|---|---|---|---|
| Q01 | **Varias puertas, un perfil.** (a) Un archivo único que se guarda junto al perfil y se abre con doble clic. (b) Una app instalable de escritorio. (c) La instancia web propia, que ya estaba. (d) Puertas comunitarias: cualquiera puede alojar una, y muestran la huella de su versión. Ninguna guarda nada ni se actualiza sola. | Cualquiera puede empezar. El principio de D63 se conserva y se extiende. | Alto: (a) y (b) empiezan como prototipos; (b) exige firmar instaladores. | 2, 3, 6 | Poder: quién publica las versiones. Se reparte entre varios firmantes. | Recomendar; (a) y (b) con prototipo primero |
| Q02 | **Sobres y huéspedes.** Una respuesta, una cita o una marca firmada se empaca en un archivo o en un enlace y se envía por cualquier canal: correo, mensajería, un código en papel. Quien la recibe la abre en su puerta, la verifica y decide si la guarda o la publica. Los huéspedes de D29 dejan sus marcas así. | Hay conversación antes de la red, sin servidor y sobre los canales que la gente ya usa. | Bajo: es exportar e importar un nodo firmado. | 1 (se conecta con cualquier canal), 3, 6 | Claridad: correo no deseado. No hay bandeja automática: un sobre solo entra si la persona lo abre. | Recomendar |
| Q03 | **Anillos y vecindarios.** Cada mundo puede publicar a quién sigue. La app ofrece los mundos que siguen tus vecinos, con su ruta. Un anillo es un mapa compartido de mundos que se enlazan entre sí. | Se descubren mundos sin directorio. | Bajo. Depende de la red cero. | 1, 2, 4 | Poder: mundos muy seguidos. Peso en contra, como en las convergencias. Publicar a quién sigues es opcional. | Recomendar |
| Q04 | **Hoja de rescate.** Al crear la llave, una página para imprimir con las 24 palabras, un código y las instrucciones. | Menos identidades perdidas. | Bajo. | 3 | Abolición a la inversa: confiar en un papel. La hoja lo advierte. | Recomendar |
| Q05 | **Escribir con comodidad.** Un editor de texto enriquecido que guarda Markdown, para notas, publicaciones y comentarios de citas. | La persona puede hacer territorio propio, no solo guardar lo ajeno. Cierra C03. | Medio. La biblioteca se elige con un prototipo corto entre dos. | 6, 5 | Canceroso: un procesador de textos entero. Solo lo que Markdown expresa. | Recomendar |
| Q06a | **Plantillas con perillas.** Cada plantilla declara sus variables (colores, tipografía, qué zonas muestra, en qué orden) y la app genera los controles. | Un mundo propio sin código ni IA. | Bajo. | 6 (punto de partida, no molde), 2 | Poder: las plantillas de fábrica como canon. Son datos reemplazables. | Recomendar |
| Q08 | **Registro de salidas.** La app anota en local cada petición que hace a la red y la muestra: "esto salió de tu equipo hoy". | Confianza comprobable; sirve de control de seguridad y de privacidad. | Bajo: todo pasa ya por el transporte, la IA y el publicador. | 4 (se ve antes y después), salvaguarda 2 | Ninguno relevante; ver amenaza 25. | Recomendar |
| Q09 | **Maleta en dos.** Un archivo con lo que cambia (texto, pequeño) y paquetes de medios que solo se añaden. Las imágenes se reducen al entrar. | Guardar es rápido aunque haya muchas fotos. | Medio. Cambia el ADR 0006. | 3 | Abolición: perder una de las partes. La app comprueba que estén todas al abrir. | Recomendar |
| Q10a | **Pantalla pequeña primero y "compartir a mi mundo".** Diseño desde 360 píxeles; en Android, la app instalada recibe lo que se comparte desde otras apps. | Usable en el teléfono desde M1. | Bajo. | 6 | Hipnosis: el teléfono como lugar de consumo. Las mismas reglas de D38. | Recomendar |
| Q12 | **Publicar sin Git.** "Descargar mi mundo" como carpeta lista para arrastrar a un hosting gratuito, con guías paso a paso. | Publicar deja de exigir un repositorio. | Bajo. | 3, 2 | Ninguno. | Recomendar |
| Q13 | **Carril de experiencia.** Sistema de diseño mínimo, dos capas de palabras, pruebas con cinco personas por hito y guías con capturas. | "Funcional y cómodo" se comprueba. | Medio, sostenido. | 6, 5 | Miedo: copiar los patrones de las plataformas porque "así se hace". Cada patrón pasa las cuatro pruebas. | Recomendar |
| Q14 | **Seguridad como método.** Lo de la sección 6: STRIDE por elemento, LINDDUN, regla de dos, lista ASVS, casos de abuso, entradas hostiles, cadena de suministro, divulgación y las amenazas 21 a 26. | El modelo de amenazas deja de depender de la imaginación de quien lo escribe. | Medio. | Salvaguarda 3 | Claridad: la seguridad como policía. Son comprobaciones, no permisos. | Recomendar |
| Q15 | **Cifrado con un formato estándar (age).** | Éxodo también para lo sellado. Menos criptografía propia. | Bajo: sustituye código, no añade. | 3 | Depender de una biblioteca joven. Se fija y se prueba. | Recomendar |
| Q16 | **Elegir el extractor con evidencia.** | La mejor extracción, no la supuesta. | Bajo. | Método, paso 3 | Ninguno. | Recomendar |
| Q19 | **Lanzamientos por etapas.** Alfa del constructor (M1), alfa para pocas personas invitadas (M2), beta pública (M3, tras la auditoría), 1.0 (M4). Cada etapa dice quién puede usarla con comodidad. | El plan deja de ser solo interno. | Bajo. | 7 | Miedo: no lanzar nunca. Las etapas tienen criterio. | Recomendar |

### Explorar con un prototipo

| ID | Propuesta | Pregunta | Criterio para pasar | Peligro |
|---|---|---|---|---|
| X15 | **Puerta de archivo único** (Q01a) | ¿Funciona la app completa como un solo archivo abierto con doble clic? | En Chrome, Firefox y Safari de escritorio: abre un perfil, pliega y guarda. Se documenta qué falla en cada uno | Canceroso: mantener una variante más |
| X06 | **App de escritorio** (Q01b). Ya estaba; sube de prioridad | La de `plan/06-prototipos.md` | La de allí, más: instalador firmado gratis en Windows | Poder: el canal de descargas |
| X16 | **Editor visual del mundo** (Q06b) | ¿Puede alguien que no programa componer una página moviendo cosas? | Tres de cinco personas hacen su página en diez minutos; el resultado es HTML legible | Canceroso |
| X17 | **IA gratuita en el equipo** (Q07) | ¿Sirve la IA integrada del navegador, o un modelo abierto local, para sugerir enlaces y parches? | De diez sugerencias, el usuario acepta tres; nada sale del equipo | Poder: depender del modelo de un navegador. Es un adaptador más, nunca el único |
| X18 | **App para el teléfono** (Q10b) | ¿Hace falta una app nativa, o basta la web instalada? | Se decide con el uso real de M1 en Android e iOS | Canceroso |
| X19 | **Desbloqueo cómodo** (Q04b) | ¿Puede el equipo propio recordar la llave detrás de la huella o el rostro? | Funciona en los tres navegadores sin debilitar la frase; si no, no se hace | Abolición: olvidar la frase por no usarla |
| X20 | **Subir a Neocities desde la app** | ¿Se puede sin intermediario? | La API acepta peticiones desde la página; si no, se queda en "arrastrar" | — |
| Q17 | **Mundos colectivos ligeros** | ¿Pueden varias personas compartir un mundo antes de la red? | Tras M4, con el uso de los sobres | Claridad, Poder |

### Documentar, sin construir

| ID | Propuesta | Por qué solo documentar |
|---|---|---|
| Q11 | **Puentes de alcance.** Un mundo con feed y microformatos ya es seguible desde el fediverso y Bluesky a través de Bridgy Fed [F-46]. | Es un servicio de un tercero: sirve como opción, no como pieza. La app solo debe emitir microformatos y feeds correctos, que ya estaban previstos. |
| Q18 | **Financiación y auditoría.** NLnet financia proyectos así; su fondo principal cerró su última convocatoria en junio de 2026 y anunció que reabriría en septiembre, lo que no pude confirmar [F-51]. | Depende de que el usuario quiera pedirla. Si la pide, la auditoría de la sección 6 puede salir de ahí. |

## 8. Cómo se consolida el plan

Sin reescribirlo. Los cambios concretos están en `plan/09-consolidacion.md`.

1. **Una prueba más en cada ficha:** la de la persona que no programa.
2. **Un carril nuevo, X · Experiencia,** que corre junto a los demás desde M0.
3. **Tareas nuevas** para lo que faltaba: escribir, sobres, anillos, hoja de rescate, plantillas con perillas, registro de salidas, publicar sin Git, compartir desde el teléfono.
4. **Tres ADR revisados:** 0005 y 0006 (age y maleta en dos) y 0014 (varias puertas).
5. **Seguridad repartida,** no al final: cada verificación de hito gana su método.
6. **Etapas de lanzamiento** con nombre y criterio.
7. **Dos prototipos adelantados:** la puerta de archivo único y la app de escritorio corren junto a M1, porque de ellos depende quién puede usar la herramienta.

## 9. Lo que se decidió

El usuario respondió el 12 de noviembre de 2026. Todo está registrado en `decisiones.md` como D84 a D101.

| Propuesta | Respuesta | Decisión |
|---|---|---|
| C01, Q19 · Para todos, por etapas | Sí | D84 |
| Q01 · Varias puertas | Sí | D85 |
| Q02 · Sobres y huéspedes | Sí | D88 |
| Q03 · Anillos y vecindarios | Sí | D89 |
| Q04 · Hoja de rescate | Sí | D97 |
| Q05 · Escribir cómodo | Sí | D91 |
| Q06a · Plantillas con perillas | Sí | D92 |
| Q08 · Registro de salidas | Sí | D96 |
| Q09 · Maleta en dos | Sí | D98 |
| Q10 · Teléfono primero | Cambiada por el usuario: web y móvil a la par, y gafas en el futuro | D90 |
| Q11 · Documentar puentes | Sí | D100 |
| Q12 · Publicar sin Git | Sí | D93 |
| Q13 · Carril de experiencia | Sí, completo | D99 |
| Q14 · Seguridad como método | Sí | D94 |
| Q15 · Cifrado estándar | Sí | D95 |
| Q16 · Elegir el extractor con evidencia | Entra en la tarea M1-R6 | — |
| X15 a X20 | Prototipos, en `plan/06-prototipos.md` | — |

### Tres ideas que nacieron de las respuestas del usuario

**Q21 · El formato es el producto (D86).** El usuario lo dijo así: la persona crea su espacio con la IA con la que ya trabaja, y lo demás se agrega cuando se une al sistema. De ahí salen tres piezas: un **kit para tu IA** (el formato explicado y un texto que cualquier IA puede seguir para entrevistar a la persona y producir su mundo), un **perfil modular** (el núcleo es el mundo; feed, pasos y resguardo se añaden al unirse) y la **revisión de entrada** (todo perfil que no creó la puerta se revisa antes de entrar; la llave nunca la crea una IA).

- *Efectos:* cualquiera hace su mundo con la herramienta de IA que ya usa. El formato y su validador son lo primero que el proyecto publica. La IA dentro de la app deja de ser urgente y pasa a la 1.1 (D101).
- *Costo:* bajo. El kit es texto; la revisión de entrada hacía falta de todos modos para los perfiles ajenos.
- *Líneas:* 1, 2, 6 y 7. *Peligro:* Intérprete universal (el kit pregunta, no deduce) y Poder (un proveedor de IA como paso obligado).

**Q22 · Posadas comunitarias (D87).** El usuario preguntó si podían convivir el kit y un lugar común donde dejar el mundo. Sí, por etapas: con la v1, posadas manuales (un anillo más un hosting que alguien cuida, al que se entra enviando el mundo en un sobre); con la fase de red, posadas que reciben solas, cuando el piso legal esté resuelto.

- *Efectos:* publicar y encontrarse es más fácil para quien no quiere buscar hosting, sin un centro del proyecto.
- *Costo:* bajo en la etapa manual. *Líneas:* 2 y 3. *Peligro:* Poder (una posada dominante) y Claridad (cuidadores como jueces).

**Q23 · Superficies (D90).** El usuario pidió pensar en web y móvil a la vez, y quizá en gafas. De ahí sale una capa de **intenciones** que el núcleo implementa una vez y la **forma breve** de cada cosa. El trabajo de accesibilidad y el de nuevos aparatos pasan a ser el mismo.

- *Efectos:* añadir un aparato es escribir una piel. *Costo:* una tarea pequeña en M0. *Líneas:* 1, 2 y 5. *Peligro:* Hipnosis.

### Lo que salió para hacer sitio (D101)

La IA dentro de la app (cuatro tareas) y la pantalla de plugins (una) pasan a la versión 1.1. La 1.0 queda en 100 tareas: 85 que había, más 20 nuevas, menos 5.

## Fuentes

Consultadas el 2026-11-12.

| ID | Hecho | Fuente |
|---|---|---|
| F-38 | Tauri 2 es estable desde el 2 de octubre de 2024; su móvil está marcado como estable pero incompleto; tamaños frente a Electron (cifras de blogs, aproximadas). | [Tauri 2: The New Default](https://vanja.io/tauri-2-new-default/) · [Comparación 2026](https://www.digitalapplied.com/blog/desktop-apps-web-stack-tauri-electron-deno-wails-2026) · [Electron, Tauri y Capacitor](https://capgo.app/blog/electron-vs-tauri-capacitor/) |
| F-39 | Defuddle: extrae el contenido principal y lo entrega en Markdown; creada para el recortador web de Obsidian; licencia MIT. | [Repositorio de Defuddle](https://github.com/kepano/defuddle) · [Paquete en npm](https://npmjs.com/package/defuddle) |
| F-40 | `typage` (paquete `age-encryption`): implementación en TypeScript del formato age, para navegadores, con frase (scrypt) y passkeys; depende de `noble`; versión 0.3.1; último cambio visto en diciembre de 2025. | [Repositorio de typage](https://github.com/FiloSottile/typage) · [Paquete en JSR](https://jsr.io/@age/age-encryption) · [Cifrar con passkeys y age](https://words.filippo.io/passkey-encryption/) |
| F-41 | GrapesJS: constructor web de código abierto, activo; la cláusula exacta de su licencia BSD no coincide entre fuentes. | [Open Source Alternatives](https://www.opensourcealternatives.to/item/grapesjs) · [Estadísticas del paquete](https://www.pkgstats.com/pkg:grapesjs) |
| F-42 | La Prompt API de Chrome (Gemini Nano): fuentes en desacuerdo sobre si es estable para páginas web en Chrome 148; descarga de 2,7 a 4 GB; oposición de Mozilla, Apple y Microsoft. WebLLM: modelos abiertos en el navegador con WebGPU. | [Documentación de Chrome](https://developer.chrome.com/docs/ai/prompt-api?authuser=4) · [Shopifreaks](https://www.shopifreaks.com/google-ships-chrome-prompt-api-embedding-gemini-nano-despite-formal-opposition-from-mozilla-apple-microsoft-and-w3c/) · [WebLLM y WebGPU en 2026](https://pinggy.io/blog/run_llm_in_browser_webgpu/) |
| F-43 | Ataque de septiembre de 2025 a paquetes de npm, activo unas dos horas y media; `minimumReleaseAge` de pnpm, por defecto de un día desde pnpm 11 (abril de 2026). | [Blog de pnpm, 2025-12-05](https://pnpm.io/blog/2025/12/05/newsroom-npm-supply-chain-security) · [Semgrep](https://semgrep.dev/blog/2025/chalk-debug-and-color-on-npm-compromised-in-new-supply-chain-attack) · [Defensas en 2026](https://mondoo.com/blog/npm-supply-chain-security-package-manager-defenses-2026) |
| F-44 | Neocities: 1 GB gratis, tipos de archivo limitados en el plan gratuito, API con llave; sin CORS según una discusión antigua, sin confirmar. | [Wikipedia](https://en.wikipedia.org/wiki/Neocities) · [Discusión de TiddlyWiki](https://groups.google.com/g/tiddlywiki/c/lzHSHGLTz3k/m/_dcispsqAAAJ) |
| F-45 | Trusted Types es Baseline desde febrero de 2026. `setHTML()` llegó con Firefox 148 y aún no es Baseline. | [MDN: Trusted Types](https://developer.mozilla.org/docs/Web/API/Trusted_Types_API) · [Mozilla Hacks, 2026-02](https://hacks.mozilla.org/2026/02/goodbye-innerhtml-hello-sethtml-stronger-xss-protection-in-firefox-148/) |
| F-46 | Bridgy Fed conecta la web, el fediverso y Bluesky; permite seguir cualquier sitio con microformatos o feed. Lo más reciente que encontré es de mediados de 2025. | [FediForum: Bridgy Fed](https://connect.fediforum.org/open-social-web-services/bridgy-fed/) · [Notas del autor](https://snarfed.org/2025-06-10_54995) |
| F-47 | TiddlyWiki guarda aplicación y datos en un solo archivo HTML; guardar en el sitio depende del navegador. | [TiddlyWiki: guardar con la API de archivos](https://tiddlywiki.com/static/Saving%2520on%2520Browser%2520with%2520File%2520System%2520Access%2520API.html) · [TiddlyDesktopRS](https://talk.tiddlywiki.org/t/tiddlydesktoprs-a-new-tiddlywiki-desktop-rs-experience-alpha-beta/14785) |
| F-48 | SignPath ofrece firma de código gratuita a proyectos de código abierto, a nombre de su fundación y con construcción automatizada. | [SignPath Foundation](https://signpath.org/) · [Condiciones](https://signpath.org/terms) |
| F-49 | Threat Dragon es la herramienta de modelado de amenazas de OWASP; `zizmor` analiza flujos de GitHub Actions; OSV-Scanner busca fallos conocidos; LINDDUN es un método de amenazas de privacidad. | [OWASP Threat Modeling](https://owasp.org/www-project-threat-model) · [Threat Dragon](https://bestpractices.dev/projects/9266) · [tl;dr sec](https://tldrsec.com/p/tldr-sec-271) |
| F-50 | La "tríada letal" (Simon Willison, junio de 2025) y la "regla de dos" para agentes (Meta, octubre de 2025). | [Explicación](https://archestra.ai/blog/lethal-trifecta-definition) · [Regla de dos](https://conffab.com/elsewhere/agents-rule-of-two-a-practical-approach-to-ai-agent-security/) |
| F-51 | NLnet: la última convocatoria del fondo NGI Zero Commons cerró el 1 de junio de 2026; anunció reanudar convocatorias en septiembre. | [NGI Zero Commons Fund](https://www.nlnet.nl/commonsfund) · [Anuncio de junio de 2026](https://nlnet.nl/news/2026/20260612-NGIZero-stocktaking.html) |
| F-52 | Chrome para Android abre y guarda archivos en el sitio desde la versión 132 (enero de 2025). Recibir lo compartido funciona en Android con la app instalada y no existe en iOS para apps web. | [Explorador de funciones web](https://web-platform-dx.github.io/web-features-explorer/features/file-system-access) · [Chrome: Web Share Target](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target) · [Fallo 194593 de WebKit](https://bugs.webkit.org/show_bug.cgi?id=194593) |

### Sin verificar hoy

- La versión y la fecha exactas de la lista ASVS de OWASP y de su lista de riesgos para aplicaciones con modelos de lenguaje.
- El costo del programa de desarrolladores de Apple y las condiciones de F-Droid.
- Si existe una biblioteca de feeds mantenida que cubra los cuatro formatos, y el estado de las bibliotecas de edición de texto.
- Si la API de Neocities acepta hoy peticiones desde una página.
- Si NLnet reabrió convocatorias.
