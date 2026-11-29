---
scope: [app.js:510-547, index.html:334-371]
---

# Contrato común — Empleados

1. `sector`, `position`, `phone` son texto; `dni` es identificador único.
2. Estado: `Activo` / `Inactivo`; baja lógica.
3. Los indicadores se calculan desde `state.employees` y `state.attendance`.
4. Cerrar la sesión abierta antes de desactivar (`app.js:547`).
5. Verificación: crear empleado, abrir sesión en Asistencias e intentar
   desactivarlo; debe mostrar el error.
