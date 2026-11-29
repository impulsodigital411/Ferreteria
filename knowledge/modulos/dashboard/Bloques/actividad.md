---
scope: [index.html:181-190, app.js:357-363]
---

# Actividad y stock bajo — Dashboard

## 1. Qué resuelve

Mostrar los productos que requieren reposición y las últimas operaciones del sistema.

## 2. Handlers

- `renderDashboard()` — `app.js:357-363` — pinta ambas listas.

## 3. Reglas

- Stock bajo: como máximo 6 productos activos con `stock <= min` (`app.js:357`).
- Actividad: hasta 5 ítems ordenados por fecha/hora descendente, tomando ventas,
  compras y movimientos (`app.js:358-363`).
- Si no hay alertas, se muestra "Sin alertas de stock." (`app.js:357`).

## 4. Modelo de datos

`state.products`, `state.sales`, `state.purchases`, `state.moves`. Cada fila
muestra nombre, cantidad/unidad y estado (`app.js:357`, `app.js:363`).

## 5. Criterios de aceptación

- [ ] Un producto con `stock <= min` aparece en la lista de reposición.
- [ ] Registrar una venta la muestra en "Últimas operaciones".
- [ ] La lista nunca supera 5 ítems de actividad.

## 6. Flujo paso a paso

1. El sistema arma la lista de stock bajo desde productos activos.
2. Construye la lista de actividad con ventas, compras y movimientos.
3. Ordena por `fecha + hora` y pinta los 5 primeros.

## 7. Archivos con línea

- `index.html:182-189` — paneles "Productos con stock bajo" y "Últimas operaciones".
- `app.js:357-363` — armado de ambas listas.

## 8. Errores conocidos

- Lista vacía sin errores: es estado normal cuando no hay datos que cumplan.

## 9. Desviaciones

Ninguna verificada contra `app.js:357-363`.
