# Sucursales

`aplicacion/servidor/src/modulos/sucursales/` implementa HU-22. Usa `sucursales`, `usuario_sucursales` y `sesiones`, el motor de [permisos](permisos.md) y la [auditoría transaccional](auditoria.md). Las rutas usan la cookie vigente y la [protección CSRF](autenticacion.md#protección-de-acceso). Los identificadores son cadenas decimales positivas.

## Administración de sucursales

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/v1/sucursales` | `busqueda` por nombre o código, `activo` como `true` o `false`, `pagina`, `limite` | 200 con `sucursales`, `pagina`, `limite` y `total`. |
| `POST /api/v1/sucursales` | `codigo` y `nombre` | 201, datos de la sucursal y cabecera `Location`. |
| `GET /api/v1/sucursales/:id` | ID de sucursal | 200 con sus datos. |
| `PATCH /api/v1/sucursales/:id` | Al menos uno de `codigo`, `nombre` o `activa` | 200 con los datos actualizados. |
| `DELETE /api/v1/sucursales/:id` | ID de sucursal | 204. Desactiva la sucursal y conserva su fila. |

La representación incluye `id`, `codigo`, `nombre`, `activa` y `creadaEn` en UTC. El código es único y se normaliza a mayúsculas. El listado usa página 1, 20 filas por defecto y 100 como máximo. El Administrador gestiona globalmente. Una cuenta con concesión explícita de `sucursales.administrar` puede consultar, editar o desactivar únicamente su sucursal activa con asignación vigente.

La desactivación revoca las sesiones que tienen activa la sede y conserva sus asignaciones. La reactivación puede habilitar nuevamente esas asignaciones, con un nuevo ingreso para las sesiones ya revocadas. La desactivación de sede y el retiro de asignaciones comparten el bloqueo del perfil Administrador con el [módulo de usuarios](usuarios.md#integridad-errores-y-pruebas).

## Asignaciones y sucursal activa

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/v1/sucursales/:id/usuarios` | ID de sucursal | 200 con `asignaciones`. Cada fila incluye `usuarioId`, `nombreUsuario`, `vigente`, `asignadaEn` y `revocadaEn`. |
| `PUT /api/v1/sucursales/:id/usuarios/:usuarioId` | IDs de sucursal y usuario activos | 200 con `cambiado` booleano. |
| `DELETE /api/v1/sucursales/:id/usuarios/:usuarioId` | IDs de sucursal y usuario | 200 con `cambiado` booleano. |
| `GET /api/v1/sucursales/autorizadas` | Sin cuerpo | 200 con `sucursalActivaId` y `sucursales` disponibles para la sesión. |
| `PATCH /api/v1/sucursales/activa` | `sucursalId` de una sede activa asignada | 200 con `sucursalActiva` en la representación habitual. |

Las primeras tres rutas requieren `sucursales.reasignar`, reservado al Administrador. Los retiros conservan la asignación y su fecha de revocación, revocan las sesiones de ese par y registran la transición. Una reasignación renueva el inicio de la asignación y conserva el historial de cambios en auditoría.

Cualquier usuario con sesión vigente puede consultar sus asignaciones activas y cambiar de sede entre ellas, salvo que sea responsable de una caja abierta. El disparador `impedir_cambio_sucursal_con_caja_abierta` de la migración 007 bloquea el cambio en la base y `modulos/acceso/sesiones.ts` traduce ese rechazo a HTTP 409; las operaciones pendientes de venta se verificarán en la misma transacción cuando exista ese módulo. El cambio afecta solo a la sesión presentada, conserva su inicio y límite absoluto y registra sede anterior y destino. [Reglas ratificadas](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja).

## Errores y pruebas

La API devuelve 400 por datos inválidos, 401 por sesión inválida, 403 por falta de autorización o destino ajeno, 404 por recurso inexistente y 409 por duplicados, asignación con recursos inactivos, responsabilidad de una caja abierta o una operación que dejaría al sistema sin administrador operativo. [Formato de errores](api.md#rutas-de-salud).

Pasaron seis pruebas de sucursales y configuración contra MariaDB 10.4.32 temporal. Incluyen CRUD, acceso directo, asignación posterior al ingreso, cambio de sede, aislamiento y revocación de sesiones, concurrencia y reversión de cambios cuando falla la auditoría. La prueba SQL de la migración 007 verificó el bloqueo de cambio de sucursal con caja abierta y su liberación al cerrarla; la API de cajas comprobó el rechazo HTTP 409 y la liberación después del cierre. El 28/12/2026 la suite completa del servidor aprobó 141 pruebas. [Evidencia en sucursales.test.ts](../../aplicacion/servidor/src/modulos/sucursales/sucursales.test.ts) · [Evidencia de cajas](cajas.md#errores-y-pruebas).
