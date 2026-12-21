---
scope: [app.js:349-364, index.html:159-191]
---

# Contrato común — Dashboard

Se aplica a todos los bloques del módulo.

1. Los importes se formatean con `money()`; las cantidades son enteras salvo
   `stock` y `qty`, que pueden tener decimales.
2. Estado vigente: `Vigente`. Anulados se excluyen de los KPI.
3. Nunca se escribe en `state` desde este módulo. Es solo lectura.
4. Si se agrega un KPI, se agregan el `<article class="stat-card">` en
   `index.html:170-179` y su asignación en `app.js:351-356` en la misma tarea.
5. Verificación: iniciar como administrador, registrar una venta y confirmar que
   "Ventas de hoy" y "Últimas operaciones" cambian.
