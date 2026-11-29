---
scope: [app.js:174-297, app.js:684-705, index.html:444-478]
---

# Punto de venta — Ventas

## 1. Qué resuelve

Armar una venta desde el mostrador: buscar productos, ajustar cantidades y
descuentos, elegir medio de pago y confirmar.

## 2. Handlers

- `openNewSale()` — `app.js:684` — abre el modal `#saleModal`.
- `renderPosResults()` — `app.js:174` — resultados de la búsqueda.
- `addToCart(id)` — `app.js:205-210` — agrega al carrito.
- `renderCart()` — `app.js:259` — pinta el carrito.
- `validateSale()` — `app.js:278-284` — valida stock, descuentos y pago.
- `previewSale()` / `confirmSale()` — `app.js:307`, `app.js:285-297`.

## 3. Reglas

- El carrito `cart[]` es memoria de la sesión (`app.js:68`); se descarta al
  cerrar el modal (`app.js:201-202`).
- No se puede agregar un producto sin stock (`app.js:210`).
- Validación: al menos un producto, producto activo, stock suficiente, descuento
  dentro del subtotal y pago cubierto (`app.js:279-283`).
- `Mixto` reparte el total entre efectivo, transferencia y tarjeta
  (`app.js:275-276`).
- Confirmar crea la venta, descuenta stock, genera salidas vinculadas y un
  ingreso en caja, guarda y refresca (`app.js:288-296`).

## 4. Modelo de datos

`cart[]` con `pid`, `barcode`, `name`, `price`, `cost`, `qty`, `discount`.
Resultado: `state.sales[]`, `state.moves[]`, `state.accounting[]`.

## 5. Criterios de aceptación

- [ ] Agregar producto sin stock muestra el error de stock disponible.
- [ ] La vista previa no registra la venta (`app.js:307`).
- [ ] Confirmar con pago insuficiente muestra el error y no cambia `state`.
- [ ] Después de confirmar, stock, movimientos y caja quedan consistentes.

## 6. Flujo paso a paso

1. El usuario click en "Nueva venta" (`index.html:137`).
2. Busca y agrega productos al carrito (`app.js:205`).
3. Ajusta cantidades/descuento y elige medio de pago.
4. Puede previsualizar (`app.js:307`) y luego confirmar (`app.js:285`).
5. El sistema guarda y muestra la notificación con el número de venta.

## 7. Archivos con línea

- `index.html:444-478` — modal de venta.
- `app.js:205-228` — carrito.
- `app.js:278-297` — validación y confirmación.
- `app.js:684-705` — eventos.

## 8. Errores conocidos

- "Descartar la venta actual" al cerrar: el carrito tiene items (`app.js:201`).

## 9. Desviaciones

Ninguna verificada contra `app.js:278-297`.
