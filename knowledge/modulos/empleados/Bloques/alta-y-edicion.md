---
scope: [app.js:535-547]
---

# Alta y edición — Empleados

## 1. Qué resuelve
Cargar, editar y desactivar empleados.

## 2. Handlers
`addEmployee()` `app.js:545`; `editEmployee(id)` `app.js:546`; `toggleEmployee(id)` `app.js:547`.

## 3. Reglas
DNI único (`app.js:544`). No se desactiva a quien tiene sesión `En curso` (`app.js:547`). Baja lógica, sin borrar.

## 4. Modelo de datos
`state.employees[]`.

## 5. Criterios de aceptación
- [ ] DNI repetido muestra error.
- [ ] Desactivar con sesión abierta muestra error.

## 6. Flujo paso a paso
1. Click en "Nuevo empleado" (`index.html:341`). 2. Completar datos. 3. Guardar.

## 7. Archivos con línea
`index.html:341`; `app.js:535-547`; evento `app.js:714`.

## 8. Errores conocidos
"Completá nombre, DNI y puesto" (`app.js:544`).

## 9. Desviaciones
Ninguna verificada contra `app.js:544-547`.
