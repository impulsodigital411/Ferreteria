---
scope: [index.html:413-435, app.js:618-630, app.js:136]
---

# Usuarios — Administración

Página: `data-section="usuarios"` (`index.html:103`) · Sirve: `renderUsers` (`app.js:618`) · Estado: completo · Acceso: administrador (`index.html:98-103`).

## Filosofía

Gobernar quién ve qué **dentro de la demo**, sin confundir estos perfiles con
los usuarios de `ferreteria_mya`. Nadie se quita su propio acceso en la sesión
en curso: siempre queda un administrador responsable.

## Qué hace

Administra usuarios locales con nombre, contraseña de la demo, rol y estado.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Perfiles y permisos | Explicar qué ve cada rol y cómo se aplica | `Bloques/perfiles.md` | completo |
| Listado y filtros | Buscar usuarios por nombre o usuario y filtrar por estado | `Bloques/listado.md` | completo |
| Alta y edición | Crear, corregir y desactivar usuarios de la demo | `Bloques/alta-y-edicion.md` | completo |

## Estado actual

- Dos perfiles declarados en el HTML (`index.html:419-422`).
- `applyRole()` (`app.js:136`) aplica las clases `admin-only` / `seller-access`.
- Usuario único sin distinción de mayúsculas (`app.js:627`).
- Contraseña mínima de 4 caracteres (`app.js:627`).
- No se puede quitar el rol de administrador ni desactivar el propio usuario (`app.js:627`, `app.js:630`).
- Baja lógica: `Activo` / `Inactivo`.

## Próximas actualizaciones

- Propuesta, no aprobada: alinear los roles de la demo con los usuarios DB individuales (`jesus`, `carlos`, `bruno`, `dogo`) y con `whoiam.md`, sin mezclar credenciales.
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- Estas credenciales son locales de la demo, no usuarios de `ferreteria_mya`.
- La contraseña no se escribe en la DB del proyecto ni en un `.env`.
- Si el código contradice el rol declarado en el HTML, gana el código.

## Archivos

- `index.html:414-435` — perfiles, filtros y tabla.
- `app.js:618-630` — render y operaciones.
- `app.js:136` — aplicación del rol.
