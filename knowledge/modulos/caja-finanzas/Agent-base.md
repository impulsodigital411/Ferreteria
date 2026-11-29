---
scope: [app.js:487-506, index.html:285-314]
---

# Contrato común — Caja / Finanzas

1. `type` es `Ingreso` o `Egreso`; `amount` siempre positivo.
2. `origin` es `Venta`, `Compra` o `Manual`. Los dos primeros son inmutables.
3. Estado: `Vigente` / `Anulado`. Anular conserva el registro.
4. `linked` apunta a la operación de origen.
5. Verificación: hacer una venta y confirmar el ingreso vinculado; anular un
   movimiento manual y comprobar que el saldo baja sin borrar la fila.
