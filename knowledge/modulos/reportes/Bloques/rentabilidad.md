---
scope: [index.html:327, app.js:608-610]
---

# Rentabilidad — Reportes

## 1. Qué resuelve
Mostrar el margen bruto estimado de las ventas del período.

## 2. Handlers
`renderReports()` `app.js:608-610`.

## 3. Reglas
`Margen = total de ventas - suma(costo * qty)` (`app.js:608-609`). Si el item no trae `cost`, se toma el costo actual del producto (`app.js:609`).

## 4. Modelo de datos
`state.sales[].items[]`, `state.products[].cost`.

## 5. Criterios de aceptación
- [ ] El margen coincide con la resta calculada sobre las ventas vigentes.
- [ ] Cambiar el período actualiza el valor.

## 6. Flujo paso a paso
1. El sistema calcula ingresos y costos. 2. Pinta `#marginReport`.

## 7. Archivos con línea
`index.html:327`; `app.js:608-610`.

## 8. Errores conocidos
El costo histórico puede diferir si el producto cambió de precio después.

## 9. Desviaciones
Estimación: usa el costo actual cuando el item no guardó `cost` (`app.js:609`).
