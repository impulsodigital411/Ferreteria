# Relevamiento funcional

Relevamiento del 25/11/2026, consolidado el 09/12/2026. Los IDs de decisión, las exclusiones y los detalles pendientes se registran en [alcance y acuerdos](alcance_preliminar.md).


## 01. Contexto del negocio y alcance

**01.01 ¿Cómo se administra actualmente la operación de MyA?** — CONFIRMADO.
La ferretería trabaja principalmente con cuadernos, carpetas y comprobantes físicos. La facturación se realiza mediante el contador a partir de los recibos que recibe.

**01.02 ¿Qué objetivo tiene el nuevo sistema?** — CONFIRMADO.
Centralizar digitalmente ventas, cobros, productos, inventario y finanzas, con trazabilidad por persona y sucursal y consulta desde la web.

**01.03 ¿Cuántas sucursales y productos debe contemplar?** — CONFIRMADO.
Se comienza con dos sucursales, cada una con su propio depósito y existencias. La estructura deberá permitir agregar más sucursales y gestionar un catálogo superior a 20.000 artículos.

**01.04 ¿Qué simultaneidad se espera?** — PARCIAL.
Se estima un máximo de 12 a 14 usuarios conectados al mismo tiempo. La cifra deberá verificarse con escenarios de uso reales.

Nota: Carga estimada, no medición.

**01.05 ¿Qué entrega está prevista?** — CONFIRMADO.
La presentación del MVP `0.0.1`, sin integración ARCA, está prevista para el 02/01/2027. La habilitación fiscal y las condiciones de uso comercial requieren validación por separado.



## 02. Productos, precios e inventario

**02.01 ¿Cómo se identificará cada producto?** — CONFIRMADO.
El sistema genera un código interno único por variante, compartido por las unidades idénticas. Se vinculan los códigos de fabricante disponibles para su lectura directa, con código de proveedor opcional. Si el producto carece de código de barras, se usa una etiqueta propia. Las asociaciones deben prevenir duplicados y vinculaciones ambiguas.

**02.02 ¿Qué datos debe reunir la ficha del producto?** — CONFIRMADO.
Código, nombre o descripción, tipo o categoría, marca y unidad de medida. La consulta muestra el precio vigente, las existencias y el stock mínimo por sucursal, con filtros. Los costos se conservan por ingreso y se consultan con permiso.

**02.03 ¿Qué unidades de venta deben aceptarse?** — PARCIAL.
Se contemplan unidades, cajas, peso y longitud, con cantidades decimales cuando corresponda. Queda pendiente definir la equivalencia entre caja y unidad, el redondeo y cuándo se requiere una presentación independiente.

**02.04 ¿Cómo se consulta el inventario?** — CONFIRMADO.
El stock es independiente por sucursal. La búsqueda por nombre, código o lector muestra el precio y la disponibilidad de la sucursal activa. La consulta de existencias de otras sucursales es configurable y está habilitada por defecto. El administrador puede consultar depósitos por separado o en forma consolidada.

**02.05 ¿Cómo se carga inicialmente el catálogo?** — CONFIRMADO.
La carga inicial es manual mediante lector. Se escanea un ejemplar y se informa la cantidad. Si el código ya está asociado a una variante, se reutiliza su registro. La importación futura de Excel se evaluará según la disponibilidad y la calidad de los datos de proveedores.

**02.06 ¿Cómo se reponen productos ya registrados?** — CONFIRMADO.
Una reposición ingresa como lote de la variante existente en la sucursal correspondiente y conserva los ingresos anteriores.


**02.07 ¿Cómo se registran compras y entradas?** — CONFIRMADO.
El inventario se separa por lotes. Cada ingreso conserva proveedor, fecha, sucursal, cantidad y costo real de adquisición. Se registra la información del proveedor y se consultan sus ingresos y su historial por sucursal. Los comprobantes se gestionan según el punto 05.10.

**02.08 ¿Qué ocurre si el costo de una nueva compra es diferente?** — CONFIRMADO.
La gestión comercial del MVP incluye costos, márgenes y sugerencias de precio con el margen configurado. El operador autorizado puede aceptar o modificar la sugerencia. Se conserva el costo de cada lote. El criterio para tomar un costo de referencia en la sugerencia queda pendiente.

**02.09 ¿Los precios cambian según la sucursal?** — CONFIRMADO.
Cada producto tiene un precio general vigente. Se puede configurar una excepción por sucursal. La venta aplica el precio vigente de la sucursal y guarda el precio aplicado en cada renglón.

**02.10 ¿Cómo se actualizarán muchos precios a la vez?** — CONFIRMADO.
El responsable autorizado podrá aplicar variaciones porcentuales de forma masiva, con vista previa y registro de los cambios. Los precios históricos de venta se conservan. Quedan por definir los filtros, exclusiones y aprobaciones del ajuste.

**02.11 ¿Cómo se informará el stock bajo?** — CONFIRMADO.
Se configurará un mínimo por artículo y sucursal para destacar productos con pocas existencias o agotados.

Nota: El aviso no resuelve por sí solo la sobreventa concurrente.


## 03. Ventas y atención en mostrador

**03.01 ¿A qué pantalla llega un vendedor al iniciar sesión?** — CONFIRMADO.
El vendedor ingresa a Ventas con búsqueda ágil y acceso a las cajas para las que tenga permiso. Una consulta de precio y disponibilidad en un modal admite el lector y funciona de forma independiente del carrito. Al cerrar el modal, se retoma la venta con los mismos artículos, cantidades y total.

**03.02 ¿Cómo se incorporan productos a una venta?** — CONFIRMADO.
Mediante lector USB de códigos de barras o búsqueda por código o nombre. La etapa y compatibilidad del escaneo con cámara de celular quedan por validar.

**03.03 ¿Es obligatorio registrar a cada comprador?** — CONFIRMADO.
Se permitirán ventas a consumidor final sin ficha previa de cliente. Los datos para comprobantes fiscales se definirán con el contador en la etapa fiscal.

**03.04 ¿Qué medios de cobro deben admitirse?** — CONFIRMADO.
Efectivo, transferencia, tarjeta y pagos combinados. Se registra el importe de cada medio y se identifica la caja, la sucursal y la persona responsable del cobro.

**03.05 ¿Se permitirán cambios y devoluciones?** — CONFIRMADO.
El MVP incluye anulaciones y devoluciones totales y parciales con permiso y referencia a la venta original. Se conserva el historial y se registran las reversiones correspondientes.

**03.06 ¿Cómo se controlarán las anulaciones y devoluciones?** — CONFIRMADO.
Se registra quién solicita y quién autoriza, el motivo y la operación original. Se controlan las cantidades ya devueltas, los reintegros duplicados y el estado de la mercadería antes de reingresar stock. Al confirmar la operación, caja, inventario y ventas se actualizan de forma atómica, íntegra y trazable. El circuito de aprobación y la exigencia de ticket físico quedan por definir.

**03.07 ¿Cuándo se incorporarán las promociones?** — FUERA DEL MVP.
Se evaluarán después del MVP. Quedan por definir sus tipos, vigencias y reglas de aplicación.

**03.08 ¿Qué registra la venta sobre los lotes?** — CONFIRMADO.
Cada venta registra los lotes afectados, las cantidades por lote, sus costos históricos y los precios aplicados. Se vende al precio vigente con independencia del costo del lote. El modelo de datos deberá resolver la identificación física y la selección de lotes sin imponer FIFO ni costo promedio.


## 04. Cajas, cobros, finanzas y clientes

**04.01 ¿Cómo se organizan las cajas?** — CONFIRMADO.
Cada sucursal admite varias cajas independientes. Los operadores autorizados pueden usarlas desde un equipo habilitado. Toda operación de caja identifica la caja, la sucursal y la persona responsable.

**04.02 ¿Puede vender una persona y cobrar otra?** — CONFIRMADO.
Sí. Cada acción se atribuye a quien la realizó, aunque vendedor y cobrador sean personas distintas. Un vendedor puede cobrar cuando tiene el permiso correspondiente.

**04.03 ¿Cómo se abre y se cierra caja?** — CONFIRMADO.
La apertura y el cierre son manuales y se controlan por permisos. El cierre registra el monto declarado y su responsable. Queda por definir el arqueo, el tratamiento de diferencias y reaperturas y cómo se opera si se cambia de sucursal con la caja abierta.

**04.04 ¿Qué datos muestra la caja?** — CONFIRMADO.
Cobros del día, medios de pago utilizados, movimientos de ingreso/egreso y acción de cierre manual.

**04.05 ¿Se necesita manejar clientes con deuda?** — CONFIRMADO.
La versión completa contemplará cuentas corrientes, saldo, pagos parciales y seguimiento de deuda; queda fuera de la primera entrega.

**04.06 ¿Se controlarán deudas a proveedores?** — FUERA DEL MVP.
La gestión de saldos, pagos parciales y vencimientos requiere un acuerdo de alcance posterior. El MVP cubre la información e historial de ingresos por proveedor y sucursal.


## 05. Facturación electrónica y comprobantes

**05.01 ¿Cómo se realiza hoy la facturación?** — CONFIRMADO.
No existe un sistema fiscal propio: los recibos físicos se entregan al contador, quien emite las facturas.

**05.02 ¿Qué integración fiscal cubre el MVP?** — CONFIRMADO.
El MVP se entrega sin integración ARCA. La integración y emisión fiscal podrán evaluarse por separado.

**05.03 ¿Cuándo se solicitaría la factura en la etapa fiscal?** — POSTERIOR AL MVP.
Se prevé una acción explícita de emisión por parte de un usuario autorizado después de registrar la venta.

**05.04 ¿Qué comprobante correspondería al comprador?** — PARCIAL.
La factura fiscal autorizada corresponde a una etapa posterior. Quedan por definir el formato y el uso de los comprobantes internos identificados como no fiscales con el contador.

**05.05 ¿Quién podría emitir una factura?** — POSTERIOR AL MVP.
La emisión queda reservada a usuarios con el permiso correspondiente cuando se habilite el flujo fiscal.

**05.06 ¿Cómo se controlarían facturas pendientes y errores?** — POSTERIOR AL MVP.
Para la etapa fiscal se prevén estados pendiente, autorizada y rechazada, con búsqueda, impresión, reintentos seguros y prevención de duplicados.

**05.07 ¿Cómo se resolverían anulaciones ya facturadas?** — POSTERIOR AL MVP.
En el circuito fiscal se contemplan notas de crédito cuando correspondan, vinculadas al comprobante original y con auditoría.

**05.08 ¿Qué impresoras utilizará el negocio?** — PARCIAL.
Se priorizan impresoras térmicas de 58 o 80 mm; el modelo exacto y la posibilidad de impresión directa deberán probarse.

Nota: El navegador puede requerir diálogo de impresión o componente local.

**05.09 ¿Cuál es la condición tributaria de MyA?** — PENDIENTE.
La condición fiscal, el punto de venta y los requisitos de integración todavía deben consultarse al contador.

La validación pendiente corresponde a la habilitación fiscal posterior.

**05.10 ¿Cómo se adjuntan comprobantes de compras y pagos?** — CONFIRMADO.
Se admiten imágenes opcionales comprimidas, vinculadas a la compra o al pago y con acceso restringido. Se consultan desde la auditoría avanzada. Adjuntar una imagen por sí solo no confirma la acreditación de un pago.


## 06. Usuarios, permisos y auditoría

**06.01 ¿Qué perfiles generales habrá?** — CONFIRMADO.
El Administrador tiene acceso completo. Vendedor, Encargado y Depósito son perfiles predeterminados configurables. Se admiten perfiles personalizados y permisos individuales por módulo y acción, aplicados del lado servidor.

**06.02 ¿Puede un empleado trabajar en otra sucursal?** — CONFIRMADO.
Cada empleado puede tener una o varias sucursales autorizadas. La sesión tiene una sola sucursal activa, visible permanentemente. Se puede cambiar únicamente entre las sedes autorizadas y cada operación registra la sede correspondiente. El administrador puede administrar sucursales, incorporar nuevas y reasignar empleados.

**06.03 ¿Puede iniciar varias sesiones?** — CONFIRMADO.
Sí. Un empleado podrá utilizar PC y celular en paralelo, con sesiones y actividad identificables.

**06.04 ¿Quién ve costos y ganancias?** — CONFIRMADO.
El administrador y quienes tengan permiso expreso de consulta.

**06.05 ¿Qué alcance tiene la auditoría?** — CONFIRMADO.
Está incluida en el sistema base. La interfaz simple presenta información global y operativa. La avanzada permite consultar movimientos, responsables, históricos, detalles y comprobantes según permisos. La trazabilidad abarca las operaciones relevantes, incluidas ventas, cobros, devoluciones, compras y cambios de stock, caja, precios y permisos.

**06.06 ¿Se calcularán comisiones a empleados?** — CONFIRMADO.
No es una necesidad identificada. Sí interesa conocer la actividad comercial por vendedor sin que eso implique una función de comisiones.

**06.07 ¿Quién accede a Configuraciones?** — CONFIRMADO.
Hay configuraciones generales y por sucursal, accesibles al administrador y a usuarios expresamente autorizados.


## 07. Transferencias y remitos

Las transferencias completas y los remitos corresponden a una etapa posterior al MVP.

**07.01 ¿Quién puede despachar mercadería entre sucursales?** — CONFIRMADO.
Cualquier empleado al que el administrador haya concedido el permiso correspondiente.

**07.02 ¿Qué estados debe tener una transferencia?** — CONFIRMADO.
Se plantean Pendiente, En tránsito y Confirmada. La sucursal receptora debe registrar la cantidad realmente recibida.

Nota: La confirmación de recepción con diferencias necesita reglas adicionales.

**07.03 ¿Cómo se documentan envío y recepción?** — CONFIRMADO.
Se emitirá un remito imprimible y se registrará quién entrega y quién recibe, junto con sus firmas.

Nota: Definir firmas físicas/digitales y numeración del remito.

**07.04 ¿Qué hacer ante faltantes o sobrantes?** — CONFIRMADO.
Se dejarán identificados como diferencias pendientes, con revisión del administrador; no se los convertirá automáticamente en pérdidas.

**07.05 ¿Cuándo entrarán las transferencias completas?** — CONFIRMADO.
Después del MVP. Hasta entonces se deberá definir un procedimiento manual de control de traslados para no perder el inventario real.


## 08. Conectividad, disponibilidad y continuidad

**08.01 ¿Dónde residirá inicialmente el sistema?** — CONFIRMADO.
Se conservan el servidor Linux antiX, la infraestructura y las conexiones actuales. La aplicación usa su conexión habitual. El acceso mediante `sudo` queda reservado para operaciones administrativas autorizadas. El estado operativo y las mediciones de capacidad se registran en [infraestructura](infraestructura.md).

**08.02 ¿Cómo accederán las sucursales sin abrir puertos?** — PARCIAL.
Publicación actual documentada mediante Cloudflare Tunnel temporal. Se conserva la propuesta de dominio y túnel permanente para una URL estable.


**08.03 ¿De qué depende la disponibilidad?** — CONFIRMADO.
La operación depende del servidor, la electricidad y la conectividad. Queda por definir el procedimiento manual de contingencia y de registro al recuperar el servicio.

**08.04 ¿El MVP incluirá operaciones sin Internet?** — FUERA DEL MVP.
El modo offline se evaluará después del MVP si el cliente lo solicita.

**08.05 ¿Qué se evaluaría si se solicita el modo offline?** — CONDICIONAL.
Registro local de ventas y cobros, sincronización sin duplicaciones, revisión de conflictos de stock y conciliación posterior de caja.

**08.06 ¿Qué cobros se considerarían en esa evaluación?** — CONDICIONAL.
Efectivo, transferencias y tarjetas, con verificación posterior de los pagos cuya acreditación no pueda comprobarse durante la desconexión.

**08.07 ¿Qué quedaría por definir para la sincronización?** — CONDICIONAL.
Identificadores, idempotencia, reservas, conciliación y responsables de revisar conflictos ambiguos.


## 09. Infraestructura, copias y crecimiento

**09.01 ¿Cómo se respaldarán los datos?** — PARCIAL.
El respaldo manual validado se registra en [infraestructura](infraestructura.md#respaldos-y-recuperación). Quedan por definir la cobertura automática, la copia externa y el ensayo de restauración.

**09.02 ¿Qué protección eléctrica se instalará?** — PENDIENTE.
La compra de una UPS permanece sin definir.

**09.03 ¿Quién mantendrá el servidor?** — PENDIENTE.
No se ha asignado responsable de actualizaciones, seguridad, restauración de datos y supervisión.

**09.04 ¿Qué dominio se usará?** — PENDIENTE.
Todavía no se eligió ni registró el dominio definitivo.

**09.05 ¿Cómo se permitirá crecer?** — CONFIRMADO.
La solución deberá ser portable para ampliar la computadora o migrar a otro servidor o VPS sin rehacer la aplicación.

**09.06 ¿Qué tecnologías están confirmadas?** — CONFIRMADO.
TypeScript en toda la aplicación. Frontend con React, Vite, Tailwind CSS y shadcn/ui. Backend con Node.js LTS y Fastify, con MariaDB como base de datos. Vitest y Playwright para pruebas. La arquitectura será modular, sin imponer MVC ni microservicios. Las versiones exactas y la compatibilidad se validarán en arquitectura técnica.



## 10. Dashboard, reportes y dólar

**10.01 ¿Qué necesita ver el administrador al entrar?** — CONFIRMADO.
Resumen diario por sucursal con ventas, caja, stock bajo, últimas operaciones y actividad de empleados. El seguimiento de facturas corresponde a la etapa fiscal posterior.

**10.02 ¿Qué reportes están incluidos en la primera versión?** — CONFIRMADO.
Reportes operativos básicos de ventas, cobros, caja y existencias. Las estadísticas comerciales avanzadas quedan fuera del alcance contratado.

**10.03 ¿Cómo se utilizaría el dólar?** — PENDIENTE DE ALCANCE.
Se relevó una cotización informativa con fecha, hora y fuente. Queda por definir el tipo de referencia y su eventual etapa. El precio vigente se rige por el acuerdo del punto 02.09.


## 11. Entrega inicial y alcance posterior

**11.01 ¿Qué contiene el MVP?** — CONFIRMADO.
El MVP `0.0.1` comprende la operación de mostrador, la gestión de sucursales, perfiles y productos, el inventario por lotes con entradas y ajustes, y la gestión de proveedores, ventas, cobros y cajas. Incluye gestión comercial, auditoría y configuraciones. El detalle de los acuerdos conserva sus [IDs de decisión](alcance_preliminar.md#acuerdos-aprobados).

**11.02 ¿Qué habilita la presentación?** — CONFIRMADO.
La presentación prevista en 01.05 es una demostración del alcance acordado. El uso comercial requiere cumplir las [condiciones de salida](alcance_preliminar.md#condiciones-de-salida), incluida la validación fiscal por separado.


**11.03 ¿Qué queda fuera del MVP?** — CONFIRMADO.
Las [exclusiones y evaluaciones posteriores](alcance_preliminar.md#exclusiones-del-mvp) definen el límite de la primera entrega. Las devoluciones totales y parciales están incluidas según el punto 03.05.
