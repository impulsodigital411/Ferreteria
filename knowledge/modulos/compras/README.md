---
scope: [index.html:263-283, app.js:459-484]
---

# Compras — Stock e Inventario

Página: `data-section="compras"` (`index.html:73`) · Sirve: `renderPurchases` (`app.js:459`) · Estado: completo · Acceso: administrador (`index.html:73`).

## Filosofía

Reponer mercadería dejando constancia del costo pagado. Una compra alimenta
stock y caja a la vez; anular revierte ambos sin borrar la historia y sin dejar
existencias que ya se vendieron en negativo.

## Qué hace

Registra la reposición con una o más líneas de productos, actualiza existencias
y costos y genera el egreso correspondiente en caja.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Listado y filtros | Consultar compras por número, comercio, fecha, medio y estado | `Bloques/listado.md` | completo |
| Registro y anulación | Cargar reposición con líneas y revertirla cuando aún queda stock | `Bloques/registro-y-anulacion.md` | completo |

## Estado actual

- Requiere al menos un producto activo (`app.js:467`).
- Cada línea guarda `pid`, `qty`, `cost` y, si cambia el costo, `previousCost` (`app.js:465-467`).
- Registrar genera entradas de stock y un egreso contable con `linked` al ID (`app.js:467-480`).
- Anular revierte stock, costo, movimientos y egreso (`app.js:484`).
- Estado: `Vigente` / `Anulada`. Compras viejas sin `items` solo se consultan o anulan (`app.js:482`).

## Próximas actualizaciones

- Propuesta, no aprobada: definir anulación parcial cuando parte de la mercadería ya se vendió (hoy se bloquea, `app.js:484`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- Identificador con prefijo `C` y correlativo (`nextCode`).
- El egreso queda vinculado por `linked`; anular debe anularlo también.
- Nunca se elimina una compra: cambia a `Anulada`.

## Archivos

- `index.html:264-283` — sección, filtros y tabla.
- `app.js:459-484` — render, editor y anulación.
