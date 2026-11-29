---
scope: [index.html:324, app.js:602-603]
---

# Productos más vendidos — Reportes

## 1. Qué resuelve
Mostrar los seis productos con más unidades vendidas en el período.

## 2. Handlers
`renderReports()` `app.js:602-603`.

## 3. Reglas
Agrupa por `item.name` y suma `qty` (`app.js:602`). Orden descendente, máximo 6 (`app.js:603`). Sin ventas: "Sin ventas en el período."

## 4. Modelo de datos
`state.sales[].items[]` vigentes del período.

## 5. Criterios de aceptación
- [ ] La lista no supera 6 filas.
- [ ] Las unidades coinciden con las ventas del período.

## 6. Flujo paso a paso
1. El sistema suma cantidades por nombre. 2. Ordena. 3. Pinta `#topProductsReport`.

## 7. Archivos con línea
`index.html:324`; `app.js:602-603`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:602-603`.
