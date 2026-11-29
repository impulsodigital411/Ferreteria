---
scope: [app.js:500-506]
---

# Movimiento manual — Caja / Finanzas

## 1. Qué resuelve
Cargar, corregir y anular egresos o ingresos manuales.

## 2. Handlers
`addAccounting()` `app.js:504`; `editAccounting(id)` `app.js:505`; `voidAccounting(id)` `app.js:506`.

## 3. Reglas
`origin: "Manual"`, `linked: null`, `status: "Vigente"` al crear. Solo se editan o anulan manuales (`app.js:505-506`). Monto positivo (`app.js:503`).

## 4. Modelo de datos
`state.accounting[]`.

## 5. Criterios de aceptación
- [ ] Un movimiento de venta no tiene botones Editar/Anular.
- [ ] Anular un manual lo marca `Anulado` sin borrarlo.

## 6. Flujo paso a paso
1. Click en "Nuevo movimiento" (`index.html:289`). 2. Completar concepto, tipo, monto y medio. 3. Guardar.

## 7. Archivos con línea
`index.html:289`; `app.js:500-506`; evento `app.js:714`.

## 8. Errores conocidos
"Indicá un concepto y un monto positivo" (`app.js:503`).

## 9. Desviaciones
Ninguna verificada contra `app.js:503-506`.
