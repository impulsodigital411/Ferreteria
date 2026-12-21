---
scope: [app.js:465-484]
---

# Registro y anulación — Compras

## 1. Qué resuelve
Registrar reposición con varias líneas y anularla si aún queda stock.

## 2. Handlers
`purchaseEditor()` `app.js:467`; `addPurchase()` `app.js:481`; `editPurchase(id)` `app.js:482`; `voidPurchase(id)` `app.js:484`.

## 3. Reglas
Requiere producto activo (`app.js:467`). Guarda `previousCost` si cambia el costo. Anular revierte stock, costo, movimientos y egreso; falla si parte de la mercadería ya se vendió (`app.js:484`).

## 4. Modelo de datos
`state.purchases[]`, `state.products[]`, `state.moves[]`, `state.accounting[]`.

## 5. Criterios de aceptación
- [ ] Registrar compra aumenta stock y genera egreso en caja.
- [ ] Anular con stock suficiente revierte todo y conserva la compra.
- [ ] Anular con mercadería vendida muestra error.

## 6. Flujo paso a paso
1. Click en "Nueva compra" (`index.html:267`). 2. Agregar líneas. 3. Guardar. 4. Anular si corresponde.

## 7. Archivos con línea
`index.html:267`; `app.js:465-484`; evento `app.js:714`.

## 8. Errores conocidos
"Creá un producto activo antes de registrar compras" (`app.js:467`).

## 9. Desviaciones
Ninguna verificada contra `app.js:467-484`.
