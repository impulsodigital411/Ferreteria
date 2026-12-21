---
scope: [app.js:427-431]
---

# Alta y edición — Categorías

## 1. Qué resuelve
Crear, renombrar y desactivar categorías.

## 2. Handlers
`addCategory()` `app.js:429`; `editCategory(id)` `app.js:430`; `toggleCategory(id)` `app.js:431`.

## 3. Reglas
Solo administrador para desactivar. Renombrar propaga el nombre nuevo a los productos (`app.js:430`). Baja lógica.

## 4. Modelo de datos
`state.categories[]` y `state.products[].category`.

## 5. Criterios de aceptación
- [ ] Al renombrar, los productos muestran el nombre nuevo.
- [ ] Una categoría inactiva no aparece en el select de productos.

## 6. Flujo paso a paso
1. Click en "Nueva categoría" (`index.html:219`). 2. Completar nombre y descripción. 3. Guardar.

## 7. Archivos con línea
`app.js:427-431`; `index.html:219`; evento `app.js:714`.

## 8. Errores conocidos
Nombre duplicado: validado por `checkCategory()`.

## 9. Desviaciones
Ninguna verificada contra `app.js:429-431`.
