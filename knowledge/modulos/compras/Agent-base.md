---
scope: [app.js:459-484, index.html:263-283]
---

# Contrato común — Compras

1. Identificador con prefijo `C` y correlativo.
2. Cada línea guarda `pid`, `qty`, `cost` y, si cambia el costo, `previousCost`.
3. Registrar genera entradas de stock y un egreso contable con `linked` al ID.
4. Anular revierte stock, costo, movimientos y egreso; mantiene la compra.
5. Verificación: registrar compra, revisar stock y caja; anular y comprobar la
   reversión sin eliminar el registro.
