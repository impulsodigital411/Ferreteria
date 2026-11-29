---
scope: [index.html:352, app.js:532]
---

# Trabajando ahora — Empleados

## 1. Qué resuelve
Listar quién tiene una sesión de asistencia abierta y su hora de entrada.

## 2. Handlers
`renderEmployees()` `app.js:532`.

## 3. Reglas
Solo empleados activos con sesión `En curso`. Sin sesiones: "No hay sesiones abiertas."

## 4. Modelo de datos
`state.employees[]` y `state.attendance[]`.

## 5. Criterios de aceptación
- [ ] Al abrir sesión en Asistencias, el empleado aparece acá.
- [ ] Al cerrarla, desaparece.

## 6. Flujo paso a paso
1. El sistema busca sesiones `En curso`. 2. Pinta `#presentList`.

## 7. Archivos con línea
`index.html:352`; `app.js:532`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:532`.
