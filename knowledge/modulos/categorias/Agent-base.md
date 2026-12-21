---
scope: [app.js:420-431, index.html:215-233]
---

# Contrato común — Categorías

1. El nombre es la clave de relación desde `state.products[].category`.
2. Estado: `Activo` / `Inactivo`.
3. Editar el nombre propaga el cambio a los productos (`app.js:430`).
4. No se elimina una categoría con productos asociados: se desactiva.
5. Verificación: renombrar una categoría usada y confirmar que los productos
   muestran el nombre nuevo.
