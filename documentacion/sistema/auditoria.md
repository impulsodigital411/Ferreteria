# Auditoría transversal

`aplicacion/servidor/src/servicios/auditoria.ts` registra eventos de negocio en `eventos_auditoria` para D-07. Recibe la consulta de una transacción activa, el contexto de la operación autorizada y un descriptor tipado. Los módulos de administración confirman cada mutación y su evento en la misma transacción. Si el evento falla, la transacción revierte la mutación.

## Datos registrados

| Dato | Origen |
|---|---|
| Usuario y sucursal | Identidad y alcance verificados por el backend. Un evento global sin sede asociada registra `NULL`. |
| Fecha UTC | Valor predeterminado de `ocurrido_en` en MariaDB. |
| Acción, entidad y referencia | Clave del catálogo, `sesiones.cambiar_sucursal` o `compras.registrar`, entidad admitida y su ID decimal. |
| ID de solicitud | UUID generado por Fastify y conservado en `detalle`. |
| Cambio de permiso | Clave del permiso y efectos anterior y posterior. `null` representa la ausencia de una regla explícita. |
| Alta, edición y desactivación | Tipo de operación. Las ediciones de cuentas, perfiles, sedes y proveedores guardan solo los nombres de los campos modificados, incluidos identificador comercial y contacto cuando cambian. El alta de compras, ajustes y conteos registra `{ operacion: 'alta' }` sin proveedor, referencias, importes, motivos ni líneas. Los cambios de stock mínimo guardan variante, sucursal y valores anterior y nuevo. |
| Asignación y revocación de sede | Operación, usuario afectado y sucursal. |
| Cambio de sucursal activa | Sucursal anterior y destino del cambio. |
| Configuración | Clave admitida, versión y valores booleanos anterior y nuevo. El valor anterior puede ser `null` si faltaba un valor explícito. |
| Precio | `precios.editar_general` o `precios.editar_sucursal`, entidad `precio`, referencia a la variante y detalle `precio` con `sucursalId`, versión, precios y márgenes anterior y nuevo. |
| Ajuste masivo de precios | `precios.ajustar_masivo`, entidad `precio`, referencia a la variante y detalle `precio` más `ajustePrecios` con porcentaje, huella de la vista previa y total. |
| Caja | `configuraciones.editar`, entidad `caja`, referencia a la caja y detalle con `operacion` de alta, desactivación o edición y los campos modificados. |
| Sesión de caja | Apertura: `caja.abrir`, entidad `sesion_caja`, referencia a la sesión y `{ operacion: 'alta' }`. Cierre: `caja.cerrar`, entidad `sesion_caja`, referencia a la sesión y `{ operacion: 'edicion' }`. |
| Movimiento manual de caja | `caja.registrar_movimiento`, entidad `movimiento_caja`, referencia al movimiento y `{ operacion: 'alta' }`, sin importes ni motivos. |
| Arqueo de caja | `caja.cerrar`, entidad `arqueo_caja`, referencia al arqueo y `{ operacion: 'alta' }`, sin montos ni motivos. |
| Movimiento vinculado de caja | `caja.cobrar` para ventas o `ventas.devolver` para devoluciones, entidad `movimiento_caja`, referencia al movimiento y `{ operacion: 'alta' }`, sin importes. |
| Adjunto de compra | Alta: `compras.registrar`, entidad `adjunto_compra`, referencia al adjunto y detalle `operacion: 'alta'` con `adjunto: { compraId, formato, bytes, huella }`. Listado: `compras.consultar_adjuntos`, entidad `compra`, referencia a la compra y `operacion: 'consulta'`. Descarga: `compras.consultar_adjuntos`, entidad `adjunto_compra`, referencia al adjunto y `operacion: 'descarga'` con los mismos metadatos de imagen. No incluye clave de almacenamiento, ruta, nombre original ni contenido. |

El escritor construye el JSON desde campos admitidos y omite cuerpos de solicitudes, credenciales, tokens, hashes y texto libre. Los disparadores existentes protegen las filas frente a edición y borrado. Los cambios repetidos con el mismo efecto conservan un solo evento por transición efectiva. [Registro de eventos en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude).

## Uso por otros módulos

Ejecutar la mutación con el `consultar` provisto por `servidor.permisos.ejecutar`. Dentro de esa transacción, esperar `registrarEventoAuditoria(consultar, contexto, evento)` antes de devolver el resultado. El `contexto` identifica al actor y la sucursal autorizados. Una operación nueva que necesite datos adicionales define su lista de campos admitidos en el escritor.

Los errores HTTP conservan su trazabilidad técnica con el ID de solicitud. Las vistas simple y avanzada y su filtrado se incorporarán en las funcionalidades de consulta de auditoría; los eventos de alta, consulta y descarga de adjuntos ya se registran en las rutas de [compras](compras.md#adjuntos-privados-de-compra). La [matriz aprobada](permisos.md#matriz-inicial-aprobada) distingue la vista y el alcance global. Los costos y las ganancias requerirán sus permisos expresos también en esas vistas.

## Pruebas locales

En MariaDB 10.4.32 aislada se comprobó la persistencia del actor, la sucursal, la fecha y la referencia, el descarte de detalles libres y la denegación de escrituras de auditoría fuera de una transacción. Se retiró el permiso de inserción de eventos de la cuenta ficticia y se verificó que el cambio de permiso se revirtió. Los disparadores rechazaron la edición y el borrado de un evento existente. [Ejecución de la suite](permisos.md#pruebas-locales).

Las suites de administración comprobaron los metadatos de usuarios y cambios de sede, y la reversión de cuentas, asignaciones y versiones de configuración cuando falla la escritura de auditoría. [Pruebas de usuarios](usuarios.md#integridad-errores-y-pruebas) y [pruebas de sucursales](sucursales.md#errores-y-pruebas).

La suite de compras verificó el evento `compras.registrar` de entidad `compra` con el ID de la compra, sin datos libres ni importes, y la reversión completa de la solicitud de idempotencia, la compra, los lotes, los movimientos y las existencias cuando se retira el permiso de inserción de auditoría. [Errores y pruebas de compras](compras.md#errores-y-pruebas).

La suite de inventario verificó `inventario.ajustar` en entidad `existencia` con los valores de mínimo, en entidad `movimiento_inventario` por cada ajuste sin motivo ni saldos en el detalle, y en entidad `conteo_inicial` para alta y conciliación. También comprobó la reversión completa de ajustes y conciliaciones, incluidas compra, lote, movimiento, existencia y solicitud idempotente, cuando falla la escritura de auditoría. [Errores y pruebas de inventario](inventario.md#errores-y-pruebas).

La suite de precios verificó `precios.editar_general`, `precios.editar_sucursal` y `precios.ajustar_masivo` con entidad `precio`, referencia a la variante, operación, versión, precios y márgenes anteriores y nuevos; en los ajustes masivos comprobó el porcentaje, la huella y el total, y la reversión de la confirmación cuando la vista previa o la versión cambiaron. [Evidencia de precios](precios.md#pruebas).

La suite de adjuntos verificó el alta en entidad `adjunto_compra` con formato, bytes y huella; la consulta en entidad `compra`; la descarga en entidad `adjunto_compra`; la ausencia de clave de almacenamiento y costos; y la reversión conjunta de fila y auditoría cuando falla la escritura en disco. También comprobó que una descarga alterada no registra un evento de descarga. [Evidencia de adjuntos](compras.md#errores-y-pruebas).

La suite de cajas verificó `configuraciones.editar` en entidad `caja`, `caja.abrir` en `sesion_caja`, `caja.registrar_movimiento` en `movimiento_caja`, `caja.cerrar` en `arqueo_caja` y `sesion_caja`, y `caja.cobrar` o `ventas.devolver` en `movimiento_caja` para los movimientos vinculados. Comprobó que los eventos de movimiento y arqueo no incluyan importes ni motivos y que la auditoría comparta la transacción de la operación. [Evidencia de cajas](cajas.md#errores-y-pruebas).
