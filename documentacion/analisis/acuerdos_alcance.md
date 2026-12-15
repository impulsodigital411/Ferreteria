# Alcance y acuerdos

Acuerdos D-01 a D-15 consolidados en el maestro revisión 0.4 y confirmados al cierre del análisis. El [relevamiento](relevamiento.md) describe el flujo funcional. La [matriz](requerimientos.md) conserva los IDs y criterios de aceptación.

## Acuerdos aprobados

| ID | Tema | Alcance aprobado |
|---|---|---|
| D-01 | MVP y comprobantes | MVP `0.0.1` con demostración prevista para el 02/01/2027. Incluye comprobantes internos de venta vinculados a la operación. El formato y el medio de entrega quedan por definir. |
| D-02 | Roles y permisos | Administrador con acceso completo y acciones reservadas. Vendedor, Encargado y Depósito son perfiles predeterminados configurables. Rige primero la regla individual, después la del perfil y, en su ausencia, la denegación. Las restricciones del Administrador de sistema tienen prioridad. Vendedor y Encargado pueden cobrar según la [matriz inicial aprobada](../sistema/permisos.md#matriz-inicial-aprobada). |
| D-03 | Sucursales | Sucursales administrables y ampliables. La sede activa es única y visible en cada sesión. El cambio se limita a sedes autorizadas y el administrador puede reasignar empleados. |
| D-04 | Consulta de stock | Stock independiente por sucursal. La consulta de otras sedes es configurable y está habilitada por defecto. El Vendedor recibe ese permiso inicial, sujeto a la configuración del negocio y a la asignación a la sucursal consultada. |
| D-05 | Precio por sucursal | Precio general vigente por producto, con excepciones configurables por sede y conservación del precio aplicado en venta. |
| D-06 | Gestión comercial | Costos, márgenes, sugerencias de precios y ajustes masivos con vista previa y registro. |
| D-07 | Auditoría | Incluida en el sistema base. Vista simple global y operativa. Vista avanzada de movimientos, responsables, históricos, detalles y comprobantes. |
| D-08 | Comprobantes adjuntos | Imágenes opcionales de compras y pagos, comprimidas y restringidas, consultables desde auditoría avanzada. La imagen por sí sola no acredita el pago. |
| D-09 | Lotes | Cada ingreso conserva proveedor, fecha, sede, cantidad y costo real. La venta registra lotes, cantidades y costos históricos y aplica el precio vigente. |
| D-10 | Proveedores | Información del proveedor, ingresos e historial por sucursal. |
| D-11 | Anulaciones y devoluciones | Anulaciones y devoluciones totales y parciales autorizadas. Se controla cantidad, estado y reingreso, se evita el doble reintegro y se preserva el histórico con reversiones atómicas entre ventas, caja e inventario. |
| D-12 | Continuidad | El MVP depende de electricidad y conectividad e incluye procedimiento manual de contingencia. El offline se evaluará si el cliente lo solicita. |
| D-13 | Configuraciones | Ámbito general y por sucursal para el administrador y los usuarios expresamente autorizados. |
| D-14 | Tecnologías | [Stack y monolito modular](../sistema/arquitectura.md), con versiones y compatibilidad pendientes de verificar. |
| D-15 | Carga inicial | Manual por lector y cantidad. Código interno único por variante y vínculo al código de fabricante disponible, con prevención de duplicados. |

Varias cajas independientes por sede, apertura y cierre manual con permiso y cobros en efectivo, transferencia, tarjeta y combinados. La consulta de precio conserva el carrito. Cada operación registra las referencias y responsables que le correspondan.

## Exclusiones del MVP

- Toda actividad de ARCA y facturación electrónica queda en una etapa independiente. Incluye preparación, integración, configuración, homologación, diseño, datos y pruebas. Los IDs previos permanecen solo en el [anexo de trazabilidad](requerimientos.md#trazabilidad-de-exclusiones).
- Promociones y combos, transferencias completas con remitos, cuentas corrientes de clientes, deuda y vencimientos de proveedores corresponden a evaluaciones posteriores. El historial de ingresos de proveedores está incluido.
- Modo offline solo a evaluación si lo solicita el cliente. Importación de planillas sujeta a disponibilidad y calidad de datos y aprobación del formato.
- Estadísticas comerciales avanzadas, catálogo público, tienda y otros módulos adicionales quedan fuera del alcance contratado.

## Detalles técnicos pendientes

| Referencia | Qué validar |
|---|---|
| D-01, P-15 y P-18 | Formato, leyenda, consulta y medio de entrega del comprobante interno. Dispositivo e impresión si corresponde. Criterios de aceptación de la demostración. |
| D-02, D-03 y D-13 | Reglas de delegación y protección del último Administrador en las operaciones de cuentas. |
| D-06 y P-08/P-11 | Costo de referencia para sugerencias, filtros y circuito de aprobación de ajustes. |
| D-08 | Formatos, compresión legible, tamaño, almacenamiento, acceso y retención de adjuntos. |
| D-09 y P-08 | Identificación física y selección de lote y valorización de devoluciones. El costo se conserva por lote. Quedan abiertos los mecanismos, sin imponer FIFO ni promedio. |
| D-11 y P-14 | Aprobación, exigencia de ticket físico, reingreso según estado, caja de reintegro y mecanismo para evitar duplicados. |
| D-12 | Procedimiento manual y conciliación al recuperar el servicio. |
| D-14 y P-23 | Versiones exactas, compatibilidad y transición. |
| D-15 y P-09/P-10 | Deduplicación, equivalencias caja/unidad, conversiones y redondeo. |
| P-12 y P-13 | Asignación y simultaneidad de cajas, cambios de sede, arqueo, diferencias y reaperturas. |

## Condiciones de salida

La demostración presenta el alcance acordado. Una eventual salida comercial requiere permisos efectivos, pruebas de concurrencia de stock y caja, respaldos restaurables, capacidad comprobada y validación comercial por separado.
