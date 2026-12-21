---
scope: [app.js:434-456, index.html:235-261]
---

# Contrato común — Movimientos de stock

1. `qty` es negativo en salidas y positivo en entradas.
2. `linked` identifica la operación de origen; si existe, no se anula manualmente.
3. Anular revierte el efecto sobre `product.stock` y marca `Anulado`.
4. Verificación: registrar una entrada, anularla y comprobar que el stock vuelve
   a su valor anterior y que el registro permanece.
