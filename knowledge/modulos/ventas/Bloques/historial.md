---
scope: [index.html:134-157, app.js:318-324, app.js:309-317]
---

# Historial de ventas — Ventas

## 1. Qué resuelve

Consultar ventas anteriores, ver el detalle, editar o anular con trazabilidad.

## 2. Handlers

- `renderSales()` — `app.js:318` — filtra y pinta la tabla `#salesTable`.
- `viewSale(id)` — `app.js:308` — abre el detalle.
- `voidSale(id)` — `app.js:309-317` — anula y revierte efectos.
- `editSale(id)` — botón en `app.js:324` — edición de administrador.

## 3. Reglas

- Filtros: número, vendedor, fecha, medio de pago y estado (`app.js:319-320`).
- Columnas: número, fecha/hora, productos, subtotal, ajuste, total, medio,
  vendedor, estado y acciones (`index.html:152`).
- Editar y anular solo para administrador y venta `Vigente` (`app.js:324`).
- Anular pide confirmación (`app.js:311`), cambia el estado a `Anulada`, reintegra
  stock, anula movimientos e ingresos vinculados y guarda (`app.js:312-316`).

## 4. Modelo de datos

`state.sales[]` con `id`, `date`, `time`, `items[]`, `subtotal`, `discount`,
`surcharge`, `total`, `adjustment`, `method`, `payments`, `seller`, `status`.

## 5. Criterios de aceptación

- [ ] Los filtros combinan entre sí sobre la tabla.
- [ ] El detalle muestra productos, importes, medio de pago y estado.
- [ ] Una venta anulada sigue visible con estado `Anulada`.
- [ ] Al anular, el stock de cada producto vuelve a su valor previo.
- [ ] Un vendedor no ve los botones Editar ni Anular.

## 6. Flujo paso a paso

1. El usuario abre Ventas; `renderSales()` pinta todas las ventas.
2. Aplica filtros; la tabla se recalcula (`app.js:706`).
3. El administrador elige Anular, confirma y se revierten los efectos.

## 7. Archivos con línea

- `index.html:139-156` — panel y tabla del historial.
- `app.js:318-324` — filtrado y render.
- `app.js:309-317` — anulación.

## 8. Errores conocidos

- "No se puede anular": la venta ya está `Anulada` o el usuario no es
  administrador (`app.js:310-311`).

## 9. Desviaciones

Ninguna verificada contra `app.js:309-324`.
