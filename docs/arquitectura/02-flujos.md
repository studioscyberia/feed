# Flujos clave

Diagramas de secuencia de los diez flujos que sostienen el sistema. Cada uno cita las decisiones que implementa y el contrato que usa.

## 1. Entrar al perfil (D62)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant O as Origen (carpeta o maleta)
  participant C as Copia de trabajo
  participant I as Identidad
  P->>A: Abre su perfil y elige "equipo propio" o "equipo ajeno"
  A->>O: Lee profile.json
  alt esquema más nuevo que la app
    A-->>P: "Este perfil lo escribió una versión más nueva": solo lectura
  else
    A->>C: Copia el perfil (ajeno: en memoria)
    A->>A: Reconstruye o restaura el índice
    A-->>P: Dentro, sin llave: puede leer
  end
  P->>A: Escribe su frase
  A->>I: unlock(frase)
  I-->>A: Firmante (o error: frase equivocada o llavero dañado)
  A-->>P: Dentro, con llave: puede actuar
```

Al cerrar: se guarda lo pendiente en el origen; en "equipo ajeno" se borra la copia y la caché de la app. Contrato: `Door`, `Session` (`perfil.ts`).

## 2. Recolectar, sedimentar, plegar y mostrar (D58, D60, D69)

```mermaid
sequenceDiagram
  participant R as Recolector
  participant T as Transporte
  participant K as Conector
  participant S as Almacén
  participant F as Feed (puro)
  actor P as Persona
  loop cada fuente que toca
    R->>R: Elige el primer transporte disponible de la fuente
    R->>K: collect(fuente, contexto)
    K->>T: fetch(petición condicional)
    T-->>K: respuesta o error (cors, blocked…)
    K-->>R: ítems, estado, fuentes descubiertas
    R->>S: Añade líneas a sediment/<fuente>/<día>.jsonl
  end
  R->>S: Borra el sedimento caducado
  P->>F: Abre el feed
  F->>F: learn(actos) → estado de aprendizaje
  F->>F: fold(sedimento, territorio, receta, estado, semilla)
  F-->>P: Edición: bloques con el porqué de cada entrada
```

El recolector es el mismo en la app, en el equipo y en la tarea programada. Solo cambia el transporte y el almacén. Contratos: `Collector`, `Connector`, `Transport`, `Fold`.

## 3. Responder: retener, citar, enlazar, "más / menos" (D32, D33, D51)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant N as Núcleo
  participant S as Almacén
  P->>A: "Retener" sobre una entrada
  A->>N: retain(ítem) → nodo Fragment con procedencia
  A->>S: Escribe territory/nodes/…  y añade el acto a feed/acts/
  P->>A: "Más de esto" sobre un aspecto
  A->>S: Añade el acto (more, aspecto)
  Note over A,S: No se guarda ningún rasgo de la persona. El aprendizaje se recalcula desde los actos.
```

Solo estos actos explícitos alimentan el aprendizaje. Abrir, mirar o detenerse no cuenta.

## 4. Ajustar con vista previa de consecuencias (D39, D69)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant F as Feed (puro)
  P->>A: Cambia una receta, pausa una fuente o silencia un aspecto
  A->>F: preview(antes, después)
  F->>F: fold(antes) y fold(después), misma semilla
  F-->>A: Diferencia: qué entra, qué sale, cuánto aporta cada lente
  A-->>P: Muestra la diferencia
  alt la persona acepta
    A->>A: Guarda el cambio
  else descarta
    A->>A: No cambia nada
  end
```

La misma vista previa sirve para aceptar una sugerencia de receta de la IA y para actualizar la instancia (flujo 10).

## 5. Resguardar y sincronizar (D59)

```mermaid
sequenceDiagram
  participant A as App
  participant L as Copia de trabajo
  participant E as Espejo
  participant N as Núcleo
  A->>L: list()
  A->>E: list()
  A->>N: planSync(local, remoto, base, alcance)
  N-->>A: Plan: copias, borrados, uniones de líneas, conflictos
  alt hay conflictos
    A->>L: Guarda ambas versiones (…conflict-<equipo>)
    A-->>A: Aviso visible; nada se pierde
  end
  A->>E: apply(operaciones)
  A->>L: apply(operaciones)
  A->>L: Guarda la base nueva en .rz/sync/
```

El plan es una función pura y se prueba con propiedades: *nunca desaparece una versión que alguno de los dos lados tenía*.

## 6. Construir el mundo (D41–D44, D64, D77, D81)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant W as Mundo
  participant C as Caja aislada
  participant I as IA (opcional)
  P->>A: Elige una marca
  A->>W: deriveTokens(marca) → valores de diseño
  A->>W: Crea el primer mundo desde una plantilla con esos valores
  P->>A: Edita en el editor de código, o pide un cambio a la IA
  opt con IA
    A->>I: suggestWorldPatch(pedido)
    I-->>A: Sugerencia con un parche
    A-->>P: Muestra la diferencia del parche
  end
  A->>C: Carga el mundo con la vista pública
  C-->>P: Vista previa
  P->>A: Guarda
  A->>W: snapshot() → hash; crea un nodo DesignChange (antes, después)
```

El parche de la IA nunca se aplica solo: el código del mundo es una zona que siempre pide aprobación (D47).

## 7. Publicar y "cómo me ven" (D26, D45, D68, D78)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant U as Publicador
  participant I as Identidad
  participant H as Hosting
  P->>A: "Cómo me ven"
  A->>U: plan(perfil, sin firmante)
  U-->>A: Carpeta pública en memoria y lista de problemas
  A-->>P: La muestra en la caja aislada, como la verá un visitante
  P->>A: "Publicar" (exige estar dentro con llave)
  A->>U: plan(perfil, firmante)
  U->>I: Firma cada nodo público y el documento de identidad
  alt hay problemas que bloquean
    U-->>P: Medio ajeno, nodo sin firma o referencia privada, con el nodo señalado
  else
    U->>H: publish(plan): cáscara, mundo, datos, mundo.json, feeds, identidad
    U-->>P: Publicado
  end
```

## 8. Seguir otro mundo y hallar convergencias (D68)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant R as Red (estática)
  participant M as Otro mundo
  participant F as Feed
  P->>A: Pega una dirección
  A->>R: resolve(dirección)
  R->>M: Lee mundo.json e identity.json
  alt es un mundo
    A->>A: Crea una fuente de tipo "world"
  else no lo es
    A->>A: Busca un feed normal en esa dirección
  end
  loop en cada recolección
    R->>M: Lee data/index.json y los nodos nuevos
    R->>R: Verifica las pruebas
    R->>A: Entran como sedimento, marcados con su mundo
  end
  A->>F: findConvergences(citas de los mundos seguidos, las mías)
  F-->>P: "Esto lo citan A y B": con la ruta visible, sin contador
```

## 9. Una sugerencia de la IA (D47, D48)

```mermaid
sequenceDiagram
  actor P as Persona
  participant A as App
  participant C as Cartógrafa
  participant M as Modelo de la persona
  participant S as Almacén
  P->>A: "¿Con qué se conecta esto?"
  A->>C: suggestLinks(nodo)
  C->>M: Instrucciones de la app + material marcado como no confiable
  M-->>C: Propuesta con forma fija (enlaces entre nodos)
  C->>C: Valida la forma; descarta lo que no encaje
  C->>S: Escribe en suggestions/ con estado "pending"
  A-->>P: Sugerencias con su ruta
  alt acepta o edita
    P->>A: Acepta
    A->>S: Crea el enlace en el territorio; marca la sugerencia
  else descarta
    A->>S: Marca la sugerencia como descartada
  end
```

## 10. Actualizar la instancia (D63)

```mermaid
sequenceDiagram
  actor P as Persona
  participant G as Su copia del repositorio
  participant D as Su despliegue
  participant W as Service worker
  participant A as App
  P->>G: Trae los cambios del proyecto a su copia (acto suyo)
  G->>D: Construye y despliega (version.json nuevo)
  A->>D: Al abrir, compara version.json con la versión en uso
  A-->>P: "Hay una versión nueva en tu instancia": cambios, permisos nuevos, cómo volver atrás
  alt acepta
    A->>W: Activa la versión nueva; conserva la anterior
  else pospone
    A->>A: Sigue con la versión en uso
  end
  opt algo va mal
    P->>A: "Volver a la anterior"
    A->>W: Activa la versión conservada
  end
```

La app solo consulta su propia dirección. Buscar una versión nueva en el repositorio de origen es un botón, no una consulta automática.
