---
scope: [app.js:624-630]
---

# Alta y edición — Usuarios

## 1. Qué resuelve
Crear, editar y desactivar usuarios de la demo.

## 2. Handlers
`addUser()` `app.js:628`; `editUser(id)` `app.js:629`; `toggleUser(id)` `app.js:630`.

## 3. Reglas
Usuario único sin distinguir mayúsculas (`app.js:627`). Contraseña mínima de 4 caracteres. No se puede quitar el rol de administrador ni desactivar el propio usuario en la sesión actual (`app.js:627`, `app.js:630`). Baja lógica.

## 4. Modelo de datos
`state.users[]` con `password` local y `last`.

## 5. Criterios de aceptación
- [ ] Usuario repetido muestra error.
- [ ] El propio usuario no puede desactivarse.
- [ ] Editar el propio nombre actualiza `#sidebarUser` (`app.js:629`).

## 6. Flujo paso a paso
1. Click en "Nuevo usuario" (`index.html:417`). 2. Completar datos y rol. 3. Guardar.

## 7. Archivos con línea
`index.html:417`; `app.js:624-630`; evento `app.js:714`.

## 8. Errores conocidos
"El nombre de usuario ya existe" (`app.js:627`).

## 9. Desviaciones
Ninguna verificada contra `app.js:627-630`.
