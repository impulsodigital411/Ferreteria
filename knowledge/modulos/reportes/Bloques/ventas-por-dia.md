---
scope: [index.html:329, app.js:614]
---

# Ventas por día — Reportes

## 1. Qué resuelve
Mostrar el total de ventas agrupado por fecha dentro del período.

## 2. Handlers
`renderReports()` `app.js:614`.

## 3. Reglas
Agrupa `s.total` por `s.date`, ordena por fecha descendente (`app.js:614`). Solo ventas vigentes.

## 4. Modelo de datos
`state.sales[].date` y `.total`.

## 5. Criterios de aceptación
- [ ] Cada fila muestra una fecha y su total.
- [ ] La suma de las filas coincide con Ventas totales del resumen.

## 6. Flujo paso a paso
1. El sistema agrupa por fecha. 2. Ordena. 3. Pinta `#reportDaily`.

## 7. Archivos con línea
`index.html:329`; `app.js:614`.

## 8. Errores conocidos
Sin ventas: "Sin ventas en el período." (`app.js:614`).

## 9. Desviaciones
Ninguna verificada contra `app.js:614`.
