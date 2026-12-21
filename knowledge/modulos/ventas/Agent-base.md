---
scope: [app.js:278-324, index.html:133-157]
---

# Contrato común — Ventas

Se aplica a todos los bloques del módulo.

1. Identificador de venta con prefijo `V` y correlativo (`nextCode("V", state.sales)`,
   `app.js:288`).
2. Importes y cantidades se normalizan con `cents()`; se muestran con `money()`.
3. Estados posibles: `Vigente` y `Anulada`. Nunca se elimina una venta.
4. Medios de pago: `Efectivo`, `Transferencia`, `Tarjeta`, `Mixto`
   (`index.html:146`).
5. Toda venta vincula un movimiento de stock por producto y un ingreso contable
   con `linked = id` de la venta (`app.js:293-295`). Anular debe revertirlos
   (`app.js:314-315`).
6. Verificación: registrar una venta, revisar stock, movimientos y caja; luego
   anular y comprobar que todo vuelve a su estado anterior sin borrar la venta.
