---
scope: [index.html:423-434, app.js:618-623]
---

# Listado y filtros — Usuarios

## 1. Qué resuelve
Buscar usuarios por nombre/usuario y filtrar por estado.

## 2. Handlers
`renderUsers()` `app.js:618`; `viewUser(id)` `app.js:623`.

## 3. Reglas
Filtros en `index.html:425-426`. Columnas: Nombre, Usuario, Rol, Estado, Último acceso (`index.html:430`).

## 4. Modelo de datos
`state.users[]`: `name`, `username`, `role`, `status`, `last`.

## 5. Criterios de aceptación
- [ ] El filtro por nombre o usuario devuelve solo coincidencias.
- [ ] El detalle muestra rol y último acceso.

## 6. Flujo paso a paso
1. Abrir Usuarios. 2. Filtrar. 3. Click en Ver.

## 7. Archivos con línea
`index.html:423-434`; `app.js:618-623`; evento `app.js:706`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Ninguna verificada contra `app.js:618-623`.
