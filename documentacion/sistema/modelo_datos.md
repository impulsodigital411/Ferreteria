# Modelo de datos conceptual

Diseño lógico del maestro 0.4. El esquema versionado cubre la base segura, el registro interno de productos e inventario y la estructura de ventas y caja de la migración 007. La API de [cajas](cajas.md) ya implementa administración de cajas, sesiones, movimientos manuales, resumen, arqueos y cierre; la API de [ventas](ventas.md) implementa la consulta operativa de artículos, el cálculo previo valorizado sin escribir en estas tablas, y la confirmación transaccional que escribe ventas, detalles, salidas de lotes, pagos, movimientos de stock y movimientos de caja, además de su consulta individual. Las devoluciones y anulaciones aún no están implementadas. Las reglas funcionales están ratificadas en [acuerdos de alcance](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja), mientras las cuestiones abiertas restantes se documentan en los [detalles pendientes](../analisis/acuerdos_alcance.md#detalles-técnicos-pendientes). [Base de datos](base_datos.md).

Se usa InnoDB, IDs `BIGINT`, claves foráneas, fechas en UTC y bajas lógicas para los catálogos administrativos y de productos. Las cantidades, costos y precios unitarios usan `DECIMAL(18,4)` y los importes ARS usan `DECIMAL(18,2)`. Las unidades de conteo requieren cantidades base enteras. [Reglas ratificadas](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-productos-e-inventario).

## Entidades

| Entidad | Datos y relaciones | Integridad |
| --- | --- | --- |
| sucursales | id, nombre, estado | código único. No borrar historial |
| usuarios, perfiles, permisos | Identidad, hash, estado, catálogo de acciones y un perfil obligatorio por usuario. | Usuario único y permiso por módulo y acción. Un perfil admite varios usuarios y se conserva mientras tenga usuarios asignados. |
| perfil_permisos, usuario_permisos | perfil/usuario + permiso, efecto | Par único. La regla individual prevalece sobre la del perfil dentro de los límites del Administrador de sistema. |
| usuario_sucursales, sesiones | usuario + sede autorizada. Sesión, sede activa, expiración, revocación | par único. Token hash único. Revocar al quitar acceso |
| categorias, marcas, unidades | nombres y clasificación, dimensiones y precisión por unidad base | catálogos normalizados con referencias protegidas |
| productos, variantes | producto interno, variante inventariable, clave de identidad, código estable, unidad y atributos | identidades y código interno únicos |
| claves_escaneo, codigos_producto, presentaciones | clave de resolución, ámbito, presentación, proveedor si aplica y factor exacto | un código resuelve dentro de su ámbito. Su vínculo se conserva al desactivarlo |
| proveedores | ficha común con nombre, contacto y estado | identificador comercial único cuando se conoce |
| compras, detalle_compra | sede, proveedor, actor, fecha y origen. Variante, presentación, cantidad original y base, importe y costo | ingreso idempotente. Costo y conversión confirmados inmutables |
| conteos_iniciales | recuento por sede, variante y presentación, evidencia parcial y referencia al detalle conciliado | el pendiente queda separado del saldo operativo |
| lotes | detalle de ingreso, variante, sede, código, ubicación, cantidad inicial y saldo. El costo proviene del detalle | código y origen estables, saldo no negativo |
| existencias | variante, sede, saldo total, mínimo | UNIQUE(variante,sede). Saldo >= 0 |
| movimientos_stock | sede, variante, lote, tipo, cantidad con signo, origen, actor, motivo y lote de devolución para reingresos | referencia a operación. Un reingreso exige un lote devuelto apto, del mismo contexto, y no se repite. Índice sede/variante/fecha |
| precios, precios_sucursal | variante, precio vigente y margen objetivo en su ámbito | unicidad por variante y sede. Versión para confirmar edición |
| historial_precios | variante, ámbito, versión, precio y margen anterior/nuevo, actor, fecha | solo anexar. Una fila por versión, variante y ámbito |
| cajas, sesiones_caja | caja física/lógica por sede. Apertura, fondo, cierre, actores y monto declarado. Varios puestos autorizados comparten la sesión y cada movimiento conserva su actor | código único por sede. Una sola sesión abierta por caja mediante clave generada. El cierre no se reabre ni se borra |
| ventas, detalle_venta | sede, sesión de caja, vendedor, fecha, importes. Variante, presentación, conversión, cantidad base, precio histórico, descuento y recargo | venta inmutable y sin estado almacenado. Descuento o recargo simple sobre el total, porcentual o fijo, sin acumulación; totales exactos. El estado se deriva de anulaciones y devoluciones |
| salida_lotes | detalle de venta, lote, cantidad, costo histórico unitario | asignación por detalle y lote. Contexto de sede, variante y escala verificado por FK |
| pagos, movimientos_caja | venta, sesión caja, medio, importe, actor. Movimiento, origen, vínculo a pago o reintegro y motivo | un movimiento por pago o reintegro. El pago original identifica el medio y la venta para reintegros. El movimiento replica sesión, actor, medio e importe; el manual exige solicitud y motivo |
| devoluciones, detalle_devolucion | venta original, tipo, motivo, solicitante, autorizador, fecha de autorización, ejecutor y fecha. Renglón original, cantidad e importe | autorizada antes de ejecutarse, inmutable y sin estado almacenado. Una anulación por venta mediante clave generada. El límite acumulado queda a cargo del servicio |
| devolucion_lotes, reintegros | salida original, cantidad, costo, destino `reingreso`, `cuarentena` o `descarte` y motivo fuera de reingreso. Devolución, venta, pago original, medio, importe, sesión caja y actor | preserva costo y vínculo por salida. Solo el lote reingresado puede originar un movimiento de stock y por única vez. Un reintegro por devolución y pago original, con su mismo medio |
| arqueos_caja | sesión y sede, medio, monto esperado, declarado, diferencia, motivo, actor y fecha | único por sesión y medio. Diferencia calculada y motivo obligatorio si no es cero. Inmutable |
| adjuntos_compra | metadatos de imagen privada, compra, formato, tamaño, huella y actor | clave opaca única y límites de tamaño y formato |
| configuraciones | clave tipada, ámbito general o sede, valor, versión | una clave por ámbito. Validar y auditar cambio |
| eventos_auditoria | actor, sede, tipo, referencia, fecha, motivo, cambios permitidos | solo anexar. Índice sede/fecha y referencia. Sin secretos |
| solicitudes_idempotentes | operación, actor, clave, hash de petición, resultado | clave única por ámbito. Conflicto si cambia payload |

El comprobante interno no fiscal se deriva de la venta inmutable: su identificador único es el de la venta y sus datos históricos no se copian en otra tabla. Consultarlo o reimprimirlo no agrega operaciones. El ancho de impresión de 58 u 80 mm es una configuración de interfaz, no una columna de `ventas`.

## Relaciones principales

| Origen | Destino | Relación |
| --- | --- | --- |
| sucursales | usuario sucursales | autoriza (1 a 0..N) |
| usuarios | usuario sucursales | pertenece (1 a 0..N) |
| perfiles | usuarios | Cada usuario tiene exactamente un perfil. Cada perfil admite de cero a muchos usuarios. |
| perfiles | perfil permisos | contiene (1 a 0..N) |
| permisos | perfil permisos | define (1 a 0..N) |
| usuarios | usuario permisos | excepciones (1 a 0..N) |
| productos | variantes | contiene (1 a 0..N) |
| variantes | presentaciones | mide (1 a 0..N) |
| presentaciones | codigos producto | se escanea mediante (1 a 0..N) |
| claves escaneo | codigos producto | delimita el ámbito (1 a 0..N) |
| variantes | existencias | saldo (1 a 0..N) |
| sucursales | existencias | almacena (1 a 0..N) |
| proveedores | compras | provee (1 a 0..N) |
| compras | detalle compra | contiene (1 a 1..N) |
| compras | adjuntos compra | documenta (1 a 0..N) |
| detalle compra | lotes | origina (1 a 1..N) |
| detalle compra | conteos iniciales | concilia (0..1 a 0..1) |
| variantes | lotes | agrupa (1 a 0..N) |
| existencias | lotes | agrega (1 a 0..N) |
| sucursales | cajas | tiene (1 a 0..N) |
| cajas | sesiones caja | abre (1 a 0..N) |
| sesiones caja | ventas | agrupa (1 a 0..N) |
| sesiones caja | movimientos caja | registra (1 a 0..N) |
| sesiones caja | arqueos caja | arquéa (1 a 0..N) |
| ventas | detalle venta | contiene (1 a 1..N) |
| detalle venta | salida lotes | asigna (1 a 1..N) |
| lotes | salida lotes | consume (1 a 0..N) |
| ventas | pagos | cobra (1 a 1..N) |
| pagos | movimientos caja | origina (0..1 a 0..1) |
| pagos | reintegros | reintegra (1 a 0..N) |
| ventas | devoluciones | corrige (1 a 0..N) |
| devoluciones | detalle devolucion | contiene (1 a 1..N) |
| detalle devolucion | devolucion lotes | devuelve (1 a 1..N) |
| salida lotes | devolucion lotes | referencia (1 a 0..N) |
| devolucion lotes | movimientos stock | reingresa (0..1 a 0..1) |
| devoluciones | reintegros | devuelve (1 a 0..N) |
| reintegros | movimientos caja | origina (0..1 a 0..1) |

## Integridad por operación

- **Entradas.** El servicio de inventario confirmará compra, detalle, lote, saldo, movimiento y auditoría en una transacción. Las restricciones SQL comprueban contexto de sede, conversión, costo, saldos y unicidad de la solicitud. El servicio conciliará la suma inicial de lotes con su detalle, el saldo agregado con los lotes y la procedencia de un recuento conciliado. [Contrato de integridad de inventario](base_datos.md#integridad-de-inventario).
- **Ventas.** La migración 007 aporta las tablas, vínculos por sede y los disparadores que vuelven inmutables venta, detalle, salidas, pagos y movimientos. Las restricciones validan los totales, los descuentos y recargos simples sobre el total —porcentuales o fijos, sin acumulación— y el permiso `ventas.ajustar_total` habilita su uso en el servicio. El comprobante interno se deriva de la venta inmutable con su identificador único; consultarlo o reimprimirlo no agrega operaciones. El servicio futuro deberá validar permiso, sesión de caja abierta, cantidades, precio y medios de pago; bloquear saldos y lotes en orden determinista; y confirmar detalle, asignación de lotes, pagos, movimiento de stock, caja y auditoría juntos.
- **Lotes.** El código estable permite etiquetar por contenedor o ubicación según la configuración. Si una mezcla impide identificar el lote, el ajuste queda pendiente de conciliación física. Las reposiciones mantienen los costos de cada detalle y el identificador del lote. Las salidas de venta y devoluciones referencian el lote original con su costo histórico.
- **Devoluciones.** La estructura conserva la venta, cada devolución, sus renglones, los lotes de origen y el destino. La autorización es previa a la ejecución (`autorizada_en <= registrada_en`) y no exige ticket físico si la operación es identificable. La clave generada impide dos anulaciones de la misma venta; la clave única por devolución y pago original impide reintegros duplicados y la FK compuesta exige el mismo medio del pago. Solo un lote con destino `reingreso` puede originar un movimiento de stock, por única vez y con el mismo contexto; los demás destinos exigen motivo y quedan fuera del stock vendible. El servicio deberá validar el límite acumulado por renglón y salida, el importe original y disponible, la distribución determinista de descuentos y recargos y confirmar efectos de stock, caja y auditoría juntos. El reintegro se hace por los medios originales, sin operaciones bancarias automáticas.
- **Caja.** La base admite varias cajas por sede y varios puestos autorizados sobre una sesión, una sola sesión abierta por caja, apertura y cierre con actores, pagos en efectivo, transferencia o tarjeta y movimientos manuales con solicitud y motivo. Los arqueos registran por medio el monto esperado, declarado, la diferencia calculada y su motivo cuando corresponde; son inmutables y únicos por sesión y medio. Una caja cerrada no se reabre. El disparador de `sesiones` bloquea el cambio de sucursal si el usuario es el responsable de una caja abierta y la API de [cajas](cajas.md) traduce el rechazo a 409; las operaciones pendientes de venta se verificarán en la misma transacción cuando ese módulo exista. La API de cajas bloquea la sesión al abrir, mover, arquear y cerrar, concilia por medio y registra cada ingreso o egreso manual; el futuro servicio de ventas usará el contrato transaccional para vincular pagos y reintegros.
- **Datos y acceso.** Validar ámbito de la sede en API y proteger vínculos mediante restricciones y transacciones. Los adjuntos son privados. Los permisos individuales pueden conceder o restringir acciones según la [precedencia aprobada](permisos.md#precedencia-aprobada). Las reglas de retención siguen abiertas.

## Evolución del esquema

- **Base segura.** Identidad, permisos, configuraciones, sedes, sesiones y eventos iniciales.
- **Catálogo e inventario.** La migración 006 incorpora variantes, códigos, proveedores, compras, conteos iniciales, lotes, saldos, movimientos, precios y metadatos de adjuntos. Las rutas y pantallas del módulo se desarrollan sobre esta base.
- **Ventas y caja.** La migración 007 incorpora cajas, sesiones, ventas inmutables, asignaciones de lotes, pagos, devoluciones, reintegros, movimientos y arqueos de caja. Las reglas de descuentos, aprobación, reintegro, reingreso, caja y comprobante interno están ratificadas. La API de [cajas](cajas.md) implementa cajas, sesiones, movimientos manuales, resumen, arqueos y cierre con contrato reutilizable para movimientos vinculados. La interfaz administrativa de cajas ya está integrada sobre estas tablas. La API de [ventas](ventas.md) implementa la consulta operativa de artículos y el cálculo previo valorizado sin escribir en estas tablas, y la confirmación transaccional con pagos y movimientos de caja vinculados más la consulta individual. Quedan pendientes los servicios y rutas de devoluciones y anulaciones, y las pantallas de ventas y comprobantes, incluida la impresión configurable de 58 u 80 mm y la validación física. Los adjuntos de pago se definirán con ese flujo según D-08.
- **Integración.** Consultas de auditoría, panel y reportes. Los índices o ajustes se justifican con pruebas reales.

La estrategia de migraciones requiere reconciliar el historial antes de ejecutar cambios. El alcance aprobado y las cuestiones todavía abiertas se registran en los acuerdos. [Migraciones](arquitectura.md#migraciones-y-transición) · [Acuerdos](../analisis/acuerdos_alcance.md#detalles-técnicos-pendientes).
