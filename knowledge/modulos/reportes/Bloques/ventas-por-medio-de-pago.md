---
scope: [index.html:325, app.js:604-605]
---

# Ventas por medio de pago — Reportes

## 1. Qué resuelve
Mostrar el total vendido por Efectivo, Transferencia, Tarjeta y Mixto.

## 2. Handlers
`renderReports()` `app.js:604-605`.

## 3. Reglas
Suma `s.total` agrupado por `s.method` (`app.js:604`). Solo ventas vigentes del período.

## 4. Modelo de datos
`state.sales[].method` y `.total`.

## 5. Criterios de aceptación
- [ ] La suma de los medios equivale al total de ventas del período.
- [ ] Sin ventas aparece el mensaje de estado vacío.

## 6. Flujo paso a paso
1. El sistema agrupa por medio. 2. Pinta `#paymentReport`.

## 7. Archivos con línea
`index.html:325`; `app.js:604-605`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:604-605`.
