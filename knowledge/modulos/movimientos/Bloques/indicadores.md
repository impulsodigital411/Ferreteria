---
scope: [index.html:241-246, app.js:434-439]
---

# Indicadores de stock — Movimientos

## 1. Qué resuelve
Mostrar disponibles, stock bajo, sin stock y unidades totales.

## 2. Handlers
`renderMoves()` `app.js:434`.

## 3. Reglas
Los cuatro valores salen de `state.products` activos. "Unidades" es la suma de `stock`.

## 4. Modelo de datos
`state.products[]`: `status`, `stock`, `min`.

## 5. Criterios de aceptación
- [ ] Stock bajo corresponde a `stock <= min`.
- [ ] Sin stock corresponde a `stock === 0`.

## 6. Flujo paso a paso
1. Abrir Movimientos. 2. Los KPI se calculan al renderizar.

## 7. Archivos con línea
`index.html:242-245`; `app.js:434-439`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:434-439`.
