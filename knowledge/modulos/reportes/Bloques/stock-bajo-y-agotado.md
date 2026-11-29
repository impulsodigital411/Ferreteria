---
scope: [index.html:328, app.js:613]
---

# Stock bajo y agotado — Reportes

## 1. Qué resuelve
Listar productos activos con `stock <= min` y marcar los agotados.

## 2. Handlers
`renderReports()` `app.js:613`.

## 3. Reglas
Usa `activeProducts()`. Estado `Agotado` si `stock === 0`, si no muestra `stock / min` (`app.js:613`). No depende del período.

## 4. Modelo de datos
`state.products[]`: `name`, `stock`, `min`, `status`.

## 5. Criterios de aceptación
- [ ] Aparecen solo productos activos con stock en o por debajo del mínimo.
- [ ] Los agotados dicen "Agotado".

## 6. Flujo paso a paso
1. El sistema filtra productos activos. 2. Pinta `#reportStock`.

## 7. Archivos con línea
`index.html:328`; `app.js:613`.

## 8. Errores conocidos
Sin alertas: "Sin alertas." (`app.js:613`).

## 9. Desviaciones
Este panel usa `stock <= min` (`app.js:613`), pero el indicador "Stock bajo" del
resumen usa `stock > 0 && stock <= min` (`app.js:612`): los agotados cuentan acá
y no allá. Propuesta de unificación registrada en el README del módulo.
