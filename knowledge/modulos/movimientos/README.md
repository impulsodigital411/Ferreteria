---
scope: [index.html:235-261, app.js:434-456]
---

# Movimientos de stock — Stock e Inventario

Página: `data-section="movimientos"` (`index.html:72`) · Sirve: `renderMoves` (`app.js:434`) · Estado: completo · Acceso: administrador (`index.html:72`).

## Filosofía

Cada cambio de existencias debe explicarse: tipo, cantidad con signo, motivo,
usuario y, si viene de otra operación, el vínculo con esa operación. Anular
revierte el efecto pero conserva el registro.

## Qué hace

Registra entradas, salidas y ajustes de inventario, con indicadores de stock y
trazabilidad por producto, motivo y usuario.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Indicadores de stock | Ver disponibles, stock bajo, agotados y unidades totales | `Bloques/indicadores.md` | completo |
| Listado y filtros | Consultar movimientos por producto, tipo, fecha y estado | `Bloques/listado.md` | completo |
| Registro y anulación | Cargar ajustes manuales y revertirlos sin borrar historial | `Bloques/registro-y-anulacion.md` | completo |

## Estado actual

- Tipos: `Entrada`, `Salida`, `Ajuste` (`index.html:250`); `qty` guarda el signo (`app.js:450`).
- Un registro con `p.stock + delta < 0` se rechaza (`app.js:452`).
- Anular exige movimiento `Vigente`, sin `linked`, y que el stock no quede negativo (`app.js:456`).
- Estado: `Vigente` / `Anulado`.

## Próximas actualizaciones

- Propuesta, no aprobada: unificar "stock bajo" con Reportes. Acá es `stock <= min` (`app.js:435-439`); en el resumen de Reportes es `stock > 0 && stock <= min` (`app.js:612`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- `qty` es negativo en salidas y positivo en entradas.
- `linked` identifica la operación de origen; si existe, no se anula manualmente.
- Anular revierte `product.stock` y marca `Anulado` (`app.js:456`).

## Archivos

- `index.html:236-261` — indicadores, filtros y tabla.
- `app.js:434-456` — render, alta y anulación.
