---
scope: [app.js:367-417, index.html:193-213]
---

# Contrato común — Productos

1. Unidades: `stock` y `min` en unidades del producto; `cost` y `price` en money.
2. Estado: `Activo` / `Inactivo`. Nunca se elimina un producto.
3. Toda variación de stock pasa por un movimiento (`recordAdjustment`).
4. El vendedor no ve `cost`: la columna y el campo quedan `admin-only`.
5. Verificación: crear producto, confirmar movimiento de stock inicial, editar
   stock y confirmar el ajuste; desactivar y confirmar que sigue en el listado.
