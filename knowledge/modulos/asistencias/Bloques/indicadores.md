---
scope: [index.html:383-388, app.js:563-567]
---

# Indicadores — Asistencias

## 1. Qué resuelve
Mostrar empleados activos, sesiones finalizadas hoy, presentes y horas trabajadas hoy.

## 2. Handlers
`renderAttendance()` `app.js:563-567`.

## 3. Reglas
Anuladas quedan fuera (`app.js:563`). `Finalizadas hoy` filtra `date === today()` (`app.js:565`). Horas = suma de `duration(a)` (`app.js:567`).

## 4. Modelo de datos
`state.attendance[]`, `state.employees[]`.

## 5. Criterios de aceptación
- [ ] Una sesión anulada no cuenta en horas ni en presentes.
- [ ] Presentes equivale a sesiones `En curso`.

## 6. Flujo paso a paso
1. Abrir Asistencias. 2. Los KPI se calculan al renderizar.

## 7. Archivos con línea
`index.html:384-387`; `app.js:563-567`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:563-567`.
