# Mapa del proceso

Una página para ubicarte sin leer el resto. Estado al 15 de noviembre de 2026.

## Dónde estás

El diseño está cerrado: 101 decisiones, la arquitectura y un plan de 100 tareas. **No hay código ni commits todavía.**

## La ruta

```mermaid
flowchart TB
  hoy[Hoy: diseño cerrado] --> arr[Arranque: 6 encargos]
  arr --> m0[M0 · Esqueleto · 26 tareas]
  m0 --> m1[M1 · Lector · 29 tareas]
  m1 --> m2[M2 · Lentes · 16 tareas]
  m2 --> m3[M3 · Mundo · 17 tareas]
  m3 --> m4[M4 · Exploración · 12 tareas]
  m4 --> post[Después: versión 1.1 y red]
  m1 -.-> a1([Alfa: solo tú])
  m2 -.-> a2([Alfa invitada: pocas personas])
  m3 -.-> a3([Beta pública, tras revisión de seguridad])
  m4 -.-> a4([Versión 1.0: cualquiera])
```

| Hito | Qué entrega |
|---|---|
| M0 | El recorrido mínimo: crear un perfil, leer una fuente, guardar, publicar una página. Y el kit para crear tu mundo con tu IA |
| M1 | Leer fuentes reales, escribir, compartir desde el teléfono, copias de resguardo |
| M2 | Elegir cómo mirar lo que llega, ver por qué aparece cada cosa, enlazar |
| M3 | Tu página: plantillas ajustables, publicar, seguir otros mundos, sobres |
| M4 | Mapa, vecindarios, anillos y posadas |

## Cómo se trabaja

1. **Cada tarea:** un agente toma su ficha, construye, te deja una pieza de 2 a 10 líneas, otro agente revisa y se integra.
2. **Al cerrar un hito:** se verifica todo, lo prueban cinco personas que no programan y tú lo usas de verdad.
3. **Tú decides** lo que esté abierto. Los agentes no cambian decisiones.

## Lo que te toca ahora

1. Hacer el primer commit.
2. Confirmar los nombres de las carpetas del perfil (`TODO(human)` en `arquitectura/contratos/perfil.ts`).
3. Abrir hasta tres sesiones con los encargos del final de `plan/00-indice.md`.

## Si quieres más detalle

| Pregunta | Dónde |
|---|---|
| ¿Qué es el proyecto? | `mapa.html`, `vision.md` |
| ¿Qué está decidido? | `decisiones.md` |
| ¿Qué hace cada tarea? | `plan/00-indice.md` y `plan/09-consolidacion.md` |
| ¿Dónde va el trabajo? | `plan/estado.md` |
