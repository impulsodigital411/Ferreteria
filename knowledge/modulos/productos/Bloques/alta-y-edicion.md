---
scope: [app.js:393-417, app.js:633]
---

# Alta y edición — Productos

## 1. Qué resuelve
Cargar, modificar y desactivar productos del catálogo.

## 2. Handlers
`addProduct()` `app.js:415`; `editProduct(id)` `app.js:416`; `toggleProduct(id)` `app.js:417`; `openModal()` `app.js:633`.

## 3. Reglas
Solo administrador. Código de barras único (`app.js:413`). El alta crea ajuste de stock inicial; la edición registra la diferencia (`app.js:415-416`). Baja lógica, sin borrar.

## 4. Modelo de datos
`state.products[]` y `state.moves[]` vinculados por ajuste.

## 5. Criterios de aceptación
- [ ] Alta con código repetido muestra error.
- [ ] Cambiar stock genera un movimiento de ajuste.
- [ ] Desactivar mantiene el producto en el listado.

## 6. Flujo paso a paso
1. Click en "Nuevo producto" (`index.html:197`). 2. Completar formulario. 3. Guardar y refrescar.

## 7. Archivos con línea
`app.js:393-417`; `index.html:197`; evento `app.js:714`.

## 8. Errores conocidos
"Seleccioná una categoría activa": no hay categorías habilitadas.

## 9. Desviaciones
Ninguna verificada contra `app.js:415-417`.
