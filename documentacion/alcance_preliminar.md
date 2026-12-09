# Alcance y acuerdos

Acuerdos consolidados al 09/12/2026. Se conservan los IDs D-01 a D-15 para su trazabilidad con el [relevamiento funcional](relevamiento.md) y la [matriz de requerimientos](requerimientos.md).

## Acuerdos aprobados

| ID | Tema | Alcance aprobado |
|---|---|---|
| D-01 | MVP y ARCA | MVP `0.0.1` sin integración ARCA. Presentación prevista para el 02/01/2027. La habilitación fiscal se valida por separado. |
| D-02 | Roles y permisos | Administrador con acceso completo. Vendedor, Encargado y Depósito son perfiles predeterminados configurables. Se admiten perfiles personalizados y permisos individuales por módulo y acción, incluido el cobro por vendedores autorizados. |
| D-03 | Sucursales | Sucursales administrables y ampliables. Cada sesión muestra permanentemente una sucursal activa y solo permite cambiar a una sede autorizada. El administrador puede reasignar empleados. |
| D-04 | Consulta de stock | Stock independiente por sucursal. La consulta de otras sucursales es configurable y está habilitada por defecto. |
| D-05 | Precio por sucursal | Precio general vigente por producto, con excepciones configurables por sucursal y conservación del precio histórico de venta. |
| D-06 | Gestión comercial | Costos, márgenes, sugerencias de precios y ajustes masivos con vista previa y registro. |
| D-07 | Auditoría | Incluida en el sistema base. Interfaz simple con información global y operativa. Interfaz avanzada con movimientos, responsables, históricos, detalles y comprobantes. |
| D-08 | Comprobantes | Imágenes opcionales y comprimidas de compras y pagos, con acceso restringido desde auditoría avanzada. |
| D-09 | Lotes | Cada ingreso por lote conserva proveedor, fecha, sucursal, cantidad y costo real de adquisición. La venta registra lotes, cantidades, costos históricos y precios aplicados, según el precio vigente. |
| D-10 | Proveedores | Información del proveedor, ingresos e historial por sucursal. |
| D-11 | Anulaciones y devoluciones | Anulaciones y devoluciones totales y parciales desde el MVP. Históricos preservados y reversiones atómicas y trazables entre ventas, caja e inventario. |
| D-12 | Continuidad | La operación del MVP depende de la electricidad y la conectividad. El modo offline se evaluará posteriormente si lo solicita el cliente. |
| D-13 | Configuraciones | Configuraciones generales y por sucursal para el administrador y usuarios expresamente autorizados. |
| D-14 | Tecnologías | [Stack de aplicación y pruebas seleccionado](relevamiento.md#09-infraestructura-copias-y-crecimiento). Arquitectura modular, sin imponer MVC ni microservicios. |
| D-15 | Carga inicial | Carga manual con lector y cantidades. Código interno único por variante, vinculado a los códigos de fabricante disponibles, con prevención de duplicados. |

El MVP incluye varias cajas independientes por sucursal, apertura y cierre manual con permisos y pagos en efectivo, transferencia, tarjeta y combinados. La consulta de precios es independiente del carrito. Se identifican caja, sucursal y responsable según la operación y se mantiene la trazabilidad transversal. Se conservan las conexiones y la infraestructura actuales. `sudo` queda reservado a operaciones administrativas autorizadas.

## Exclusiones del MVP

- La integración y la emisión fiscal con ARCA quedan para una etapa separada. Las promociones quedan para después del MVP.
- Estadísticas comerciales avanzadas y módulos adicionales quedan fuera del alcance contratado.
- Transferencias completas con remitos, cuentas corrientes de clientes y gestión de deudas y vencimientos de proveedores. El historial de ingresos por proveedor y sucursal está incluido.
- Modo offline e importación de Excel. La evaluación offline depende de un pedido del cliente. La evaluación de Excel depende de la disponibilidad y la calidad de los datos de proveedores.

## Detalles técnicos pendientes

| Referencia | Detalle por resolver |
|---|---|
| D-01 | Procedimiento fiscal para la salida comercial y requisitos de una eventual integración. |
| D-02, D-03, D-04 y D-13 | Permisos iniciales de los perfiles, combinación con permisos individuales y alcance de las consultas entre sucursales. |
| D-06 | Costo de referencia de las sugerencias, filtros de los ajustes masivos y circuito de aprobación. |
| D-08 | Formatos, compresión legible, almacenamiento y retención de las imágenes. |
| D-09 | Identificación física y selección de lotes en el modelo de datos, sin imponer FIFO ni costo promedio. |
| D-11 | Circuito de aprobación, exigencia de ticket físico, reglas de reingreso según el estado de la mercadería y mecanismo de prevención de reintegros duplicados. |
| D-12 | Procedimiento manual ante caída y conciliación al recuperar el servicio. |
| D-14 | Versiones exactas y compatibilidad con la infraestructura existente, a validar en arquitectura técnica. |
| D-15 | Conversión entre cajas y unidades, códigos por presentación y controles de carga física. |
| Caja (P-12 y P-13) | Asignación de cajas, uso simultáneo, cambio de sucursal con una caja abierta, arqueo, diferencias y reaperturas. |

## Matriz pendiente de alineación

La [matriz de requerimientos](requerimientos.md) conserva la revisión anterior. Debe ajustar las referencias fiscales del MVP, los permisos y el ámbito de sucursal, el precio general con excepciones y la gestión comercial. También debe reflejar lotes, auditoría y adjuntos, separar el historial de proveedores de la deuda, incorporar las devoluciones parciales y la apertura de caja al MVP, y condicionar la evaluación offline a un pedido del cliente. P-08 y P-23 deben limitarse a los detalles aún abiertos de lotes y arquitectura.

## Condiciones de salida

La salida comercial requiere un procedimiento fiscal validado, permisos efectivos, pruebas de concurrencia de stock y caja, respaldos restaurables y capacidad de servidor comprobada. Estas condiciones se evalúan por separado de la presentación.
