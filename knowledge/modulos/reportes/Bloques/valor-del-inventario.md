---
scope: [index.html:326, app.js:606-607]
---

# Valor del inventario — Reportes

## 1. Qué resuelve
Estimar el valor del stock al costo.

## 2. Handlers
`renderReports()` `app.js:606-607`.

## 3. Reglas
Suma `cost * stock` de productos activos (`app.js:606`). No depende del período: refleja el stock actual.

## 4. Modelo de datos
`state.products[]`: `status`, `cost`, `stock`.

## 5. Criterios de aceptación
- [ ] El valor coincide con la suma de costo por stock de productos activos.
- [ ] Un producto inactivo no aporta al total.

## 6. Flujo paso a paso
1. El sistema recorre productos activos. 2. Pinta `#inventoryReport`.

## 7. Archivos con línea
`index.html:326`; `app.js:606-607`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:606-607`.
