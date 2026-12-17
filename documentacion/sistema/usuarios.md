# Usuarios y perfiles

Los módulos `aplicacion/servidor/src/modulos/usuarios/` y `modulos/perfiles/` implementan HU-02. Reutilizan el servicio scrypt de acceso, las asignaciones del motor de permisos y la [auditoría transaccional](auditoria.md). Los identificadores de la API son cadenas decimales positivas. Las rutas requieren cookie vigente y la [protección CSRF](autenticacion.md#protección-de-acceso).

## Usuarios

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/v1/usuarios` | `busqueda` por nombre o nombre de usuario, `activo`, `perfilId`, `pagina`, `limite` | 200 con `usuarios`, `pagina`, `limite` y `total`. |
| `POST /api/v1/usuarios` | `nombreUsuario`, `nombre`, `perfilId` y `contrasena` | 201, datos del usuario y cabecera `Location`. |
| `GET /api/v1/usuarios/:id` | ID del usuario | 200 con los datos del usuario. |
| `PATCH /api/v1/usuarios/:id` | Al menos un campo de alta o `activo` booleano | 200 con los datos actualizados. |
| `DELETE /api/v1/usuarios/:id` | ID del usuario | 204. Desactiva la cuenta y conserva su fila. |

El usuario se representa con `id`, `nombreUsuario`, `nombre`, `activo`, `creadoEn` en UTC y `perfil` con `id`, `codigo` y `nombre`. Cada cuenta tiene un solo perfil obligatorio. Para crear una cuenta, reasignar su perfil o reactivarla, el perfil debe estar activo. La desactivación y los cambios de nombre de usuario, contraseña o perfil revocan todas las sesiones de esa cuenta. Cambiar el nombre visible conserva las sesiones. Las respuestas y los eventos omiten contraseñas, huellas y tokens.

## Perfiles y permisos

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/v1/perfiles` | `busqueda` por nombre o código, `activo`, `pagina`, `limite` | 200 con `perfiles`, `pagina`, `limite` y `total`. |
| `POST /api/v1/perfiles` | `codigo`, `nombre` y `descripcion` opcional | 201, datos del perfil y cabecera `Location`. |
| `GET /api/v1/perfiles/:id` | ID del perfil | 200 con los datos del perfil. |
| `PATCH /api/v1/perfiles/:id` | Al menos uno de `nombre`, `descripcion` o `activo` | 200 con los datos actualizados. |
| `DELETE /api/v1/perfiles/:id` | ID del perfil | 204. Desactiva el perfil y revoca las sesiones de sus usuarios. |
| `GET /api/v1/perfiles/catalogo-permisos` | Sin cuerpo | 200 con `permisos`. Cada elemento trae `clave`, `alcance` y `descripcion`. |
| `GET /api/v1/{usuarios\|perfiles}/:id/permisos` | ID de usuario o perfil | 200 con `permisos`. Cada regla explícita trae `permiso` y `efecto`. |
| `PUT /api/v1/{usuarios\|perfiles}/:id/permisos/:permiso` | `efecto` como `"conceder"`, `"denegar"` o `null` para retirar la regla | 200 con `cambiado` booleano. |

Cada perfil expone `id`, `codigo`, `nombre`, `descripcion` y `activo`. Su código es único y se fija al crearlo. `descripcion` puede ser `null`. Los listados aceptan `activo=true` o `activo=false`, empiezan en la página 1 y usan 20 filas por defecto, con un máximo de 100.

Se requieren las claves reservadas `usuarios.administrar`, `perfiles.administrar` o `permisos.administrar`, según la ruta. El perfil de sistema `administrador` está protegido frente a edición y desactivación. Sus permisos y los de sus usuarios quedan bajo las [restricciones y precedencia del motor](permisos.md#precedencia-aprobada). Las reglas de perfiles y usuarios se aplican en la siguiente operación autenticada.

## Integridad, errores y pruebas

Un administrador operativo tiene una cuenta activa, el perfil de sistema activo y al menos una asignación vigente a una sede activa. Las operaciones que pueden reducir ese conjunto comparten el bloqueo transaccional de la fila del perfil Administrador con el módulo de [sucursales](sucursales.md#administración-de-sucursales). Si la operación dejaría al sistema sin administrador operativo, devuelve 409 y revierte la escritura. Los duplicados y la asignación de un perfil inactivo también devuelven 409. La API devuelve 400 por datos inválidos, 401 por sesión inválida, 403 por falta de autorización o protección de acceso y 404 por recurso inexistente. [Formato de errores](api.md#rutas-de-salud).

Pasaron cinco pruebas en MariaDB 10.4.32 aislada con datos ficticios. Cubren CRUD, filtros, duplicados, denegación directa, excepciones individuales, protección del perfil de sistema, revocación de sesiones, concurrencia por el último administrador y reversión cuando falla la auditoría. [Evidencia en usuarios.test.ts](../../aplicacion/servidor/src/modulos/usuarios/usuarios.test.ts).
