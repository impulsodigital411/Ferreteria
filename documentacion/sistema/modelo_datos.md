# Modelo de datos conceptual

Diseño lógico del maestro 0.4 para revisión técnica. El [esquema inicial y su diccionario](base_datos.md) cubren la base segura y se verificaron en una instancia aislada. La estructura y el registro de la base compartida se conservan hasta aprobar su transición. Ver [estado operativo](infraestructura.md#mariadb-y-acceso-de-desarrolladores).

Se propone InnoDB, IDs `BIGINT`, claves foráneas, fechas en UTC con presentación local y bajas lógicas para catálogos. Escalas propuestas de `DECIMAL(18,4)` para cantidades, costos y precios unitarios y `DECIMAL(18,2)` para importes ARS finales. Validar escalas, conversión y redondeo antes del SQL definitivo.

## Entidades propuestas

| Entidad | Datos y relaciones | Integridad |
| --- | --- | --- |
| sucursales | id, nombre, estado | código único. No borrar historial |
| usuarios, perfiles, permisos | Identidad, hash, estado, catálogo de acciones y un perfil obligatorio por usuario. | Usuario único y permiso por módulo y acción. Un perfil admite varios usuarios y se conserva mientras tenga usuarios asignados. |
| perfil_permisos, usuario_permisos | perfil/usuario + permiso, efecto | Par único. La regla individual prevalece sobre la del perfil dentro de los límites del Administrador de sistema. |
| usuario_sucursales, sesiones | usuario + sede autorizada. Sesión, sede activa, expiración, revocación | par único. Token hash único. Revocar al quitar acceso |
| categorias, marcas, unidades | nombre, unidad base, escala permitida | claves normalizadas. Conservar referencias |
| productos, variantes | producto base, variante vendible, código interno, unidad, estado | código interno único. No un producto por lote |
| codigos_producto, presentaciones | variante, código externo, proveedor si aplica, factor de conversión | código de escaneo no ambiguo. Factor > 0 |
| proveedores | datos y estado | identificadores comerciales según información disponible |
| compras, detalle_compra | sede, proveedor, actor, fecha, referencia. Variante, cantidad, costo | índice sede/fecha. Idempotencia de ingreso |
| lotes | detalle de ingreso, variante, sede, código de lote, cantidad inicial, saldo, costo | código lote único. Saldo >= 0. Índice sede/variante |
| existencias | variante, sede, saldo total, mínimo | UNIQUE(variante,sede). Saldo >= 0 |
| movimientos_stock | sede, variante, lote, tipo, cantidad con signo, origen, actor, motivo | referencia a operación. Índice sede/variante/fecha |
| precios, precios_sucursal | variante, precio base vigente. Excepción por sede | UNIQUE(variante,sede) en excepciones. Historia de cambios |
| historial_precios | variante, sede si aplica, anterior/nuevo, actor, fecha | solo anexar. Conservar precio efectivo en venta |
| cajas, sesiones_caja | caja física/lógica por sede. Apertura, fondo, cierre y estado | código único por sede. Una apertura vigente por caja (bloqueo de fila) |
| ventas, detalle_venta | sede, caja si corresponde, vendedor, fecha, estado. Variante, cantidad, precio, descuento/recargo, total | índices sede/fecha y caja. Totales exactos |
| salida_lotes | detalle de venta, lote, cantidad, costo histórico unitario | suma cantidades = detalle. Impedir lote de otra sede/variante |
| pagos, movimientos_caja | venta, sesión caja, medio, importe, actor. Movimiento, origen y motivo | idempotencia. Conciliación por medio. Índice sesión/fecha |
| devoluciones, detalle_devolucion | venta original, tipo, motivo, solicitante, autorizador, ejecutor, fecha y estado. Renglón original, cantidad, importe | cantidades acumuladas <= venta. No duplicar reintegro |
| devolucion_lotes, reintegros | salida original, cantidad, destino/estado, costo. Pago/medio, importe, sesión caja | Preservar costo y límite por salida. Registrar devolución y caja de forma atómica según la política acordada. |
| adjuntos | Compra o pago autorizado, tipo, tamaño, hash, ubicación privada y actor. | vínculo comprobable. Acceso restringido y límites |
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
| variantes | codigos producto | identifica (1 a 0..N) |
| variantes | existencias | saldo (1 a 0..N) |
| sucursales | existencias | almacena (1 a 0..N) |
| proveedores | compras | provee (1 a 0..N) |
| compras | detalle compra | contiene (1 a 1..N) |
| detalle compra | lotes | origina (1 a 1..N) |
| variantes | lotes | agrupa (1 a 0..N) |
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

- **Entradas.** Registrar compra, detalle, lote, saldo y movimiento en una transacción. La idempotencia evita duplicar ingresos. El saldo agregado debe conciliar con los lotes vendibles y los ajustes conservan actor, motivo y referencia.
- **Ventas.** Validar permiso, sede activa, caja cuando corresponde, cantidades, precio y medios de pago. Se propone bloquear los saldos y lotes en orden determinista y confirmar detalle, asignación de lotes, pagos, caja y auditoría juntos. Un fallo revierte la operación. Los reintentos conservan su clave de idempotencia y el histórico de importes originales.
- **Lotes.** El mecanismo físico sigue abierto. Etiqueta por contenedor o estante y selección verificada de lote son propuestas. Si una mezcla impide identificarlo, resolver la operación física antes de asignar un costo. La regla acordada prescinde de imponer FIFO o costo promedio.
- **Devoluciones.** Validar el límite acumulado por renglón y salida, el importe original y el reintegro disponible. Conservar la venta y registrar devoluciones, reintegros, efectos sobre el saldo y auditoría juntos. Reingreso al lote original, cuarentena de dañados y caja de reintegro requieren política aprobada.
- **Caja.** Registrar apertura, cobros, movimientos y cierre con actor y sede. Se propone una apertura vigente por caja y control de concurrencia entre cierre y cobro. La conciliación se realiza por medio. Diferencias y reaperturas quedan en P-13.
- **Datos y acceso.** Validar ámbito de la sede en API y proteger vínculos mediante restricciones y transacciones. Los adjuntos son privados. Los permisos individuales pueden conceder o restringir acciones según la [precedencia aprobada](permisos.md#precedencia-aprobada). Las reglas de retención siguen abiertas.

## Evolución del esquema

- **Base segura.** Identidad, permisos, configuraciones, sedes, sesiones y eventos iniciales.
- **Catálogo e inventario.** Variantes y códigos, proveedores, compras, lotes, saldos, movimientos, precios y adjuntos de compras.
- **Ventas y caja.** Cajas y aperturas, ventas y asignaciones de lotes, pagos, devoluciones, reintegros y adjuntos de pago.
- **Integración.** Consultas de auditoría, panel y reportes. Los índices o ajustes se justifican con pruebas reales.

La estrategia de [migraciones](arquitectura.md#migraciones-y-transición) requiere reconciliar el historial antes de ejecutar cambios. Las preguntas P-08 a P-15 y los detalles de D-08 están en la [matriz](../analisis/requerimientos.md#preguntas-técnicas-pendientes) y los [acuerdos](../analisis/acuerdos_alcance.md#detalles-técnicos-pendientes).
