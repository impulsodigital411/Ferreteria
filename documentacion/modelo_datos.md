# Modelo de datos — conceptual

Propuesta, no SQL de producción. `database/schema.sql` sigue siendo el esquema técnico existente; no aplicar migraciones hasta aprobar este diseño. MariaDB actual, tipos/índices finales a definir.

| Entidad | Relación y datos esenciales |
|---|---|
| sucursales | Una sede tiene existencias, usuarios autorizados, compras, ventas y cajas. Estado activo/inactivo; conservar historial. |
| usuarios / roles | Identidad individual y autorización; modelo por persona/rol pendiente D-02; alcance por sede pendiente D-03. |
| productos / codigos_producto | Una variante tiene código interno único y cero o más códigos externos; código de proveedor contextualizado por proveedor; unidad y presentación. |
| existencias | Una fila por producto/sucursal; saldo, mínimo, unicidad compuesta. |
| proveedores / compras / detalle_compra | Proveedor, sede, fecha, referencia; líneas con cantidad y costo histórico. |
| movimientos_stock | Producto, sede, cantidad, tipo, referencia y actor; ajustes y reversiones trazables. |
| ventas / detalle_venta | Sucursal, vendedor, estado, fecha; cantidad, precio y descuento históricos, costo según método aprobado. |
| cobros / cajas / movimientos_caja | Venta, medio, importe, cobrador; caja por operador/sucursal según regla aprobada; apertura, cierre y diferencias. |
| eventos_auditoria | Actor, sede, operación y referencia, fecha; acceso restringido. |
| comprobantes_fiscales | Relación venta, estado, referencia de autorización, reintentos; solo en etapa fiscal autorizada. |

Relaciones clave: productos 1:N códigos; productos N:M sucursales mediante existencias; compra/venta 1:N detalles; venta 1:N cobros; caja 1:N movimientos; cada movimiento referencia operación origen. Usar claves foráneas y restricciones únicas; no guardar solo el total sin detalle.

**Decisiones que alteran el esquema:** lotes y asignación real vs. FIFO contable (D-09), precios por sede (D-05), roles (D-02), cajas (P-12), conversión de presentaciones (P-10), adjuntos (D-08). Si se aprueban lotes, modelar lote por entrada y asignación de salidas, no crear un producto por lote. Si se aprueban precios por sede, definir precio base y excepciones con históricos. No definir SQL definitivo sin resolverlos.

**Pruebas de integridad:** última unidad concurrente, duplicado de código, reintento de venta, reingreso autorizado, históricos inmutables, ámbito de sucursal y restauración.
