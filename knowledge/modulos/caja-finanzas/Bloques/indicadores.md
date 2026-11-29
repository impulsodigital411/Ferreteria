---
scope: [index.html:291-298, app.js:487-498]
---

# Indicadores de caja — Caja / Finanzas

## 1. Qué resuelve
Mostrar ingresos, egresos, resultado y saldo estimado por medio de pago.

## 2. Handlers
`renderAccounting()` `app.js:487`.

## 3. Reglas
Solo registros `Vigente`. `Resultado = ingresos - egresos`. Saldos separan Efectivo, Transferencia y Tarjeta.

## 4. Modelo de datos
`state.accounting[]`: `type`, `amount`, `method`, `status`.

## 5. Criterios de aceptación
- [ ] Una venta nueva aumenta Ingresos.
- [ ] Una compra nueva aumenta Egresos.
- [ ] Anular un movimiento lo saca del cálculo.

## 6. Flujo paso a paso
1. Abrir Caja / Finanzas. 2. Los KPI se calculan al renderizar.

## 7. Archivos con línea
`index.html:292-297`; `app.js:487-498`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:487-498`.
