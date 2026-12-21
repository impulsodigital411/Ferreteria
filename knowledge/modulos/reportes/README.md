---
scope: [index.html:316-331, app.js:599-615]
---

# Reportes — Contabilidad

Página: `data-section="reportes"` (`index.html:84`) · Sirve: `renderReports` (`app.js:599`) · Estado: completo · Acceso: administrador (`index.html:84`).

## Filosofía

Responder preguntas de negocio con datos vigentes del período elegido. Si no
hay datos, el panel lo dice; nunca se rellena un reporte con supuestos ni con
operaciones anuladas.

## Qué hace

Resume ventas, stock y resultados en un rango de fechas, con seis paneles de
análisis y ocho indicadores del período.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Período y resumen | Elegir rango y ver los ocho indicadores del período | `Bloques/periodo-y-resumen.md` | completo |
| Productos más vendidos | Ver los seis artículos con más unidades vendidas | `Bloques/productos-mas-vendidos.md` | completo |
| Ventas por medio de pago | Ver el total vendido por Efectivo, Transferencia, Tarjeta y Mixto | `Bloques/ventas-por-medio-de-pago.md` | completo |
| Valor del inventario | Estimar el stock actual al costo | `Bloques/valor-del-inventario.md` | completo |
| Rentabilidad | Ver el margen bruto estimado de las ventas del período | `Bloques/rentabilidad.md` | completo |
| Stock bajo y agotado | Listar productos activos por debajo del mínimo | `Bloques/stock-bajo-y-agotado.md` | completo |
| Ventas por día | Ver el total de ventas agrupado por fecha | `Bloques/ventas-por-dia.md` | completo |

## Estado actual

- El rango se define con `Desde` y `Hasta` (`index.html:321`); `period()` filtra por `date` (`app.js:600`).
- Ventas y contabilidad solo `Vigente` (`app.js:601`).
- Ocho indicadores en `#reportSummary` (`app.js:612`).
- Seis paneles en `#report-grid` (`index.html:323-330`).
- Es solo lectura: no escribe en `state`.

## Próximas actualizaciones

- Propuesta, no aprobada: unificar el criterio de "stock bajo". El resumen usa `stock > 0 && stock <= min` (`app.js:612`) y el panel usa `stock <= min` (`app.js:613`); Movimientos usa el del panel (`app.js:435-439`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- El período se aplica a todas las fichas; cambiarlo recalcula todo.
- Importes con `money()`; cantidades en unidades; horas no se usan acá.
- Anulados quedan fuera de los cálculos.

## Archivos

- `index.html:317-331` — filtros, resumen y seis paneles.
- `app.js:599-615` — cálculo y render.
