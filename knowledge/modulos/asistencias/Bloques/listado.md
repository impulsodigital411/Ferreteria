---
scope: [index.html:390-409, app.js:551-562]
---

# Listado y filtros — Asistencias

## 1. Qué resuelve
Consultar sesiones por empleado, estado, fecha exacta, rango y sector.

## 2. Handlers
`renderAttendance()` `app.js:551-562`; `viewAttendance(id)` `app.js:593`; `editAttendance(id)` `app.js:594`; `voidAttendance(id)` `app.js:595`.

## 3. Reglas
Estados: `En curso`, `Finalizada`, `Anulada` (`index.html:394`). Corregir y anular solo en no anuladas (`app.js:561`). Anular conserva la fila (`app.js:595`).

## 4. Modelo de datos
`state.attendance[]`: `employee`, `employeeId`, `sector`, `date`, `entry`, `exit`, `status`.

## 5. Criterios de aceptación
- [ ] El filtro por rango respeta desde y hasta.
- [ ] Una sesión anulada no muestra Corregir ni Anular.

## 6. Flujo paso a paso
1. Abrir Asistencias. 2. Filtrar. 3. Ver, corregir o anular.

## 7. Archivos con línea
`index.html:390-409`; `app.js:551-595`; evento `app.js:706`.

## 8. Errores conocidos
"La salida debe ser posterior a la entrada" (`app.js:594`).

## 9. Desviaciones
Ninguna verificada contra `app.js:551-595`.
