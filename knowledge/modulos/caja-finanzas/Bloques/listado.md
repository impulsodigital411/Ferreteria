---
scope: [index.html:299-313, app.js:487-499]
---

# Listado y filtros — Caja / Finanzas

## 1. Qué resuelve
Consultar el origen de cada movimiento de caja y su estado.

## 2. Handlers
`renderAccounting()` `app.js:487`; `viewAccounting(id)` `app.js:499`.

## 3. Reglas
Filtros de concepto, tipo, medio, estado y fecha (`index.html:301-305`). `origin` puede ser Venta, Compra o Manual.

## 4. Modelo de datos
`state.accounting[]`: `concept`, `origin`, `type`, `amount`, `method`, `user`, `status`, `linked`.

## 5. Criterios de aceptación
- [ ] El detalle muestra el origen y la operación vinculada.
- [ ] El filtro por medio de pago funciona.

## 6. Flujo paso a paso
1. Abrir Caja / Finanzas. 2. Filtrar. 3. Click en Ver.

## 7. Archivos con línea
`index.html:299-313`; `app.js:487-499`; evento `app.js:706`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:487-499`.
