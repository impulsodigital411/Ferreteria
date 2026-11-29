---
scope: [index.html:419-422, app.js:136]
---

# Perfiles y permisos — Usuarios

## 1. Qué resuelve
Explicar qué ve cada rol dentro de la demo.

## 2. Handlers
`applyRole()` `app.js:136`.

## 3. Reglas
Administrador: acceso completo. Vendedor: venta e inventario de consulta, sin costos ni módulos administrativos (`index.html:420-421`). Las clases `admin-only` / `seller-access` gobiernan la visibilidad.

## 4. Modelo de datos
`state.users[].role`: `Administrador` / `Vendedor`. `currentUser`.

## 5. Criterios de aceptación
- [ ] Un vendedor no ve Caja, Reportes ni Usuarios.
- [ ] Un vendedor no ve la columna Costo.

## 6. Flujo paso a paso
1. El usuario ingresa. 2. `applyRole()` oculta lo no permitido.

## 7. Archivos con línea
`index.html:419-422`; `app.js:136`.

## 8. Errores conocidos
Ninguno verificado.

## 9. Desviaciones
Estos perfiles son de la demo, no usuarios de `ferreteria_mya`.
