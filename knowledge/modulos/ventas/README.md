---
scope: [index.html:133-157, index.html:444-478, app.js:174-324, app.js:684-706]
---

# Ventas — Contabilidad

Página: `data-section="ventas"` (`index.html:82`) · Sirve: `renderSales` (`app.js:318`) y `confirmSale` (`app.js:285`) · Estado: completo · Acceso: vendedor y administrador (`index.html:82`).

## Filosofía

Cerrar la venta de mostrador en un solo paso y dejar tres huellas coherentes:
salida de stock, movimiento vinculado e ingreso en caja. Anular revierte todo,
pero la operación sigue en el historial para auditarla.

## Qué hace

Registra ventas y mantiene el historial con filtros, detalle, edición y
anulación. Es la pantalla inicial después del ingreso.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Historial de ventas | Buscar operaciones, ver detalle y anular con trazabilidad | `Bloques/historial.md` | completo |
| Punto de venta | Armar el carrito, validar pago y confirmar la venta | `Bloques/punto-de-venta.md` | completo |

## Estado actual

- ID con prefijo `V` y correlativo (`app.js:288`).
- Validan stock, estado del producto, descuentos y pago (`app.js:278-284`).
- Confirmar descuenta stock, crea salidas vinculadas y un ingreso en caja (`app.js:291-295`).
- Anular pide confirmación y revierte esos efectos (`app.js:309-317`).
- Editar y anular son actions de administrador (`app.js:324`).
- La vista previa no registra nada (`app.js:307`).

## Próximas actualizaciones

- Propuesta, no aprobada: definir la persistencia en `ferreteria_mya` y/o emisión de comprobantes (hoy es solo `localStorage`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- La alta y la anulación son de la demo, sobre `localStorage` (`app.js:4`, `app.js:99`).
- Solo el administrador puede anular (`app.js:311`).
- Estados: `Vigente` y `Anulada`. Nunca se elimina una venta.
- Medios de pago: `Efectivo`, `Transferencia`, `Tarjeta`, `Mixto` (`index.html:146`).

## Archivos

- `index.html:134-157` — historial, filtros y tabla.
- `index.html:444-478` — modal de nueva venta.
- `app.js:278-297` — validación y confirmación.
- `app.js:309-324` — anulación y render.
- `app.js:684-706` — enlaces de eventos.
