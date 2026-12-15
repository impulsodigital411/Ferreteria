# Permisos y sucursal activa

El módulo `aplicacion/servidor/src/modulos/permisos/` implementa el catálogo, el evaluador y las guardas de Fastify para D-02, D-03 y D-04. Consulta `perfiles`, `permisos`, `perfil_permisos` y `usuario_permisos` con la identidad de la sesión. Los cambios de permisos usan el servicio de [auditoría transversal](auditoria.md).

## Evaluación y alcance

- Cada operación parte de una sesión vigente. El servidor vuelve a comprobar el usuario, el perfil, la sucursal activa y su asignación. Lee los permisos efectivos en la misma transacción y deniega cuando falta una concesión. [Autorización en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request).
- Las operaciones de sucursal usan la sucursal activa como destino predeterminado y rechazan un destino diferente. Para consultar stock externo se necesitan `inventario.consultar` y `inventario.consultar_otras_sucursales`, una asignación vigente a la sucursal de destino y la opción `inventario.consulta_otras_sucursales` habilitada. La opción de la sucursal activa tiene prioridad sobre la general y se considera habilitada cuando ambas faltan. Un valor presente debe ser el booleano JSON `true` para habilitarla.
- Cada consulta de costos y ganancias exige su clave expresa. Para auditoría global se requiere `auditoria.consultar_global` junto al permiso de la vista solicitada. El alcance global de auditoría y la consulta externa de stock son permisos distintos.
- El perfil reservado `administrador` obtiene los permisos del catálogo por D-02. También requiere sesión y sucursal vigentes y respeta el alcance de la operación. `permisos.administrar` y `sucursales.reasignar` quedan reservados a ese perfil. El servicio rechaza cambios de permisos destinados al perfil Administrador o a sus usuarios y rechaza delegar las claves reservadas. La desactivación y reasignación de cuentas pertenecen al futuro CRUD.

### Precedencia aprobada

El motor aplica primero las restricciones del Administrador de sistema y el alcance de la operación. Para los demás perfiles se aplica la regla individual explícita, luego la del perfil y, si ambas faltan, la denegación por defecto. Una excepción individual puede conceder o restringir un permiso del perfil dentro de los límites de la operación.

## Integración en Fastify

`servidor.permisos.exigir(clave, resolverSucursal)` devuelve una guarda `preHandler`. La ruta elige la clave y, si corresponde, extrae el ID de sucursal del recurso. La guarda usa la cookie de sesión y la protección de las [rutas autenticadas](autenticacion.md#protección-de-acceso).

Para consultas sensibles o escrituras usar `servidor.permisos.ejecutar(solicitud, respuesta, permiso, operacion)` y ejecutar la operación con el `consultar` recibido. El evaluador, la operación y cualquier evento auditado comparten la transacción. El contexto de la operación contiene el actor, la sucursal autorizada y el ID de solicitud. Para auditoría global, especificar la vista en `vistaAuditoria`. El servicio `cambiarPermiso` aplica esta guarda a las concesiones y revocaciones de perfiles y usuarios. Este incremento registra las guardas en Fastify y ofrece el servicio de administración a los módulos internos.

## Matriz inicial aprobada

La [migración 004](../../database/migraciones/004_cargar_perfiles_y_permisos.sql) incorpora cuatro perfiles, 16 claves de catálogo y 15 concesiones de perfil. Conserva los perfiles, permisos y efectos preexistentes. «Sin concesión» indica que la plantilla parte de la denegación por defecto. Un Administrador puede configurar esos permisos individualmente, salvo las acciones reservadas al sistema.

| Clave | Administrador | Vendedor | Encargado | Depósito |
|---|---|---|---|---|
| `permisos.administrar` | Reservado | Sin concesión | Sin concesión | Sin concesión |
| `perfiles.consultar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `sucursales.administrar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `sucursales.reasignar` | Reservado | Sin concesión | Sin concesión | Sin concesión |
| `configuraciones.editar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `catalogo.consultar` | Acceso de sistema | Conceder | Conceder | Conceder |
| `inventario.consultar` | Acceso de sistema | Conceder | Conceder | Conceder |
| `inventario.consultar_otras_sucursales` | Acceso de sistema | Conceder | Conceder | Conceder |
| `inventario.ajustar` | Acceso de sistema | Sin concesión | Conceder | Sin concesión |
| `ventas.registrar` | Acceso de sistema | Conceder | Conceder | Sin concesión |
| `caja.cobrar` | Acceso de sistema | Conceder | Conceder | Sin concesión |
| `costos.consultar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `ganancias.consultar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `auditoria.consultar_simple` | Acceso de sistema | Sin concesión | Conceder | Sin concesión |
| `auditoria.consultar_avanzada` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `auditoria.consultar_global` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |

El cobro se autoriza en la sucursal activa. La consulta de stock externo del Vendedor exige una asignación vigente y la configuración del negocio habilitada. Los flujos de negocio usarán estas claves cuando se implementen sus rutas. La protección del último administrador al cambiar su perfil o estado se tratará al incorporar las operaciones de cuentas.

## Pruebas locales

El 15/12/2026 aprobaron la compilación, 58 pruebas del servidor y una de la interfaz. La suite usó MariaDB 10.4.32 aislada y datos ficticios. Se comprobó la precedencia en ambos sentidos, el cobro de Vendedor y Encargado, el stock externo sujeto a configuración, las restricciones del Administrador y la auditoría de cambios. La instalación limpia y la actualización con `004` produjeron el mismo catálogo y concesiones iniciales. [Cómo ejecutar las pruebas con MariaDB temporal](autenticacion.md#pruebas-locales).
