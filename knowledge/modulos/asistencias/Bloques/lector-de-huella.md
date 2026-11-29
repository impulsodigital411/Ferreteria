---
scope: [index.html:483-485, app.js:572-592]
---

# Lector de huella — Asistencias

## 1. Qué resuelve
Registrar entrada y salida con una lectura simulada de huella.

## 2. Handlers
`addAttendance()` `app.js:572`; `scanFinger()` `app.js:588`; `updateClock()` `app.js:570`.

## 3. Reglas
Requiere empleado activo (`app.js:588`). Primera lectura abre sesión; segunda la cierra y calcula horas. El selector manual existe solo para la demo (`index.html:485`).

## 4. Modelo de datos
`state.attendance[]` con `entry`, `exit`, `entryAt`, `exitAt`, `method`, `status`.

## 5. Criterios de aceptación
- [ ] Sin empleado activo seleccionado muestra error.
- [ ] Dos lecturas seguidas cierran la sesión con horas calculadas.

## 6. Flujo paso a paso
1. Click en "Abrir lector de huella" (`index.html:380`). 2. Elegir empleado. 3. Leer para entrar y leer para salir.

## 7. Archivos con línea
`index.html:483-485`; `app.js:570-592`; evento `app.js:714`.

## 8. Errores conocidos
"Seleccioná un empleado activo" (`app.js:588`).

## 9. Desviaciones
Simulación: no existe hardware real ni autenticación biométrica.
