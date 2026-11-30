# Decisiones provisionales de la construcción

Escritas el 15 de noviembre de 2026 mientras se construía el recorrido mínimo (ver `plan/estado.md`). Cada una es una elección **del constructor, no del usuario**: la más simple que respeta `principios.md`. Ninguna toca `decisiones.md`. Para pasar a ser definitiva, el usuario la confirma y se registra allí; si no, se revisa al abrir M1.

Formato: **qué se hizo** · por qué · qué cuesta · cómo se deshace.

## Estructura y herramientas

| # | Decisión | Por qué / costo |
|---|---|---|
| P01 | **Un solo paquete** (`src/` con una carpeta por módulo: `core`, `identity`, `stores`, `feed`, `collector`, `publisher`, `world`, `profile`, `app`) en vez del monorepo de paquetes de `ingenieria.md`. | Un espacio de trabajo con 17 paquetes no sirve a un recorrido. Cada carpeta corresponde a un paquete del plan, así que partirlos después es mover carpetas. No hay aún lint de fronteras («puro» no importa red ni disco): se respeta a mano. |
| P02 | Los contratos se **movieron con `git mv`** a `src/contracts/` (como pide M0-C2), pero **sin Zod, sin JSON Schema y sin archivos dorados**. Solo se reexportan cinco (`datos`, `perfil`, `feed`, `recoleccion`, `mundo`). El codec valida lo mínimo (que sea objeto con `id`, `type`, `schema`). | Los validadores no sirven al recorrido. Costo: una maleta con un nodo mal formado entra y falla más tarde. |
| P03 | **TypeScript 6**, no 7. | `svelte-check` aún no soporta TS 7. |
| P04 | Sin Playwright, sin axe, sin ESLint/Prettier, sin integración continua, sin `check:*` salvo `check:pending`. | No sirven al recorrido. El recorrido se probó en Vitest (`src/profile/journey.test.ts`) **y a mano en el navegador**. La accesibilidad **no** se midió con herramienta: ver el informe. |
| P05 | Git: identidad solo en este repositorio, nombre «Claude», correo `noreply@anthropic.com`. | El encargo traía `<TU NOMBRE>` y `<TU CORREO>` sin sustituir. Cámbialos con `git config user.name` / `user.email` si quieres. |

## Formato y datos

| # | Decisión | Por qué / costo |
|---|---|---|
| P06 | Los **metadatos de un nodo en Markdown van como JSON** entre dos líneas `---`, no como YAML. | JSON es YAML válido y evita una dependencia de YAML. Cualquier editor lo abre. Cuesta un poco de legibilidad. |
| P07 | **Retener** produce un `Fragment` de tipo `link` (título, dirección, extracto de hasta 400 caracteres como cita en Markdown y atribución). `Quote` queda implementado en `makeRetain` pero la interfaz no lo usa. | `Quote` no tiene campo de título y el diseño de la interfaz lo necesita; el extracto breve + enlace sigue siendo cita por referencia (D45). |
| P08 | `Retain` necesita un identificador nuevo y el contrato no lo recibe: se usa `makeRetain(newId)`, que inyecta la fábrica de ids. | El contrato `Retain` es una función pura de tres argumentos; un id no es puro. **Un contrato estorbó** (ver M0-V1). |
| P09 | Las pruebas (firmas) **no se guardan en el perfil**: se firma al publicar y la firma va solo en la carpeta pública. Se firma la **vista pública** de cada nodo, no el nodo completo. | Firmar el nodo entero publicaría su procedencia interna. Cada publicación firma de nuevo (Ed25519 es determinista, así que no cambia salvo `created`). |
| P10 | `Zone` no tiene bandera «pública» en el contrato: toda zona declarada en `world.json` cuenta como pública. El perfil nuevo trae una, `shared`, que la interfaz aún no usa. | Elegí no cambiar el contrato. Si la persona quisiera zonas privadas, hace falta un acuerdo. |
| P11 | `WorldManifest.current` (instantánea del mundo) es el hash del diseño derivado, porque en M0 el mundo no tiene código propio. | Sin versiones del mundo (D81) todavía. |
| P12 | Una sola faceta (índice 0) con el nombre que la persona escribe; no se crea `FacetNode`. | Suficiente para firmar y para `identity.json`. |
| P13 | Los nombres de carpetas del perfil **se quedan en inglés**, como pediste. | Sigue siendo un `TODO(human)` en `src/contracts/perfil.ts`. |

## Identidad y llavero

| # | Decisión | Por qué / costo |
|---|---|---|
| P14 | La frase se pide **al crear** el perfil, no «cuando hay algo que proteger» (D97). | Hacerlo después añade un flujo (crear la llave a mitad de camino) que el recorrido no necesita. Cambiar a diferido es hacer opcional ese paso. |
| P15 | Las 24 palabras usan la **lista en español** de BIP-39. | Más cercana a quien escribe. Cuesta interoperar con herramientas que solo conozcan la lista en inglés; la semilla es la misma (el vector oficial en inglés está probado). |
| P16 | **Costo de derivación de la frase: 2^16** (no el 2^18 por defecto de age). Se abren dos cajas (semilla y secretos), así que abrir son dos derivaciones: ~0,9 s en Node, ~1,8 s medidos en el navegador. | Con 18, abrir tardaba ~4,5 s en el navegador y rompía el presupuesto de 0,5 a 2 s. Cada caja lleva su factor: subirlo después no rompe llaveros ya creados. |
| P17 | Firmas con `@noble/curves` (Ed25519), no con WebCrypto. | Corre igual en Node, donde se prueba. El plan permite `noble` «para lo que el navegador no trae»; WebCrypto Ed25519 aún varía entre navegadores. |

## Recolección y red

| # | Decisión | Por qué / costo |
|---|---|---|
| P18 | **Solo existe el transporte `collector`**: la app habla con un recolector local (`server/proxy.mjs`), que sirve también la app (`pnpm start`). No hay transporte `direct` ni extensión. | Casi ningún sitio autoriza CORS, así que `direct` no leería casi nada. Cuesta que la app solo funciona abierta con `pnpm start` o `pnpm dev`; una instancia en hosting estático no podría traer fuentes. |
| P19 | El recolector solo escucha en `127.0.0.1`, exige que el `Host` sea local (contra *DNS rebinding*) y rechaza peticiones con `Sec-Fetch-Site` distinto de `same-origin` (contra otra página que quiera usarlo). Tope de 2 MB y 15 s. Pruebas en `server/proxy.test.ts`. | Es lo único que hace peticiones por la persona. No filtra direcciones privadas: es el equipo de la persona y solo la propia app lo puede llamar. |
| P20 | Política de contenido estricta en la versión construida (`connect-src 'self'`, sin scripts de terceros). En desarrollo (`pnpm dev`) no se aplica. **No** se activa Trusted Types. | Cumple la puerta 12 en lo esencial. Trusted Types queda para M1: la app no usa `{@html}` ni `innerHTML`. |
| P21 | El sedimento solo guarda **texto llano**: todo el marcado de la fuente se descarta al leer (no se «sanea»). | Elimina la clase de problemas de HTML ajeno. Cuesta que no se vean enlaces ni énfasis dentro de los resúmenes. |
| P22 | El sedimento caduca a los **30 días** (de `profile.json`) y se borra al actualizar; no hay humus. | Basta para que «lo que llega caduca» sea cierto. |

## Perfil, maleta y puerta

| # | Decisión | Por qué / costo |
|---|---|---|
| P23 | **Reemplazada por D114 (2026-11-30): el navegador ya guarda en OPFS.** Lo que sigue es lo que decía la versión de M0. La **copia de trabajo vive en memoria**, no en OPFS. La maleta `.mundo` es la única persistencia. Si cierras o recargas la pestaña sin guardar, **se pierde lo no guardado**; el navegador avisa antes de cerrar y el indicador de resguardo lo dice. Por eso «equipo propio / ajeno» no existe: no queda nada en el navegador. | OPFS multiplica los casos (Firefox, WebKit, persistencia). El diseño dice que la maleta es el hogar; el costo es riesgo de pérdida. **Es lo primero que conviene hacer en M1.** |
| P24 | La maleta va **sin sellar** y en **una sola parte** (`core`); la cabecera `bundle.json` va dentro del ZIP y `parts[0].hash` resume el contenido (rutas + huellas). La semilla y los secretos sí van cifrados con age dentro de `keyring.json`. | ADR 0024 pide maleta en dos partes y sellada; M0-S4 dice «sin sellar». Con 200 imágenes habría que partirla (M1). |
| P25 | La **revisión de entrada** es mínima: valida rutas, número y tamaño de archivos y versión de esquema **antes de descomprimir**, y rechaza versiones futuras. No avisa de llavero, permisos ni espejos plantados (M0-K2 completo queda fuera). | Una maleta que tú misma guardaste no necesita más; una ajena sí. **No abras maletas ajenas hasta que exista K2.** |
| P26 | `ProfileSession` cumple solo una parte del contrato `Session` (sin `outbound`, `rescueSheet` ni `sync`). Sin hoja de rescate (M0-I3), sin «mundo en un texto» ni kit (M0-K1, M0-K2). | Fuera del recorrido. |
| P27 | La interfaz llama a `src/profile/operations.ts`, que hace de «intenciones» (M0-SF1 en versión mínima), pero sin los contratos `Intents`/`Surface`. | Mantiene el principio (pantallas no hablan con el núcleo) sin la capa completa. |
| P28 | Los textos viven en un solo catálogo `src/app/es.json`, no uno por área. Solo español. Hay una prueba de que toda clave usada existe y de que no hay texto literal en los componentes. | Un catálogo por área tiene sentido con varios dueños. |

## Feed

| # | Decisión | Por qué / costo |
|---|---|---|
| P29 | Una sola lente (novedades), **una receta de fábrica** («Novedades de mis fuentes») y el feed usa «la primera receta que haya». Sin receta marcada «por defecto». | Sin selección de recetas todavía. |
| P30 | Una entrada **sin fecha** cuenta con su fecha de recolección (llega «ahora»). | Alternativa: mandarla al final. Con la elección actual una fuente sin fechas parece siempre lo más nuevo la primera vez. Es el `TODO(human)` de la lente. |
| P31 | La edición no se guarda en el perfil (no hay `EditionNode` en disco); cada «Armar otra edición» usa una semilla nueva al azar, y lo ya retenido sale de la edición. | Retener una edición entera (D79) no es parte del recorrido. |
| P32 | El índice (`MiniSearch`) **no existe**: el territorio se lee directo de los archivos. | No hay búsqueda en el recorrido. |
