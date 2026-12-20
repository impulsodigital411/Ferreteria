# Modelo de datos conceptual

Diseño lógico del maestro 0.4. El esquema versionado cubre la base segura y el registro interno de productos e inventario. El diccionario distingue las tablas implementadas del diseño de los módulos posteriores. [Base de datos](base_datos.md).

Se usa InnoDB, IDs `BIGINT`, claves foráneas, fechas en UTC y bajas lógicas para los catálogos administrativos y de productos. Las cantidades, costos y precios unitarios usan `DECIMAL(18,4)` y los importes ARS usan `DECIMAL(18,2)`. Las unidades de conteo requieren cantidades base enteras. [Reglas ratificadas](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-productos-e-inventario).

## Entidades propuestas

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
| movimientos_stock | sede, variante, lote, tipo, cantidad con signo, origen, actor, motivo | referencia a operación. Índice sede/variante/fecha |
| precios, precios_sucursal | variante, precio vigente y margen objetivo en su ámbito | unicidad por variante y sede. Versión para confirmar edición |
| historial_precios | variante, ámbito, versión, precio y margen anterior/nuevo, actor, fecha | solo anexar. Una fila por versión, variante y ámbito |
| cajas, sesiones_caja | caja física/lógica por sede. Apertura, fondo, cierre y estado | código único por sede. Una apertura vigente por caja (bloqueo de fila) |
| ventas, detalle_venta | sede, caja si corresponde, vendedor, fecha, estado. Variante, cantidad, precio, descuento/recargo, total | índices sede/fecha y caja. Totales exactos |
| salida_lotes | detalle de venta, lote, cantidad, costo histórico unitario | suma cantidades = detalle. Impedir lote de otra sede/variante |
| pagos, movimientos_caja | venta, sesión caja, medio, importe, actor. Movimiento, origen y motivo | idempotencia. Conciliación por medio. Índice sesión/fecha |
| devoluciones, detalle_devolucion | venta original, tipo, motivo, solicitante, autorizador, ejecutor, fecha y estado. Renglón original, cantidad, importe | cantidades acumuladas <= venta. No duplicar reintegro |
| devolucion_lotes, reintegros | salida original, cantidad, destino/estado, costo. Pago/medio, importe, sesión caja | Preservar costo y límite por salida. Registrar devolución y caja de forma atómica según la política acordada. |
| adjuntos_compra | metadatos de imagen privada, compra, formato, tamaño, huella y actor | clave opaca única y límites de tamaño y formato |
| configuraciones | clave tipada, ámbito general o sede, valor, versión | una clave por ámbito. Validar y auditar cambio |
| eventos_auditoria | actor, sede, tipo, referencia, fecha, motivo, cambios permitidos | solo anexar. Índice sede/fecha y referencia. Sin secretos |
| solicitudes_idempotentes | operación, actor, clave, hash de petición, resultado | clave única por ámbito. Conflicto si cambia payload |

El comprobante interno pertenece al flujo de venta. Queda por definir si se deriva de los datos inmutables de la venta o necesita registro propio, y cómo se consulta o entrega.

## Relaciones propuestas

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
| sesiones caja | movimientos caja | registra (1 a 0..N) |
| ventas | detalle venta | contiene (1 a 1..N) |
| detalle venta | salida lotes | asigna (1 a 1..N) |
| lotes | salida lotes | consume (1 a 0..N) |
| ventas | pagos | cobra (1 a 1..N) |
| ventas | devoluciones | corrige (1 a 0..N) |
| devoluciones | detalle devolucion | contiene (1 a 1..N) |
| salida lotes | devolucion lotes | referencia (1 a 0..N) |
| devoluciones | reintegros | devuelve (1 a 0..N) |

## Integridad por operación

- **Entradas.** El servicio de inventario confirmará compra, detalle, lote, saldo, movimiento y auditoría en una transacción. Las restricciones SQL comprueban contexto de sede, conversión, costo, saldos y unicidad de la solicitud. El servicio conciliará la suma inicial de lotes con su detalle, el saldo agregado con los lotes y la procedencia de un recuento conciliado. [Contrato de integridad de inventario](base_datos.md#integridad-de-inventario).
- **Ventas.** Validar permiso, sede activa, caja cuando corresponde, cantidades, precio y medios de pago. Se propone bloquear los saldos y lotes en orden determinista y confirmar detalle, asignación de lotes, pagos, caja y auditoría juntos. Un fallo revierte la operación. Los reintentos conservan su clave de idempotencia y el histórico de importes originales.
- **Lotes.** El código estable permite etiquetar por contenedor o ubicación según la configuración. Si una mezcla impide identificar el lote, el ajuste queda pendiente de conciliación física. Las reposiciones mantienen los costos de cada detalle y el identificador del lote.
- **Devoluciones.** Validar el límite acumulado por renglón y salida, el importe original y el reintegro disponible. Conservar la venta y registrar devoluciones, reintegros, efectos sobre el saldo y auditoría juntos. Reingreso al lote original, cuarentena de dañados y caja de reintegro requieren política aprobada.
- **Caja.** Registrar apertura, cobros, movimientos y cierre con actor y sede. Se propone una apertura vigente por caja y control de concurrencia entre cierre y cobro. La conciliación se realiza por medio. Diferencias y reaperturas quedan en P-13.
- **Datos y acceso.** Validar ámbito de la sede en API y proteger vínculos mediante restricciones y transacciones. Los adjuntos son privados. Los permisos individuales pueden conceder o restringir acciones según la [precedencia aprobada](permisos.md#precedencia-aprobada). Las reglas de retención siguen abiertas.

## Evolución del esquema

- **Base segura.** Identidad, permisos, configuraciones, sedes, sesiones y eventos iniciales.
- **Catálogo e inventario.** La migración 006 incorpora variantes, códigos, proveedores, compras, conteos iniciales, lotes, saldos, movimientos, precios y metadatos de adjuntos. Las rutas y pantallas del módulo se desarrollan sobre esta base.
- **Ventas y caja.** Cajas y aperturas, ventas y asignaciones de lotes, pagos, devoluciones, reintegros y adjuntos de pago.
- **Integración.** Consultas de auditoría, panel y reportes. Los índices o ajustes se justifican con pruebas reales.

La estrategia de migraciones requiere reconciliar el historial antes de ejecutar cambios. El alcance aprobado y las cuestiones todavía abiertas se registran en los acuerdos. [Migraciones](arquitectura.md#migraciones-y-transición) · [Acuerdos](../analisis/acuerdos_alcance.md#detalles-técnicos-pendientes).
