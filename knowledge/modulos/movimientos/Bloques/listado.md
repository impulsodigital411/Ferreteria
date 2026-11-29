---
scope: [index.html:247-260, app.js:434-440]
---

# Listado y filtros — Movimientos

## 1. Qué resuelve
Consultar entradas, salidas y ajustes con trazabilidad.

## 2. Handlers
`renderMoves()` `app.js:434`; `viewMove(id)` `app.js:440`.

## 3. Reglas
Filtros: texto, tipo, fecha y estado (`index.html:249-252`). `qty` negativo en salidas (`app.js:441`).

## 4. Modelo de datos
`state.moves[]`: `product`, `type`, `qty`, `reason`, `user`, `status`, `linked`.

## 5. Criterios de aceptación
- [ ] El filtro de tipo separa Entrada, Salida y Ajuste.
- [ ] El detalle muestra motivo y operación vinculada si existe.

## 6. Flujo paso a paso
1. Abrir Movimientos. 2. Filtrar. 3. Click en Ver.

## 7. Archivos con línea
`index.html:247-260`; `app.js:434-440`; evento `app.js:706`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:434-440`.
