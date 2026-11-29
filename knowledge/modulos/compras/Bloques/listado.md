---
scope: [index.html:269-282, app.js:459-465]
---

# Listado y filtros — Compras

## 1. Qué resuelve
Consultar compras por número, comercio, fecha, medio y estado.

## 2. Handlers
`renderPurchases()` `app.js:459`; `viewPurchase(id)` `app.js:483`.

## 3. Reglas
Filtros en `index.html:271-274`. Estado `Vigente` / `Anulada`.

## 4. Modelo de datos
`state.purchases[]`: `id`, `reference`, `items[]`, `total`, `method`, `status`.

## 5. Criterios de aceptación
- [ ] El detalle muestra cada línea con cantidad y costo.
- [ ] El filtro de fecha devuelve solo compras de ese día.

## 6. Flujo paso a paso
1. Abrir Compras. 2. Filtrar. 3. Click en Ver para el detalle.

## 7. Archivos con línea
`index.html:269-282`; `app.js:459-465`, `app.js:483`; evento `app.js:706`.

## 8. Errores conocidos
Compras antiguas sin `items`: solo se consultan o anulan (`app.js:482`).

## 9. Desviaciones
Ninguna verificada contra `app.js:459-483`.
