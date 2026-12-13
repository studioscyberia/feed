# Mapa del proceso

Una página para ubicarte sin leer el resto. Estado al 16 de noviembre de 2026.

## Dónde estás

- El diseño tiene 111 decisiones. Las diez últimas (D102 a D111) son el **giro del territorio**: el mundo se hace fuera de la app, con la IA de cada persona, y lo que se construye es recibirlo, conectarlo y el feed, cuyo inicio es un flujo continuo.
- Hay código que funciona: el recorrido mínimo, de crear un perfil a descargar la carpeta pública (`README.md` de la raíz).
- El giro tiene su propuesta (`territorio.md`), sus contratos, su registro de arquitectura (ADR 0027) y su plan (`plan/10-territorio.md`). **Nada de eso está construido todavía.**

## La ruta

El giro corre por delante de los hitos que quedaban. Son cuatro cortes pequeños; cada uno se puede usar.

```mermaid
flowchart TB
  hoy[Hoy: recorrido mínimo y giro diseñado] --> pt1{{PT1: ¿puede una IA hacer un mundo que pase?}}
  hoy --> c1
  pt1 --> c1[Corte 1 · Tráelo y míralo]
  c1 --> c2[Corte 2 · Publícalo]
  c2 --> c3[Corte 3 · Conéctalo]
  c3 --> c4[Corte 4 · Comparte algo nuevo]
  c4 --> v{{Verificación con cinco personas}}
  v --> resto[Lo que sigue del plan: M1, M2 y M4]
  resto --> post[Después: versión 1.1, posadas y red]
```

| Corte | Qué puede hacer una persona al cerrarlo |
|---|---|
| PT1 | Nada todavía: responde si el formato sirve antes de construir sobre él |
| 1 | Hacer una página con fotos con su IA, traerla y verla funcionar |
| 2 | Verla como un visitante, crear su llave y publicarla en un hosting gratuito |
| 3 | Seguir el mundo de otra persona y ver en su feed lo que comparte. El inicio es ese flujo, por tramos o sin fin |
| 4 | Añadir una nota, una foto o una oferta sin volver a la IA |

## Cómo se trabaja

1. **Cada tarea:** un agente toma su ficha, construye, te deja una pieza de 2 a 10 líneas, otro agente revisa y se integra.
2. **Al cerrar el corte 4:** se verifica todo, lo prueban cinco personas que no programan y tú publicas un mundo de verdad.
3. **Tú decides** lo que esté abierto. Los agentes no cambian decisiones.

## Lo que te toca ahora

1. Leer `territorio.md` y decir si algo no quedó como lo pensabas.
2. Escribir tu pieza del contrato: `OfferContact` en `src/contracts/datos.ts`.
3. Confirmar los cambios de esta sesión con un commit.
4. Abrir hasta tres sesiones con los encargos del final de `plan/10-territorio.md`. Recomendados: PT1, T1-E1 y T1-W1.

## Lo que sigue abierto

| Punto | Dónde |
|---|---|
| A10: si un mundo publicado puede conectarse a servidores que declara | `decisiones.md`; lo prepara la tarea T3-SG1 |
| A02: el piso legal antes de abrir la red | `decisiones.md` |
| Las 13 piezas tuyas por reescribir | `aprendizaje/pendientes.md` |
| Falta una salida explícita para quitar el feed de un navegador ajeno | D114 de `decisiones.md`: el guardado en OPFS ya evita perder lo no guardado (P23), pero el perfil queda en ese navegador |

## Si quieres más detalle

| Pregunta | Dónde |
|---|---|
| ¿Qué es el proyecto? | `vision.md` y `territorio.md` |
| ¿Qué está decidido? | `decisiones.md` |
| ¿Qué hace cada tarea del giro? | `plan/10-territorio.md` |
| ¿Qué hace cada tarea del resto? | `plan/00-indice.md` y `plan/09-consolidacion.md` |
| ¿Dónde va el trabajo? | `plan/estado.md` |
