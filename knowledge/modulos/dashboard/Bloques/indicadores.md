---
scope: [index.html:170-179, app.js:350-356]
---

# Indicadores — Dashboard

## 1. Qué resuelve

Mostrar de un vistazo ventas del día, stock y resultado financiero.

## 2. Handlers

- `renderDashboard()` — `app.js:349` — calcula y escribe los ocho KPI.
- `renderAll()` — `app.js:648` — dispara el refresco.

## 3. Reglas

- Solo cuentan ventas con `status === "Vigente"` y `date === today()` (`app.js:350`).
- "Stock bajo": productos activos con `stock <= min` (`app.js:352`).
- "Sin stock": productos activos con `stock === 0` (`app.js:353`).
- "Resultado del período": ingresos menos egresos vigentes (`app.js:354-355`).
- Los KPI `kpiMonthResult`, `kpiIncome`, `kpiInventory` y `kpiPresent` son
  administrador (`index.html:174-178`).

## 4. Modelo de datos

`state.sales`, `state.products`, `state.accounting`, `state.attendance`. Importes
en unidades monetarias; stock en unidades del producto. Todo en `localStorage`
(`app.js:4`, `app.js:99`).

## 5. Criterios de aceptación

- [ ] Una venta nueva vigente aumenta "Ventas de hoy" y su contador.
- [ ] Una venta anulada deja de contar en "Ventas de hoy".
- [ ] Al agotar stock, el KPI "Sin stock" se incrementa.
- [ ] Un vendedor no ve los cuatro KPI de administrador.

## 6. Flujo paso a paso

1. El usuario inicia sesión como administrador.
2. `showSection("dashboard")` muestra la sección (`app.js:144`).
3. `renderDashboard()` lee `state` y escribe los valores (`app.js:351-356`).

## 7. Archivos con línea

- `index.html:170-179` — tarjetas `stat-card` y sus IDs.
- `app.js:350-356` — cálculos.

## 8. Errores conocidos

- KPI en `$0` con datos cargados → revisar que las ventas estén `Vigente` y que
  la fecha sea la de hoy; no es un problema de DB (la demo no usa la DB).

## 9. Desviaciones

La UI mostró `v1.0.01` fija en `index.html:114` hasta 2026-11-28; se alineó para
leer `VERSION`. La versión de la demo no es la versión de `main`.
