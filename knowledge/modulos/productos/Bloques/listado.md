---
scope: [index.html:199-212, app.js:367-381]
---

# Listado y filtros — Productos

## 1. Qué resuelve
Buscar artículos por código, nombre o categoría y filtrar por stock y estado.

## 2. Handlers
- `renderProducts()` — `app.js:367` — aplica filtros y pinta `#productsTable`.
- `fillCategorySelects()` — `app.js:368` — carga `#categoryFilter`.

## 3. Reglas
Filtros: texto, categoría, `low`/`ok`/`zero` y `Activo`/`Inactivo` (`index.html:201-204`). Columna Costo solo administrador (`index.html:208`).

## 4. Modelo de datos
`state.products[]`: `barcode`, `name`, `category`, `unit`, `cost`, `price`, `stock`, `min`, `status`.

## 5. Criterios de aceptación
- [ ] El filtro de stock bajo muestra solo `stock <= min`.
- [ ] El vendedor no ve la columna Costo.

## 6. Flujo paso a paso
1. El usuario abre Inventario. 2. Escribe/elige filtros. 3. La tabla se recalcula (`app.js:706`).

## 7. Archivos con línea
`index.html:199-212`; `app.js:367-381`; eventos `app.js:706`.

## 8. Errores conocidos
Tabla vacía: revisar que existan productos activos.

## 9. Desviaciones
Ninguna verificada contra `app.js:367-381`.
