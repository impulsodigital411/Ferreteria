# Guía para desarrolladores — MyA – La Ferretera

MyA centraliza ventas, inventario y caja para dos sucursales ampliables. La fase 1 prepara acceso, permisos, sucursales y configuración según el [plan de entregas](../analisis/plan_entregas.md). El [índice del proyecto](../../README.md#índice-documental) enlaza los documentos vigentes.

## Trabajo con Trello y Git

- El tablero organiza la fase activa en Tareas, En proceso, Revisión/Testeo y Terminadas. La tarjeta explica qué lograr, qué documentos consultar, cuáles son los límites y cómo comprobar el resultado.
- El desarrollador entrega al agente la sección técnica completa. La revisión comprueba los criterios, el diff y las verificaciones reales según [AGENTS.md](../../AGENTS.md). La numeración de tarjetas se conserva en Trello.
- El Markdown es la fuente de trabajo en Git. El PDF maestro de referencia en Trello mantiene un único nombre y su revisión interna. Archivar referencias de ciclos cerrados conserva el historial del tablero.

## Registro de cada funcionalidad

Actualizar la sección del documento de sistema que corresponda al módulo. Crear un documento descriptivo solo si la funcionalidad implementada necesita una referencia propia. En ese caso, enlazarlo en el índice.

| Campo | Qué registrar |
|---|---|
| Ubicación | Archivos y rutas reales, puntos de entrada y ruta de acceso si aplica. |
| Responsabilidades | Qué resuelve la funcionalidad y qué componentes intervienen. |
| Funcionamiento | Flujo, permisos, datos, validaciones y fallos relevantes. |
| Dependencias | Módulos, servicios, tablas y contratos que utiliza. |
| Configuración | Variables por nombre, valores seguros de ejemplo, entorno y condiciones de uso. |
| Pruebas reales | Qué se ejecutó, entorno, resultado y evidencia reproducible sin secretos. |

Consultar [arquitectura](arquitectura.md), [infraestructura](infraestructura.md) y [pruebas](plan_pruebas.md) para los contratos compartidos.
