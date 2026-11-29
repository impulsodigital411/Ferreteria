---
scope: [index.html:344-351, app.js:524-531]
---

# Indicadores — Empleados

## 1. Qué resuelve
Mostrar personal activo, presentes, sesiones abiertas, ausentes, horas hoy y sectores.

## 2. Handlers
`renderEmployees()` `app.js:524-531`.

## 3. Reglas
`Presentes` son activos con sesión `En curso` (`app.js:525`). `Ausentes = activos - presentes` (`app.js:529`). Horas hoy suma sesiones `Finalizada` de hoy (`app.js:530`).

## 4. Modelo de datos
`state.employees[]`, `state.attendance[]`.

## 5. Criterios de aceptación
- [ ] Activos - presentes = ausentes.
- [ ] Horas hoy cambia al finalizar una sesión.

## 6. Flujo paso a paso
1. Abrir Empleados. 2. Los KPI se calculan al renderizar.

## 7. Archivos con línea
`index.html:345-350`; `app.js:524-531`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:524-531`.
