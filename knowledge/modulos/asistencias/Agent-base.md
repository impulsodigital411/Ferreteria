---
scope: [app.js:550-595, index.html:373-411]
---

# Contrato común — Asistencias

1. `entryAt` y `exitAt` son ISO; `entry` y `exit` son hora local para mostrar.
2. `hours(duration(a))` calcula las horas trabajadas.
3. Solo un empleado activo puede iniciar sesión (`app.js:588`).
4. No se permiten dos sesiones `En curso` para el mismo empleado (`app.js:594`).
5. Verificación: dos lecturas seguidas, corregir con motivo y anular; revisar
   que el resumen por empleado refleja los cambios.
