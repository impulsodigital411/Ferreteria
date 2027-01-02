# Permisos y sucursal activa

El módulo `aplicacion/servidor/src/modulos/permisos/` implementa el catálogo, el evaluador y las guardas de Fastify para D-02, D-03 y D-04. Consulta `perfiles`, `permisos`, `perfil_permisos` y `usuario_permisos` con la identidad de la sesión. Los cambios de permisos usan el servicio de [auditoría transversal](auditoria.md).

## Evaluación y alcance

- Cada operación parte de una sesión vigente. El servidor vuelve a comprobar el usuario, el perfil, la sucursal activa y su asignación. Lee los permisos efectivos en la misma transacción y deniega cuando falta una concesión. [Autorización en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request).
- Las operaciones locales usan la sucursal activa. El Administrador puede gestionar otras sucursales mediante `sucursales.administrar` y `sucursales.reasignar`. Una concesión expresa de `sucursales.administrar` a otra cuenta se limita a su sede activa asignada y a rutas con destino explícito. Para consultar stock externo se necesitan `inventario.consultar` y `inventario.consultar_otras_sucursales`, una asignación vigente a la sucursal de destino y la [opción del negocio habilitada](configuracion.md#precedencia-y-concurrencia).
- Cada consulta de costos y ganancias exige su clave expresa. Para auditoría global se requiere `auditoria.consultar_global` junto al permiso de la vista solicitada. El alcance global de auditoría y la consulta externa de stock son permisos distintos.
- El perfil reservado `administrador` obtiene los permisos del catálogo por D-02. También requiere sesión y sucursal vigentes y respeta el alcance de la operación. El servicio rechaza cambios de permisos destinados al perfil Administrador o a sus usuarios y rechaza delegar las claves reservadas de la matriz.

### Precedencia aprobada

El motor aplica primero las restricciones del Administrador de sistema y el alcance de la operación. Para los demás perfiles se aplica la regla individual explícita, luego la del perfil y, si ambas faltan, la denegación por defecto. Una excepción individual puede conceder o restringir un permiso del perfil dentro de los límites de la operación.

## Integración en Fastify

`servidor.permisos.exigir(clave, resolverSucursal)` devuelve una guarda `preHandler`. La ruta elige la clave y, si corresponde, extrae el ID de sucursal del recurso. La guarda usa la cookie de sesión y la protección de las [rutas autenticadas](autenticacion.md#protección-de-acceso).

Para consultas sensibles o escrituras usar `servidor.permisos.ejecutar(solicitud, respuesta, permiso, operacion)` y ejecutar la operación con el `consultar` recibido. El evaluador, la operación y cualquier evento auditado comparten la transacción. El contexto de la operación contiene el actor, la sucursal autorizada y el ID de solicitud. Para auditoría global, especificar la vista en `vistaAuditoria`. Las rutas de permisos explícitos reutilizan `guardarCambioPermiso` dentro de la guarda. Las rutas que consultan o cambian la sede de la propia sesión pasan `null` como permiso y validan la identidad y las asignaciones dentro de la transacción.

Las escrituras administrativas bloquean primero la fila del perfil de sistema. Los cambios de cuenta, sede o asignación que puedan retirar el último acceso administrativo comprueban la existencia de un administrador operativo antes de confirmar la transacción. [Integridad de usuarios](usuarios.md#integridad-errores-y-pruebas).

## Capacidades para navegación

`GET /api/v1/acceso/contexto` aplica el mismo evaluador a la sesión vigente para construir `capacidades`. Cada bandera describe una operación disponible y las rutas de negocio vuelven a validar el permiso al recibir la petición.

| Bandera | Clave y ámbito |
|---|---|
| `usuarios` | `usuarios.administrar` |
| `perfiles` | `perfiles.administrar` |
| `permisos` | `permisos.administrar` |
| `sucursales` | `sucursales.administrar` sin destino, para administración global |
| `sucursalActiva` | `sucursales.administrar` con la sede activa como destino |
| `asignaciones` | `sucursales.reasignar` |
| `configuracionGeneral` | `configuraciones.editar_general` |
| `configuracionSucursal` | `configuraciones.editar` con la sede activa como destino |
| `proveedores` | `proveedores.editar` |
| `compras` | `compras.consultar` con la sede activa como destino |
| `comprasRegistrar` | `compras.registrar` con la sede activa como destino |
| `comprasAdjuntos` | `compras.consultar_adjuntos` y `auditoria.consultar_avanzada`, ambas con la sede activa como destino |
| `inventario` | `inventario.consultar` con la sede activa como destino |
| `inventarioAjustar` | `inventario.ajustar` con la sede activa como destino |
| `inventarioOtrasSucursales` | `inventario.consultar_otras_sucursales` con la sede activa como destino |
| `cajas` | `configuraciones.editar` o alguna de `caja.cobrar`, `caja.abrir`, `caja.cerrar` y `caja.registrar_movimiento`, con la sede activa como destino |
| `cajasAdministrar` | `configuraciones.editar` con la sede activa como destino |
| `cajaAbrir` | `caja.abrir` con la sede activa como destino |
| `cajaRegistrarMovimiento` | `caja.registrar_movimiento` con la sede activa como destino |
| `cajaCerrar` | `caja.cerrar` con la sede activa como destino |

Salvo `cajas`, que usa OR sobre las claves de lectura de caja, las banderas compuestas exigen todas sus solicitudes; `comprasAdjuntos` no se concede si falta `auditoria.consultar_avanzada`. La consulta de otra sede sigue exigiendo además una asignación vigente y la configuración habilitada al usarse. Las banderas se recalculan al cambiar la sucursal activa.

## Matriz inicial aprobada

La [migración 004](../../database/migraciones/004_cargar_perfiles_y_permisos.sql) incorpora cuatro perfiles, 16 claves de catálogo y 15 concesiones de perfil. La [migración 005](../../database/migraciones/005_habilitar_administracion.sql) añade tres claves reservadas y conserva las concesiones iniciales. La [migración 006](../../database/migraciones/006_crear_inventario.sql) añade ocho claves de inventario y la [migración 007](../../database/migraciones/007_crear_ventas_y_caja.sql) añade seis claves operativas de ventas y caja sin modificar las concesiones. «Sin concesión» indica que la plantilla parte de la denegación por defecto. Un Administrador puede configurar esos permisos individualmente, salvo las acciones reservadas al sistema.

| Clave | Administrador | Vendedor | Encargado | Depósito |
|---|---|---|---|---|
| `usuarios.administrar` | Reservado | Sin concesión | Sin concesión | Sin concesión |
| `perfiles.administrar` | Reservado | Sin concesión | Sin concesión | Sin concesión |
| `permisos.administrar` | Reservado | Sin concesión | Sin concesión | Sin concesión |
| `perfiles.consultar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `sucursales.administrar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `sucursales.reasignar` | Reservado | Sin concesión | Sin concesión | Sin concesión |
| `configuraciones.editar_general` | Reservado | Sin concesión | Sin concesión | Sin concesión |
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
| `ventas.anular` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `ventas.devolver` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `ventas.ajustar_total` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `caja.abrir` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `caja.cerrar` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |
| `caja.registrar_movimiento` | Acceso de sistema | Sin concesión | Sin concesión | Sin concesión |

El cobro se autoriza en la sucursal activa. La consulta de stock externo del Vendedor exige una asignación vigente y la configuración del negocio habilitada. La API de inventario aplica estas claves: `inventario.consultar` para existencias, lotes y movimientos; `inventario.consultar_otras_sucursales` para otra sede; e `inventario.ajustar` para mínimos, ajustes y conteos iniciales. El vendedor prepara ventas según sus permisos y la autorización de cobro es independiente. La API de [cajas](cajas.md) ya aplica `caja.abrir`, `caja.cerrar` y `caja.registrar_movimiento`; la administración de cajas usa `configuraciones.editar` y la lectura admite esa clave o cualquiera de las claves de caja, incluida `caja.cobrar`. La API de [ventas](ventas.md) aplica `ventas.registrar` a la consulta de artículos, al cálculo previo, a la confirmación y a la consulta individual; exige `ventas.ajustar_total` cuando se envían descuentos o recargos, `caja.cobrar` para confirmar y `costos.consultar` para exponer costos. La confirmación registra los cobros como movimientos de caja vinculados; las rutas de devoluciones y anulaciones aún no existen.

## Claves de inventario

`006_crear_inventario.sql` agrega las claves siguientes al catálogo. El Administrador obtiene acceso por la regla del sistema. Los perfiles predeterminados conservan sus 15 concesiones iniciales y las claves nuevas admiten delegación explícita. [Migraciones](base_datos.md#actualización-incremental).

| Alcance | Claves |
|---|---|
| General | `catalogo.editar`, `proveedores.editar`, `precios.editar_general`, `precios.ajustar_masivo`. |
| Sucursal activa | `compras.consultar`, `compras.registrar`, `compras.consultar_adjuntos`, `precios.editar_sucursal`. |

El servicio de [precios](precios.md) comprueba `precios.ajustar_masivo` y además la clave de edición del ámbito elegido; las sugerencias exigen la edición del ámbito, asignación vigente para el general y las claves expresas `costos.consultar` y `ganancias.consultar`. La [consulta de adjuntos](compras.md#adjuntos-privados-de-compra) exige `compras.consultar_adjuntos`, `auditoria.consultar_avanzada` y la compra en la sede activa; la carga exige `compras.registrar`. Se mantienen las claves expresas para costos y ganancias.

## Claves de ventas y caja

`007_crear_ventas_y_caja.sql` agrega seis claves para el catálogo. El Administrador obtiene acceso por la regla del sistema. Los perfiles predeterminados conservan sus 15 concesiones iniciales y las claves admiten delegación explícita mediante el motor de permisos. [Migraciones](base_datos.md#actualización-incremental).

| Alcance | Claves |
|---|---|
| Sucursal activa | `ventas.anular`, `ventas.devolver`, `ventas.ajustar_total`, `caja.abrir`, `caja.cerrar`, `caja.registrar_movimiento`. |

`ventas.ajustar_total` habilita los descuentos y recargos simples sobre el total. El vendedor prepara la venta según sus permisos y el cobro se autoriza con `caja.cobrar` de forma independiente. Las claves de ventas y caja están inicialmente disponibles para el Administrador y son delegables; las acciones reservadas del Administrador de sistema mantienen su restricción. La API de [cajas](cajas.md) ya aplica `caja.abrir`, `caja.cerrar` y `caja.registrar_movimiento`; la lectura admite además `caja.cobrar` y la administración de cajas reutiliza `configuraciones.editar`. La interfaz de cajas usa `cajas` para mostrar el acceso, `cajasAdministrar` para alta, edición y baja lógica, y las banderas de acción para abrir, mover, arquear y cerrar, sin reemplazar la revalidación del servidor. La API de [ventas](ventas.md) ya aplica `ventas.registrar` y `ventas.ajustar_total` al cálculo previo y a la confirmación, `caja.cobrar` a la confirmación con cobros vinculados y `costos.consultar` a la exposición de costos. Las rutas de devoluciones y anulaciones aún no existen y los permisos de consulta o resumen quedan en los [detalles pendientes](../analisis/acuerdos_alcance.md#detalles-técnicos-pendientes).

## Pruebas locales

El 15/12/2026 aprobaron la compilación, 58 pruebas del servidor y una de la interfaz. La suite usó MariaDB 10.4.32 aislada y datos ficticios. Se comprobó la precedencia en ambos sentidos, el cobro de Vendedor y Encargado, el stock externo sujeto a configuración, las restricciones del Administrador y la auditoría de cambios. La instalación limpia y la actualización con `004` produjeron el mismo catálogo y concesiones iniciales. [Cómo ejecutar las pruebas con MariaDB temporal](autenticacion.md#pruebas-locales).

El 17/12/2026, las pruebas de administración verificaron las claves reservadas, la denegación directa por API y el límite de la administración delegada a la sede activa. La instalación limpia y la actualización con `005` coincidieron en las 19 claves y las 15 concesiones iniciales. [Evidencia de permisos por API](usuarios.md#integridad-errores-y-pruebas) y [pruebas de migraciones](base_datos.md#pruebas-ejecutadas).

El 21/12/2026, las pruebas de precios verificaron las concesiones explícitas de `precios.editar_general`, `precios.editar_sucursal`, `precios.ajustar_masivo`, `costos.consultar` y `ganancias.consultar`, y rechazaron con 403 la falta de permiso de ámbito, la asignación ajena en sugerencias y el ajuste masivo sin su clave. No se modificó la matriz productiva. [Evidencia de precios](precios.md#pruebas).

El 25/12/2026 `npm run compilar:servidor` compiló sin errores y la prueba focalizada de `permisos.test.ts` aprobó 13 pruebas. Se verificaron las capacidades limitadas y de Administrador, las concesiones y denegaciones individuales, la composición de `comprasAdjuntos`, el recálculo al cambiar de sucursal y la denegación de `inventario.consultar` sin afectar `inventario.ajustar`.

El 28/12/2026 la instalación limpia y la actualización aislada con `007` coincidieron en 33 permisos y 15 concesiones de perfil; las seis claves nuevas de ventas y caja quedaron sin concesiones predeterminadas. La suite completa del servidor aprobó 136 pruebas en MariaDB 10.4.32 aislada. [Pruebas de migraciones](base_datos.md#pruebas-ejecutadas).

Ese mismo día, las pruebas de la API de cajas verificaron la administración con `configuraciones.editar`, la lectura con las claves de caja, la apertura con `caja.abrir`, los movimientos con `caja.registrar_movimiento`, los arqueos y el cierre con `caja.cerrar`, la denegación sin permiso y el aislamiento por sucursal. La suite completa del servidor aprobó 141 pruebas en MariaDB 10.4.32 aislada. [Evidencia de cajas](cajas.md#errores-y-pruebas).

El 29/12/2026 `permisos.test.ts` aprobó 13 pruebas con las banderas de cajas: el Vendedor obtuvo `cajas` por `caja.cobrar`, Depósito no obtuvo ninguna, el Administrador obtuvo todas, conceder `configuraciones.editar` habilitó `cajasAdministrar` y denegarla individualmente lo deshabilitó sin quitar `cajas`; denegar `caja.registrar_movimiento` afectó solo esa bandera y denegar todas las claves de lectura y edición quitó `cajas`. La suite completa del servidor aprobó 141 pruebas en MariaDB 10.4.32 aislada y la interfaz aprobó 8, incluidas 4 de cajas con `fetch` simulado. La ejecución focalizada de Playwright de `cajas.spec.ts` aprobó 3 recorridos: comprobó que un Vendedor con lectura ve el detalle sin acciones de escritura y recibe 403 en altas, bajas, movimientos, arqueos y cierres; que un Vendedor con `caja.abrir` abre desde la interfaz y mantiene el mismo rechazo en las demás escrituras; y que Depósito no ve el acceso ni obtiene la lectura. [Evidencia de cajas](cajas.md#errores-y-pruebas).

El 29/12/2026 las cuatro pruebas focalizadas de `ventas.test.ts` aprobaron en MariaDB aislada: un Vendedor sin `ventas.ajustar_total` recibió 403 al cotizar con descuento y, tras una concesión individual temporal, pudo aplicar descuentos y recargos; denegar `ventas.registrar` produjo 403 en la consulta de artículos. También se comprobó que los costos de lote se ocultaron sin `costos.consultar` y se mostraron al Administrador. No se modificó la matriz de permisos ni se volvió a ejecutar la suite completa. [Evidencia de ventas](ventas.md#errores-y-pruebas).
