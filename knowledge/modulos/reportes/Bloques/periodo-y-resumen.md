---
scope: [index.html:321-322, app.js:600-601, app.js:612]
---

# Período y resumen — Reportes

## 1. Qué resuelve
Definir el rango de fechas y mostrar los ocho indicadores del período.

## 2. Handlers
`renderReports()` `app.js:599`; evento `#reportFrom`/`#reportTo` `app.js:706`.

## 3. Reglas
`period(x)` filtra por `date` entre desde y hasta (`app.js:600`). Ventas y contabilidad solo `Vigente` (`app.js:601`). Sin fechas se usa todo el historial.

## 4. Modelo de datos
`state.sales[]`, `state.accounting[]`, `state.products[]`.

## 5. Criterios de aceptación
- [ ] Cambiar "Desde" recalcula los ocho indicadores.
- [ ] El resultado es `ingresos - egresos` vigentes del período.

## 6. Flujo paso a paso
1. Elegir Desde/Hasta (`index.html:321`). 2. El sistema filtra y pinta `#reportSummary`.

## 7. Archivos con línea
`index.html:321-322`; `app.js:600-601`, `app.js:612`.

## 8. Errores conocidos
Sin datos: los indicadores quedan en cero, no es error.

## 9. Desviaciones
"Stock bajo" del resumen excluye los agotados (`stock > 0`, `app.js:612`), a
diferencia del panel "Stock bajo y agotado" (`app.js:613`). Propuesta de
unificación registrada en el README del módulo.
