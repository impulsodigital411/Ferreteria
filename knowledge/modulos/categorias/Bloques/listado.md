---
scope: [index.html:221-232, app.js:420-426]
---

# Listado y filtros — Categorías

## 1. Qué resuelve
Ver el catálogo agrupado y contar los productos de cada categoría.

## 2. Handlers
`renderCategories()` `app.js:420`; `viewCategory(id)` `app.js:426`.

## 3. Reglas
Filtros por nombre y estado (`index.html:223-224`). La columna Productos cuenta `state.products` por nombre de categoría (`app.js:426`).

## 4. Modelo de datos
`state.categories[]` con `name`, `description`, `status`.

## 5. Criterios de aceptación
- [ ] El contador coincide con los productos de esa categoría.
- [ ] El filtro de estado separa activas e inactivas.

## 6. Flujo paso a paso
1. Abrir Categorías. 2. Filtrar. 3. Click en Ver para el detalle.

## 7. Archivos con línea
`index.html:221-232`; `app.js:420-426`; evento `app.js:706`.

## 8. Errores conocidos
Contador en 0 si los productos tienen otro nombre de categoría.

## 9. Desviaciones
Ninguna verificada contra `app.js:420-426`.
