---
scope: [index.html:410, app.js:568]
---

# Resumen por empleado — Asistencias

## 1. Qué resuelve
Mostrar horas hoy, horas del período, cantidad de asistencias y sesiones abiertas por empleado.

## 2. Handlers
`renderAttendance()` `app.js:568`.

## 3. Reglas
Usa sesiones no anuladas dentro del rango (`app.js:568`). Incluye a todos los empleados, incluso sin sesiones.

## 4. Modelo de datos
`state.employees[]`, `state.attendance[]`.

## 5. Criterios de aceptación
- [ ] El resumen respeta el rango de fechas del listado.
- [ ] Un empleado sin sesiones figura con ceros.

## 6. Flujo paso a paso
1. El sistema recorre empleados. 2. Filtra sesiones. 3. Pinta `#attendanceSummary`.

## 7. Archivos con línea
`index.html:410`; `app.js:568`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:568`.
