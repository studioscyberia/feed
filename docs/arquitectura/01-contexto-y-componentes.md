# Contexto, contenedores y componentes

Niveles 1, 2 y 3 del modelo C4. Los contratos citados están en `contratos/`.

## Nivel 1: contexto

```mermaid
flowchart TB
  persona([La persona])
  visitante([Visitante o lector de feeds])
  otro([Otra persona con su mundo])
  subgraph sistema [El sistema]
    perfil[(Perfil portátil)]
    app[App y extensión]
    rec[Recolector]
  end
  fuentes[(Fuentes: feeds, APIs abiertas, páginas)]
  espejos[(Espejos: carpeta, GitHub)]
  hosting[(Hosting estático)]
  ia[(IA de la persona: su cuenta o un modelo local)]
  mundos[(Otros mundos publicados)]

  persona -->|lleva y abre| perfil
  persona -->|usa| app
  app <--> perfil
  app -->|pide| fuentes
  rec -->|pide| fuentes
  rec -->|deja sedimento| espejos
  app <-->|sincroniza| espejos
  app -->|publica| hosting
  app -.->|opcional| ia
  hosting --> visitante
  hosting --> otro
  mundos -->|red cero| app
```

| Actor o sistema externo | Relación | Qué pasa si falta |
|---|---|---|
| La persona | Dueña del perfil. La única que puede actuar como su mundo. | — |
| Fuentes | Se leen; nunca se escribe en ellas. | El feed muestra lo ya recolectado y lo del territorio. |
| Espejos | Guardan copias. No tienen la llave. | El perfil sigue en su carpeta o maleta. El indicador de resguardo avisa. |
| Hosting estático | Sirve la carpeta pública. | El mundo no se ve desde fuera; nada se pierde. |
| IA | Opcional. Recibe solo lo que la persona decide enviar. | Todo funciona; no hay sugerencias. |
| Otros mundos | Se leen por su carpeta estática. | No hay convergencias ni entradas de esos mundos. |
| Tiendas de extensiones | Canal de distribución de la extensión. | La extensión se instala por distribución propia o en modo desarrollador. |

## Nivel 2: contenedores

Un *contenedor*, en C4, es un programa que corre por separado. No tiene que ver con Docker.

```mermaid
flowchart LR
  subgraph navegador [Navegador de la persona]
    pwa[App web<br>Svelte]
    sw[Service worker]
    caja[Caja aislada<br>del mundo]
    ext[Extensión<br>pieza de núcleo]
    opfs[(Copia de trabajo<br>OPFS o memoria)]
  end
  subgraph equipo [Equipo de la persona]
    carpeta[(Carpeta del perfil<br>o maleta)]
    cli[Orden de terminal<br>recolector, maleta, verificación]
  end
  subgraph terceros [Terceros, sin llave]
    gh[(Espejo en GitHub)]
    tarea[Tarea programada<br>recolector]
    host[(Hosting estático)]
  end
  pwa <--> opfs
  pwa <-->|carpeta o maleta| carpeta
  pwa -->|puente| caja
  pwa <-->|mensajes| ext
  sw -.-> pwa
  cli <--> carpeta
  pwa <-->|API| gh
  tarea --> gh
  pwa -->|publica| host
```

| Contenedor | Responsabilidad | Tecnología | Corre con la llave |
|---|---|---|---|
| App web | Interfaz: entrar, feed, mapa, territorio, mundo, ajustes con vista previa, resguardo | Svelte 5, Vite | Sí, mientras la persona está dentro |
| *Service worker* | Sirve la app sin conexión. Solo cambia de versión cuando la persona lo acepta | A mano | No |
| Caja aislada del mundo | Ejecuta el código del mundo sin red y con la vista pública | iframe con `sandbox` | No |
| Extensión | Guardar página, citar selección, transporte de peticiones | WXT | No |
| Orden de terminal | Recolectar en el equipo, empacar y desempacar, verificar, migrar | Node | Solo para sellar o firmar si la persona da su frase |
| Tarea programada | Recolectar cada hora en un espejo | El mismo recolector, en Actions | No |
| Copia de trabajo | El perfil dentro del navegador mientras se usa | OPFS; memoria en "equipo ajeno" | — |

## Nivel 3: componentes

Cada componente es un paquete del repositorio (ver `../ingenieria.md`). La flecha significa "depende de". Los componentes **puros** no tocan red, disco ni reloj: reciben datos y devuelven datos.

```mermaid
flowchart TB
  contratos[contracts]
  nucleo[core<br>puro]
  identidad[identity]
  almacenes[stores]
  indice[index]
  recoleccion[collector y connectors]
  feed[feed<br>puro]
  mundo[world]
  publicador[publisher]
  ia[ai]
  red[network]
  plugins[plugins]
  app[app]
  ext[extension]
  cli[cli]

  nucleo --> contratos
  identidad --> nucleo
  almacenes --> contratos
  indice --> nucleo
  feed --> nucleo
  recoleccion --> nucleo
  mundo --> nucleo
  publicador --> mundo
  publicador --> identidad
  red --> identidad
  ia --> nucleo
  plugins --> contratos
  app --> feed & indice & almacenes & identidad & mundo & publicador & recoleccion & ia & red & plugins
  ext --> recoleccion
  cli --> recoleccion & almacenes & identidad
```

### `contracts`: contratos

| | |
|---|---|
| Responsabilidad | Los tipos de `contratos/*.ts`, sus validadores y los archivos dorados del formato. Nada más. |
| Datos que posee | Ninguno. Define la forma de todos. |
| Interfaces | Exporta tipos y esquemas de validación; genera JSON Schema para otros lenguajes y para agentes. |
| Modos de falla | Un cambio incompatible rompe a todos los demás. Se protege con archivos dorados: cualquier cambio que altere un archivo dorado exige subir la versión de esquema y escribir una migración. |

### `core`: núcleo (puro)

| | |
|---|---|
| Responsabilidad | Leer y escribir nodos (`Codec`), canonicalizar y calcular hashes, migrar esquemas, retener, caducar hacia el humus, planificar la sincronización (`PlanSync`). |
| Datos que posee | Ninguno en reposo. Opera sobre lo que recibe. |
| Interfaces | `Codec`, `Migration`, `Retain`, `PlanSync` (`datos.ts`, `perfil.ts`). |
| Modos de falla | **Archivo ilegible:** no se descarta; se informa y se deja intacto. **Versión de esquema más nueva que la app:** se lee sin tocar y no se reescribe. **Campos desconocidos:** se conservan. **Conflicto de sincronización:** se guardan ambas versiones (`keep-both`); nunca gana una en silencio. |

### `identity`: identidad

| | |
|---|---|
| Responsabilidad | Crear la semilla y sus 24 palabras, derivar llaves de faceta, abrir y cerrar el llavero, firmar, verificar, guardar secretos, generar el documento de identidad. |
| Datos que posee | `keyring.json`. En memoria, y solo con el perfil abierto: la semilla y las llaves. |
| Interfaces | `Signer`, `Verifier`, `Keyring`, `IdentityDocument` (`perfil.ts`). |
| Modos de falla | **Frase equivocada:** falla el descifrado autenticado; no se distingue de un llavero dañado y así se dice. **Frase olvidada:** se recupera con las 24 palabras. **Palabras perdidas y frase olvidada:** la identidad se pierde; los datos legibles no (D22). **Prueba de tipo desconocido:** se informa como desconocida, no como inválida. **Equipo comprometido:** fuera del alcance; ver `03-amenazas.md`. |

### `stores`: almacenes

| | |
|---|---|
| Responsabilidad | Un adaptador por tipo de almacén: memoria, OPFS, carpeta local, sistema de archivos de Node, API de GitHub, maleta. Y la sincronización que aplica un plan. |
| Datos que posee | Ninguno propio: son la puerta a los datos. La base de cada sincronización vive en `.rz/sync/`. |
| Interfaces | `Store`, `Bundler`, `SyncResult`, `BackupStatus` (`perfil.ts`). |
| Modos de falla | **Sin conexión:** `offline`; la app sigue con la copia de trabajo. **Límite de la API:** `rate-limited` con tiempo de espera. **El navegador borró la copia de trabajo:** se detecta al abrir (falta el manifiesto) y se ofrece volver a abrir desde el origen o un espejo. **Escritura a medias en un almacén sin lotes atómicos:** `apply` informa hasta dónde llegó; la sincronización se puede repetir sin daño. **Permiso de carpeta revocado:** `denied`; se pide de nuevo. **USB retirada con escritura pendiente:** el indicador de resguardo pasa a "en riesgo" y la copia de trabajo conserva lo no guardado. |

### `index`: índice

| | |
|---|---|
| Responsabilidad | Mantener en memoria el grafo y la búsqueda de texto, y responder consultas. |
| Datos que posee | Una caché: la instantánea en `.rz/index`. Se puede borrar siempre. |
| Interfaces | `Index`, `TerritoryView` (`feed.ts`). |
| Modos de falla | **Instantánea vieja o dañada:** se descarta y se reconstruye. **Perfil demasiado grande para la memoria:** se mide con el presupuesto de rendimiento; el ADR 0010 dice cuándo cambiar de estrategia. |

### `collector` y `connectors`: recolección

| | |
|---|---|
| Responsabilidad | Recorrer las fuentes que tocan, elegir transporte, llamar al conector, escribir sedimento y estado, borrar el sedimento caducado. Los conectores convierten cada tipo de fuente en ítems. Los importadores convierten archivos del pasado. |
| Datos que posee | `sediment/`, `feed/state/`. |
| Interfaces | `Collector`, `Connector`, `Transport`, `Importer`, `SourceMatrixEntry` (`recoleccion.ts`). |
| Modos de falla | **CORS:** se prueba el siguiente transporte de la fuente. **Ningún transporte disponible:** la fuente queda marcada con el motivo, visible en la interfaz. **Fuente caída o cambiada:** el error queda en su estado; tras varios seguidos se sugiere pausarla. **Se agotó el presupuesto de la corrida:** las fuentes restantes se dejan para la siguiente. **Contenido hostil en un feed:** se trata como texto; se sanea al mostrar. **Dos recolectores a la vez:** el sedimento se une por líneas; no hay duplicados porque cada ítem tiene clave. |

### `feed`: feed (puro)

| | |
|---|---|
| Responsabilidad | Calcular el aprendizaje desde los actos, extraer aspectos, ejecutar las lentes, componer la edición y calcular la vista previa. |
| Datos que posee | `feed/acts/` (solo se añade), `feed/recipes/`. Las ediciones retenidas son nodos del territorio. |
| Interfaces | `Learn`, `Lens`, `Fold`, `Preview`, `TextTools`, `Workshop` (`feed.ts`). |
| Modos de falla | **Sin sedimento ni fuentes:** la edición trae bloques del territorio y del paquete de fuentes del afuera; nunca una pantalla vacía sin explicación. **Lente desconocida en una receta:** se omite y se avisa; la receta no se reescribe. **Parámetro inválido:** se usa el valor de fábrica y se avisa. **Una lente lenta:** tiene un límite de candidatos; el presupuesto está en `../ingenieria.md`. |

### `world`: mundo

| | |
|---|---|
| Responsabilidad | Derivar el diseño de la marca, cargar el código del mundo en la caja aislada, atender el puente, guardar versiones, aplicar parches. |
| Datos que posee | `world/`. |
| Interfaces | `DeriveTokens`, `WorldApi`, `BridgeRequest`, `SandboxPolicy`, `WorldVersions`, `WorldPatch` (`mundo.ts`). |
| Modos de falla | **El código del mundo falla o se cuelga:** la caja se reinicia; la app no se ve afectada. **El mundo pide algo fuera de la vista pública:** `denied`. **Demasiadas peticiones al puente:** `rate-limited`. **Un parche no aplica limpio:** no se aplica nada y se muestra la diferencia. **Una versión restaurada no carga:** queda la anterior en la bitácora. |

### `publisher`: publicador

| | |
|---|---|
| Responsabilidad | Elegir lo público, comprobarlo, firmarlo y armar la carpeta pública: cáscara, mundo, datos, manifiesto, identidad, feeds y cabeceras. Escribirla en el destino. |
| Datos que posee | Nada en el perfil salvo el registro de lo último publicado, en `.rz/`. |
| Interfaces | `Publisher`, `PublishPlan`, `PublicManifest`, `PublicIndex` (`mundo.ts`). |
| Modos de falla | **Sin firmante:** se puede ver "cómo me ven", no publicar. **Medio ajeno en lo público, nodo sin firma o referencia a algo privado:** bloquea, con el nodo señalado. **El destino falla a medias:** se repite; la escritura es idempotente. **El destino comparte dirección con la app:** aviso; la cáscara mantiene el aislamiento (ADR 0011). |

### `ai`: IA

| | |
|---|---|
| Responsabilidad | Hablar con el modelo que la persona conectó y convertir sus respuestas en sugerencias. |
| Datos que posee | `suggestions/`. |
| Interfaces | `AiAdapter`, `Cartographer`, `SuggestionNode`, `AiPolicy` (`ia.ts`). |
| Modos de falla | **Sin clave o sin conexión:** la función se muestra como no disponible; nada más cambia. **Respuesta mal formada:** se descarta; no se guarda una sugerencia rota. **Inyección de instrucciones:** lo peor es una sugerencia mala, que la persona descarta. **El modelo describe a una persona:** la sugerencia solo admite propuestas sobre nodos y enlaces; un texto libre se muestra como texto, no se guarda como dato de nadie. |

### `network`: red

| | |
|---|---|
| Responsabilidad | Resolver y leer otros mundos, verificar sus pruebas y convertir lo leído en sedimento. Calcular convergencias. |
| Datos que posee | Lo leído entra como sedimento. Las direcciones seguidas son fuentes. |
| Interfaces | `NetworkAdapter`, `ToSediment`, `FindConvergences` (`red.ts`). |
| Modos de falla | **La dirección no es un mundo:** se ofrece seguirla como feed normal. **El hosting no autoriza CORS:** se usa otro transporte. **Firma inválida:** el nodo no entra y se avisa. **Faceta retirada:** el nodo entra marcado como "firmado por una llave retirada". **Esquema más nuevo:** se lee lo que se entiende. |

### `plugins`: anfitrión de plugins

| | |
|---|---|
| Responsabilidad | Registrar módulos, comparar su manifiesto con lo concedido y entregarles un contexto recortado a sus permisos. |
| Datos que posee | `plugins/grants.json`. |
| Interfaces | `PluginManifest`, `Permission`, `PluginHost`, `PluginContext` (`plugins.ts`). |
| Modos de falla | **Permiso no concedido:** el módulo no se activa. **Cambió el hash del código:** se vuelve a pedir permiso. **Un módulo falla:** se desactiva; el núcleo sigue (prueba n−1). |

### `app`, `extension` y `cli`

| Componente | Responsabilidad | Modos de falla |
|---|---|---|
| `app` | Componer todo lo anterior en la interfaz. Mantener visible el indicador de resguardo y el estado de la sesión (dentro, fuera, con o sin llave). | **Cierre inesperado del navegador:** la copia de trabajo queda; al volver se ofrece continuar o descartar. En "equipo ajeno" la copia vive en memoria y se pierde lo no guardado: se avisa al entrar. |
| `extension` | Responder a `ExtensionRequest`. Solo acepta mensajes de la dirección de la instancia de la persona. Primer gesto construido: leer el sitio que se está viendo y ofrecérselo a la app (`ExtensionOffer`, ADR 0029). Segunda extensión, aparte: señalar una entrada y ofrecerle a la app la receta que se deduce (`ExtensionOffer` de tipo `recipe`, ADR 0030). Esa misma extensión atiende además `ExtensionRequest` de tipo `render` (abre la página en una pestaña en segundo plano en los sitios que la persona autorizó y devuelve el documento ya pintado, ADR 0031). | **Mensaje de otro origen:** se ignora. **La tienda retira la extensión:** queda la distribución propia; la app sigue con los otros transportes. |
| `cli` | Las mismas operaciones sin navegador. | **Versión distinta de la de la app:** compara la versión de esquema antes de escribir. |
