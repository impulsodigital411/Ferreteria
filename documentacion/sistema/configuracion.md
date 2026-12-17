# Configuración del negocio

`aplicacion/servidor/src/modulos/configuraciones/` implementa HU-27 con la tabla `configuraciones`. El módulo comparte la resolución de valores con el motor de permisos. La clave disponible es `inventario.consulta_otras_sucursales` y acepta un booleano JSON.

## Contrato HTTP

| Ruta | Permiso y alcance | Respuesta |
|---|---|---|
| `GET /api/v1/configuraciones/general/:clave` | `configuraciones.editar_general`, reservado al Administrador | 200 con el valor general y su vigencia. |
| `PUT /api/v1/configuraciones/general/:clave` | Mismo alcance general | 200 con la nueva versión. |
| `GET /api/v1/configuraciones/sucursales/:id/:clave` | `configuraciones.editar` efectivo y sede activa con asignación vigente | 200 con el valor local y el valor efectivo. |
| `PUT /api/v1/configuraciones/sucursales/:id/:clave` | Mismo alcance de sucursal | 200 con la nueva versión. |

Las rutas requieren cookie vigente y la [protección CSRF](autenticacion.md#protección-de-acceso). El cuerpo de PUT contiene `valor` booleano y `version` como cadena decimal. GET y PUT devuelven `clave`, `sucursalId` como cadena decimal o `null`, `valor` como booleano o `null`, `version`, `valorEfectivo` y `origen` como `"sucursal"`, `"general"` o `"predeterminado"`.

## Precedencia y concurrencia

Para la sucursal activa, el valor local prevalece sobre el general. Si ambos están ausentes, `valorEfectivo` es `true`. Un valor heredado mantiene `valor: null` y `version: "0"` en el ámbito sin fila. Un valor histórico de otro tipo se interpreta como deshabilitado. La opción habilitada es una de las condiciones para [consultar stock externo](permisos.md#evaluación-y-alcance).

Usar la versión obtenida al leer. La versión `"0"` crea el valor del ámbito y la unicidad de la base admite una sola creación concurrente. Cada actualización compara y aumenta la versión en la misma consulta. Si otro cambio ya avanzó la versión, la API devuelve 409 y el cliente puede volver a leer antes de reintentar. La edición y su evento con valor anterior, valor nuevo y versión se confirman en la misma transacción.

La API devuelve 400 por tipo de valor, versión o ID inválido, 401 por sesión inválida, 403 por alcance o permisos insuficientes, y 404 por clave desconocida. [Formato de errores](api.md#rutas-de-salud).

## Pruebas locales

Se verificaron el valor predeterminado, la herencia general, la prioridad local, el control de tipos y alcance, las escrituras concurrentes con la misma versión y la reversión de la actualización cuando falla la auditoría. [Evidencia en sucursales.test.ts](../../aplicacion/servidor/src/modulos/sucursales/sucursales.test.ts).
