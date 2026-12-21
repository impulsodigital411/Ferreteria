---
scope: [index.html:193-213, app.js:367-417]
---

# Productos — Stock e Inventario

Página: `data-section="inventario"` (`index.html:70`) · Sirve: `renderProducts` (`app.js:367`) · Estado: completo · Acceso: vendedor (consulta) y administrador (alta y edición).

## Filosofía

El catálogo es la única fuente de precios y existencias. Ningún stock cambia
sin dejar un movimiento que explique por qué; la baja es lógica para no perder
la historia de lo que ya se vendió.

## Qué hace

Mantiene artículos con códigos, categorías, precios, stock y mínimo de
reposición. El vendedor consulta; el administrador carga, edita y desactiva.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Listado y filtros | Encontrar artículos por código, nombre, categoría, stock o estado | `Bloques/listado.md` | completo |
| Alta y edición | Cargar, corregir y desactivar productos con traza de stock | `Bloques/alta-y-edicion.md` | completo |

## Estado actual

- Filtros de texto, categoría, `low`/`ok`/`zero` y estado (`index.html:201-204`).
- La columna Costo es `admin-only` (`index.html:208`).
- Código de barras único validado en `app.js:406`, `app.js:413`.
- Alta crea un ajuste "Stock inicial"; editar registra la diferencia (`app.js:414-416`).
- Desactivar no elimina: cambia `Activo` / `Inactivo` (`app.js:417`).

## Próximas actualizaciones

- Propuesta, no aprobada: reemplazar la búsqueda por texto (`index.html:201`) por lectura de código de barras real.
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- `stock` y `min` son unidades del producto; `cost` y `price` son importes.
- Estado: `Activo` / `Inactivo`. Nunca se elimina un producto.
- Toda variación de stock pasa por `recordAdjustment()` (`app.js:414`).
- El vendedor no ve `cost`.

## Archivos

- `index.html:194-213` — sección, filtros y tabla.
- `app.js:367-417` — render, formulario, validación y altas.
