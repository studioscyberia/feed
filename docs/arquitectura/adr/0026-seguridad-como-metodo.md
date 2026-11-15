# ADR 0026: Seguridad como método

- **Estado:** Aceptado (2026-11-12). Complementa `03-amenazas.md`.
- **Decisiones:** D94, D96, D84. Punto de mejora C13.
- **Contrato:** `OutboundEntry`, `EntryReview` en `contratos/perfil.ts`

## Contexto

El modelo de amenazas salió de pensar en actores. Es bueno, pero depende de la imaginación de quien lo escribe, no cubre la privacidad con método y no dice cómo se mantiene. Un proyecto para todo el mundo necesita un método que cualquiera pueda repetir.

## Opciones

1. Mantener la lista de amenazas y revisarla en cada hito.
2. Adoptar un conjunto de métodos, cada uno con su momento y su comprobación.

## Decisión

Opción 2. Nueve prácticas:

| Práctica | Cuándo | Cómo se comprueba |
|---|---|---|
| **STRIDE por elemento:** recorrer cada componente y cada flecha del diagrama con seis preguntas | En la verificación de cada hito | El modelo, dibujado con Threat Dragon, vive en `docs/seguridad/` y se actualiza en el mismo cambio que la arquitectura |
| **LINDDUN:** el mismo recorrido para la privacidad | Antes de M3 (facetas y publicar) | `docs/seguridad/privacidad.md` |
| **Regla de dos para la IA:** ninguna función reúne contenido no confiable, datos privados y capacidad de cambiar algo o de comunicarse fuera | En cada función de IA | Una línea en su ficha y una prueba con un texto hostil |
| **Casos de abuso:** una línea por función sobre cómo se usaría para dañar | En cada ficha nueva | Campo de la ficha |
| **Lista ASVS** de OWASP como control | En M1 y en M4 | Lista marcada en la verificación |
| **Entradas hostiles:** archivos hechos para romper cada lector | En los carriles de almacenes, recolección y red | `pnpm test:hostile` |
| **Cadena de suministro:** una semana de espera para versiones nuevas, instalación sin scripts, lista de materiales y procedencia firmada de cada lanzamiento | En el andamiaje y en cada lanzamiento | `pnpm check:supply` |
| **Divulgación:** un archivo que dice cómo avisar de un fallo y en cuánto tiempo se responde | En el andamiaje | Existe `SECURITY.md` |
| **Revisión externa** de identidad, cifrado y caja aislada | Antes de la beta pública | Informe recibido y hallazgos altos cerrados |

Y dos piezas de producto que son también controles:

- **Registro de salidas.** Cada petición a la red se anota en el equipo con su propósito y su servidor, y la persona puede verla. No guarda direcciones completas ni contenido, no viaja y se borra en "equipo ajeno".
- **Revisión de entrada.** Ver ADR 0022.

## Efectos

- La seguridad deja de ser una fase final: cada hito trae su parte.
- Seis amenazas nuevas entran al modelo (21 a 26), entre ellas el perfil hostil y la puerta falsa.
- La revisión externa cuesta dinero o exige una subvención. Sin ella no hay beta pública: es la condición que protege a quien no puede juzgar el código.
- Algo más de trabajo por ficha: una línea de abuso y, donde toca, una prueba hostil.

## Pruebas de principios.md

- **Dos preguntas:** qué pasa de verdad: se comprueba con archivos hostiles, no con buenas intenciones.
- **Salvaguarda 3:** seguridad y piso legal.
- **Líneas:** 4 (se ve lo que sale) y 7 (prudencia). **Peligro que vigila:** Claridad (la seguridad como policía: son comprobaciones del código, no permisos sobre las personas).
