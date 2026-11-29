---
scope: [index.html:285-314, app.js:487-506]
---

# Caja / Finanzas — Contabilidad

Página: `data-section="contabilidad"` (`index.html:83`) · Sirve: `renderAccounting` (`app.js:487`) · Estado: completo · Acceso: administrador (`index.html:83`).

## Filosofía

Un solo libro de caja: ventas y compras lo alimentan solas, y los ajustes
manuales son la excepción. Lo anulado no cuenta, pero sigue visible para saber
que existió.

## Qué hace

Consolida los movimientos generados por ventas y compras, más los manuales, y
muestra saldos por medio de pago.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Indicadores de caja | Ver ingresos, egresos, resultado y saldo por medio de pago | `Bloques/indicadores.md` | completo |
| Listado y filtros | Consultar el origen de cada movimiento y su estado | `Bloques/listado.md` | completo |
| Movimiento manual | Cargar, corregir y anular ingresos o egresos manuales | `Bloques/movimiento-manual.md` | completo |

## Estado actual

- Seis indicadores: ingresos, egresos, resultado y tres saldos (`index.html:291-298`).
- Solo cuentan registros `Vigente` para los KPI (`app.js:487`).
- `origin` puede ser `Venta`, `Compra` o `Manual`.
- Solo los movimientos `Manual` se editan o anulan (`app.js:505-506`).
- Estado: `Vigente` / `Anulado`; `linked` apunta a la operación de origen.

## Próximas actualizaciones

- Propuesta, no aprobada: definir el cierre de caja por día (hoy los saldos son acumulados, `app.js:487-498`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- `type` es `Ingreso` o `Egreso`; `amount` siempre positivo.
- Los movimientos con `origin` distinto de `Manual` son inmutables desde acá.
- Anular conserva la fila y la saca de los cálculos.

## Archivos

- `index.html:286-314` — indicadores, filtros y tabla.
- `app.js:487-506` — render, alta manual, edición y anulación.
