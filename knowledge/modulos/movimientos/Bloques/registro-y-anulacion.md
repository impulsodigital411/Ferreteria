---
scope: [app.js:441-456]
---

# Registro y anulación — Movimientos

## 1. Qué resuelve
Registrar ajustes manuales de stock y anularlos sin borrar el historial.

## 2. Handlers
`addMove()` `app.js:441`; `voidMove(id)` `app.js:456`.

## 3. Reglas
Solo administrador. Tipos Entrada/Salida/Ajuste. No se anulan movimientos con `linked`. Anular revierte `product.stock` y exige que no quede negativo (`app.js:456`).

## 4. Modelo de datos
`state.moves[]` y `state.products[].stock`.

## 5. Criterios de aceptación
- [ ] Registrar entrada aumenta el stock.
- [ ] Anular la entrada lo devuelve a su valor anterior.
- [ ] Un movimiento vinculado no muestra Anular.

## 6. Flujo paso a paso
1. Click en "Registrar movimiento" (`index.html:239`). 2. Elegir producto, tipo, cantidad y motivo. 3. Guardar o anular después.

## 7. Archivos con línea
`index.html:239`; `app.js:441-456`; evento `app.js:714`.

## 8. Errores conocidos
"No se puede anular: el stock quedaría negativo" (`app.js:456`).

## 9. Desviaciones
Ninguna verificada contra `app.js:441-456`.
