---
scope: [index.html:215-233, app.js:420-431]
---

# Categorías — Stock e Inventario

Página: `data-section="categorias"` (`index.html:71`) · Sirve: `renderCategories` (`app.js:420`) · Estado: completo · Acceso: administrador (`index.html:71`).

## Filosofía

Ordenar el catálogo sin romper los productos que ya existen: renombrar debe
propagarse y dar de baja debe desactivar, nunca borrar.

## Qué hace

Agrupa los productos para acelerar búsquedas y carga. Cada categoría muestra
cuántos productos la usan.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Listado y filtros | Ver categorías, contar productos y filtrar por nombre o estado | `Bloques/listado.md` | completo |
| Alta y edición | Crear, renombrar y desactivar categorías | `Bloques/alta-y-edicion.md` | completo |

## Estado actual

- Filtros por nombre y estado (`index.html:223-224`).
- El contador de productos se calcula por nombre de categoría (`app.js:426`).
- Renombrar actualiza `state.products[].category` (`app.js:430`).
- Dar de baja cambia `Activo` / `Inactivo` (`app.js:431`); una inactiva no sale en el select de productos.

## Próximas actualizaciones

- Propuesta, no aprobada: definir qué ocurre con los productos de una categoría desactivada (hoy siguen activos).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- `name` es la clave de relación desde `state.products[].category`.
- Estado: `Activo` / `Inactivo`; no se elimina una categoría con productos.
- `fillCategorySelects()` (`app.js:165`) alimenta los selects del producto.

## Archivos

- `index.html:216-233` — sección, filtros y tabla.
- `app.js:420-431` — render y operaciones.
