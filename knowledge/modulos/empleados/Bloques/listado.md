---
scope: [index.html:354-370, app.js:511-522]
---

# Listado y filtros — Empleados

## 1. Qué resuelve
Buscar empleados por nombre, DNI o sector y filtrar por estado y puesto.

## 2. Handlers
`renderEmployees()` `app.js:511-522`; `viewEmployee(id)` `app.js:534`.

## 3. Reglas
Los selects de sector y puesto se reconstruyen desde los datos (`app.js:512-516`). Acciones: Ver, Editar, Desactivar/Activar (`app.js:521`).

## 4. Modelo de datos
`state.employees[]`: `name`, `dni`, `sector`, `position`, `phone`, `status`.

## 5. Criterios de aceptación
- [ ] El filtro por puesto muestra solo ese `position`.
- [ ] El botón dice Desactivar o Activar según `status`.

## 6. Flujo paso a paso
1. Abrir Empleados. 2. Filtrar. 3. Click en Ver para el detalle.

## 7. Archivos con línea
`index.html:354-370`; `app.js:511-534`; evento `app.js:706`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:511-534`.
