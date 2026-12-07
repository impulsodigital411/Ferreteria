# Relevamiento funcional

Base: relevamiento del 25/11/2026, actualizado al 07/12/2026 para validación. Confirmado = acuerdo registrado; parcial/en revisión = falta definición. Las propuestas no sustituyen acuerdos sin aprobación. Ver [decisiones](alcance_preliminar.md).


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

**01.05 ¿Qué plazo se persigue?** — EN REVISIÓN.
Fecha original: antes de Año Nuevo. Propuesta posterior de Nahuel: presentar el MVP el 02/01/2027 sin emisión fiscal. Falta aprobar el alcance y la condición de salida comercial.



## 02. Productos, precios e inventario

**02.01 ¿Cómo se identificará cada producto?** — CONFIRMADO.
Un código interno único generado por el sistema por tipo/variante de producto, compartido por unidades idénticas. Asociar el código de barras del fabricante para reconocimiento directo mediante lector; código de proveedor opcional. Etiqueta propia cuando no exista código de barras.

**02.02 ¿Qué datos debe reunir la ficha del producto?** — CONFIRMADO.
Código, descripción/nombre, tipo o categoría, marca, unidad de medida, costo, precio de venta, existencias y stock mínimo, con filtros en la consulta.

**02.03 ¿Qué unidades de venta deben aceptarse?** — CONFIRMADO.
Unidades, cajas, peso y longitud, incluidas cantidades decimales y conversiones entre presentaciones cuando corresponda. Algunos artículos podrán manejarse como presentaciones independientes.

**02.04 ¿Cómo se consulta el inventario?** — CONFIRMADO.
El vendedor puede buscar un artículo por nombre, código o lector y ver rápidamente precio y disponibilidad en su sucursal y en las demás. El administrador puede ver depósitos por separado o el consolidado.
Propuesta de cambio pendiente: D-04.

**02.05 ¿Cómo se carga inicialmente el catálogo?** — CONFIRMADO.
La carga inicial será manual, registrando cada tipo de producto y su cantidad. Se captura el código de barras con lector y se vincula una sola vez; no se registra cada unidad idéntica. Según información recibida, la mercadería llega por caja y las unidades idénticas comparten código; confirmar equivalencias cuando caja y unidad tengan códigos distintos. El alcance futuro de Excel/CSV se revisará.

**02.06 ¿Cómo se reponen productos ya registrados?** — EN REVISIÓN.
Las reposiciones aumentan las existencias del producto existente, preservando el historial. La importación masiva de reposiciones se había previsto; su etapa y necesidad se deben confirmar tras decidir carga inicial manual.


**02.07 ¿Cómo se registran compras y entradas?** — CONFIRMADO.
Cada recepción de mercadería deberá asociarse a un proveedor, productos, cantidades, costos y comprobante de compra.
Propuesta de cambio pendiente: D-09.

**02.08 ¿Qué ocurre si el costo de una nueva compra es diferente?** — CONFIRMADO.
El sistema conservará los costos de cada compra y propondrá un nuevo precio de venta a partir del margen previamente configurado; el operador autorizado podrá aceptarlo o modificarlo.
Propuesta de cambio pendiente: D-09.

Nota: La fórmula de valorización de inventario y utilidad sigue pendiente.

**02.09 ¿Los precios cambian según la sucursal?** — CONFIRMADO.
El precio de venta normal será único para todas las sucursales.
Propuesta de cambio pendiente: D-05.

**02.10 ¿Cómo se actualizarán muchos precios a la vez?** — CONFIRMADO.
El responsable autorizado podrá aplicar variaciones porcentuales de forma masiva, sin modificar operaciones históricas. Se debe mostrar vista previa y registrar lo cambiado.
Propuesta de cambio pendiente: D-06.

Nota: Filtros y exclusiones específicas pendientes.

**02.11 ¿Cómo se informará el stock bajo?** — CONFIRMADO.
Se configurará un mínimo por artículo y sucursal para destacar productos con pocas existencias o agotados.

Nota: El aviso no resuelve por sí solo la sobreventa concurrente.


## 03. Ventas y atención en mostrador

**03.01 ¿A qué pantalla llega un vendedor al iniciar sesión?** — CONFIRMADO.
El vendedor ingresa a Ventas con búsqueda ágil y acceso a su caja. Una consulta rápida en modal usa el lector para mostrar precio y disponibilidad sin alterar la venta activa; al cerrar vuelve al modo venta.

**03.02 ¿Cómo se incorporan productos a una venta?** — CONFIRMADO.
Mediante lector USB de códigos de barras, búsqueda por código o nombre y, en dispositivos compatibles, cámara del celular.

**03.03 ¿Es obligatorio registrar a cada comprador?** — CONFIRMADO.
Se permitirán ventas a consumidor final sin ficha previa de cliente. Se solicitarán los datos exigidos por el tipo de comprobante fiscal cuando corresponda.

Nota: El alcance de datos fiscales se valida con el contador.

**03.04 ¿Qué medios de cobro deben admitirse?** — CONFIRMADO.
Efectivo, transferencia, tarjeta y combinaciones de medios en una misma venta, con registro exacto de importes y responsables.

**03.05 ¿Se permitirán cambios y devoluciones?** — CONFIRMADO.
Se desea gestionar anulaciones y devoluciones con autorización y referencia al código de la venta original. En el MVP se admitirán únicamente anulaciones completas; las parciales quedan para una etapa posterior.
Propuesta de cambio pendiente: D-11.

Nota: Nunca se borra el asiento histórico; se registran reversiones.

**03.06 ¿Cómo se controlará una anulación para evitar irregularidades?** — PARCIAL.
Se guardará la identidad de quien solicita y autoriza, el motivo y la operación original. Se propuso conservar el ticket físico para rendición al administrador.
Propuesta de cambio pendiente: D-11.

Nota: La obligación de ticket físico y el circuito de aprobación requieren confirmación.

**03.07 ¿Habrá promociones y descuentos?** — CONFIRMADO.
Se contemplan porcentajes, montos fijos, combos y vigencia con inicio y fin, sujetos a permisos. La implementación completa no forma parte del MVP acordado.


## 04. Cajas, cobros, finanzas y clientes

**04.01 ¿De quién es la caja de trabajo?** — CONFIRMADO.
Cada vendedor administra sus cobros desde su usuario; la caja no queda vinculada de manera rígida a una computadora. Puede operar desde cualquier equipo autorizado.

Nota: Modelo de caja por persona y sucursal necesita validación de simultaneidad.

**04.02 ¿Puede vender una persona y cobrar otra?** — CONFIRMADO.
Sí. Debe constar quién hizo la venta, quién recibió el dinero y quién emitió la factura; el cobro se atribuye a quien percibió los fondos.

**04.03 ¿Cómo se cierra caja?** — CONFIRMADO.
El usuario autorizado realiza un cierre manual al finalizar su jornada e informa el monto recibido. El dueño puede conceder o restringir esta operación mediante permisos.

Nota: Definir arqueo, diferencias, cierres repetidos y cambio de sucursal.

**04.04 ¿Qué datos muestra la caja?** — CONFIRMADO.
Cobros del día, medios de pago utilizados, movimientos de ingreso/egreso y acción de cierre manual.

**04.05 ¿Se necesita manejar clientes con deuda?** — CONFIRMADO.
La versión completa contemplará cuentas corrientes, saldo, pagos parciales y seguimiento de deuda; queda fuera de la primera entrega.

**04.06 ¿Se controlarán deudas a proveedores?** — CONFIRMADO.
Sí. Compras, montos entregados, saldos pendientes, pagos parciales y vencimientos; se determinará la etapa de incorporación.


## 05. Facturación electrónica y comprobantes

**05.01 ¿Cómo se realiza hoy la facturación?** — CONFIRMADO.
No existe un sistema fiscal propio: los recibos físicos se entregan al contador, quien emite las facturas.

**05.02 ¿Qué se espera del nuevo sistema?** — CONFIRMADO.
Integración directa con ARCA para emitir facturas electrónicas desde MyA, sin depender del procedimiento manual actual.
Propuesta de cambio pendiente: D-01.

**05.03 ¿Cuándo se solicita la factura?** — CONFIRMADO.
Primero se confirma y registra la venta. Luego el vendedor autorizado presiona «Emitir factura»; es una acción posterior y explícita.
Propuesta de cambio pendiente: D-01.

**05.04 ¿Qué comprobante recibe el comprador?** — CONFIRMADO.
Si ARCA responde correctamente, se entrega la factura fiscal autorizada. Si ARCA falla, puede imprimirse un comprobante interno claramente identificado como no fiscal y la emisión queda pendiente.

Nota: El uso de comprobante interno debe respetar las obligaciones fiscales; no sustituye la factura.

**05.05 ¿Quién puede emitir una factura?** — CONFIRMADO.
El vendedor que cuente con el permiso individual correspondiente.
Propuesta de cambio pendiente: D-02.

**05.06 ¿Cómo se controlarán facturas pendientes y errores?** — CONFIRMADO.
El sistema distinguirá pendientes, autorizadas y rechazadas, con búsqueda, impresión, reintentos seguros y prevención de duplicados.

**05.07 ¿Cómo se resuelven anulaciones ya facturadas?** — CONFIRMADO.
Se contemplarán notas de crédito cuando correspondan, vinculadas al comprobante original y con auditoría.

**05.08 ¿Qué impresoras utilizará el negocio?** — PARCIAL.
Se priorizan impresoras térmicas de 58 o 80 mm; el modelo exacto y la posibilidad de impresión directa deberán probarse.

Nota: El navegador puede requerir diálogo de impresión o componente local.

**05.09 ¿Cuál es la condición tributaria de MyA?** — PENDIENTE.
La condición fiscal, el punto de venta y los requisitos de integración todavía deben consultarse al contador.

Nota: Bloquea la homologación ARCA de producción.


## 06. Usuarios, permisos y auditoría

**06.01 ¿Qué perfiles generales habrá?** — CONFIRMADO.
Dos perfiles conceptuales: Administrador y Empleado. Las capacidades reales se asignarán mediante permisos individuales, no por cargos rígidos.
Propuesta de cambio pendiente: D-02.

**06.02 ¿Puede un empleado trabajar en otra sucursal?** — CONFIRMADO.
Sí. Usará su misma cuenta desde cualquier sucursal; cada operación quedará asociada a la sucursal donde se realizó.
Propuesta de cambio pendiente: D-03.

**06.03 ¿Puede iniciar varias sesiones?** — CONFIRMADO.
Sí. Un empleado podrá utilizar PC y celular en paralelo, con sesiones y actividad identificables.

**06.04 ¿Quién ve costos y ganancias?** — CONFIRMADO.
Solo el dueño y quienes reciban autorización expresa para consultar esa información.
Propuesta de cambio pendiente: D-02.

**06.05 ¿Qué actividad puede visualizar el dueño?** — CONFIRMADO.
Usuarios conectados, última actividad y trazabilidad de movimientos, ventas, cobros, anulaciones y cambios sensibles.
Propuesta de cambio pendiente: D-07.

**06.06 ¿Se calcularán comisiones a empleados?** — CONFIRMADO.
No es una necesidad identificada. Sí interesa conocer la actividad comercial por vendedor sin que eso implique una función de comisiones.


## 07. Transferencias y remitos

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

**08.01 ¿Dónde residirá inicialmente el sistema?** — PARCIAL.
Infraestructura existente: servidor Linux antiX de Nahuel; arranque automático documentado. Falta verificar capacidad y funcionamiento después de desplegar la base depurada.


**08.02 ¿Cómo accederán las sucursales sin abrir puertos?** — PARCIAL.
Publicación actual documentada mediante Cloudflare Tunnel temporal. Se conserva la propuesta de dominio y túnel permanente para una URL estable.


**08.03 ¿Qué ocurre con la conexión si se apaga el servidor?** — CONFIRMADO.
La web no estará disponible hasta recuperar equipo, electricidad y conexión. Se necesita un procedimiento de emergencia.

**08.04 ¿El MVP incluirá operaciones sin Internet?** — CONFIRMADO.
No. El modo offline con sincronización queda para una versión posterior. Mientras tanto se utilizará un procedimiento manual de contingencia.
Propuesta de cambio pendiente: D-12.

**08.05 ¿Qué se desea del futuro modo offline?** — CONFIRMADO.
Registrar ventas y cobros en computadoras y luego sincronizarlos sin duplicaciones. Habrá revisión de conflictos de stock y conciliación posterior de caja.

Nota: El algoritmo automático no puede garantizar ausencia de conflictos durante desconexión simultánea.

**08.06 ¿Qué cobros se registrarán durante el futuro modo offline?** — CONFIRMADO.
Efectivo, transferencias y tarjetas, diferenciando pagos pendientes de verificación cuando no exista acreditación comprobable.

**08.07 ¿Quién resolverá conflictos de sincronización?** — PARCIAL.
Se desea la mayor automatización posible; los casos ambiguos no pueden resolverse silenciosamente y requerirán criterio de revisión.

Nota: Definir identificadores, idempotencia, reservas y conciliación.


## 09. Infraestructura, copias y crecimiento

**09.01 ¿Cómo se respaldarán los datos?** — PARCIAL.
Se propuso guardar copias en un disco adicional o en otra computadora, incluso dentro del mismo equipo servidor.

Nota: Una segunda unidad en el mismo gabinete no protege ante pérdida del equipo; falta una copia externa.

**09.02 ¿Qué protección eléctrica se instalará?** — PENDIENTE.
La compra de una UPS permanece sin definir.

**09.03 ¿Quién mantendrá el servidor?** — PENDIENTE.
No se ha asignado responsable de actualizaciones, seguridad, restauración de datos y supervisión.

**09.04 ¿Qué dominio se usará?** — PENDIENTE.
Todavía no se eligió ni registró el dominio definitivo.

**09.05 ¿Cómo se permitirá crecer?** — CONFIRMADO.
La solución deberá ser portable para ampliar la computadora o migrar a otro servidor o VPS sin rehacer la aplicación.

**09.06 ¿Qué tecnologías están confirmadas?** — PARCIAL.
Se comunicó TypeScript y Node.js como tecnologías elegidas. MariaDB es el motor de la infraestructura existente. La documentación del ZIP anterior indicaba React, Vite, shadcn/ui y Tailwind como frontend objetivo, con PHP como backend anterior. Confirmar cuáles de estas herramientas permanecen en el acuerdo final y el framework backend.



## 10. Dashboard, reportes y dólar

**10.01 ¿Qué necesita ver el administrador al entrar?** — CONFIRMADO.
Resumen diario por sucursal: ventas, caja, stock bajo, últimas operaciones, facturas pendientes y empleados conectados o con actividad reciente.

**10.02 ¿Qué reportes están incluidos en la primera versión?** — CONFIRMADO.
Reportes operativos básicos para control de ventas, cobros, caja y existencias. Los gráficos, comparativas y analítica avanzada se reservan para otra versión.

**10.03 ¿Cómo se utilizará el dólar?** — CONFIRMADO.
Se mostrará la cotización vigente de referencia, identificando fecha, hora y fuente. No se confirmó uso automático de esa cotización para recalcular precios.

Nota: Tipo de cotización a mostrar sigue pendiente.


## 11. Entrega inicial y alcance posterior

**11.01 ¿Qué debe contener el MVP?** — EN REVISIÓN.
Alcance original: usuarios, permisos, catálogo, búsqueda, códigos de barras, stock separado, entradas, ajustes, ventas, pagos, caja, cierre y comprobantes. Carga inicial manual confirmada; importaciones y demás cambios de etapa requieren nueva validación del MVP.

**11.02 ¿Se utilizará con ventas reales antes de Año Nuevo?** — EN REVISIÓN.
El relevamiento original exigía facturación fiscal y pruebas antes de ventas reales. Nahuel propuso presentar el MVP el 02/01/2027 sin emisión fiscal. Confirmar si será presentación, piloto o uso comercial con procedimiento fiscal válido. No confundir presentación con autorización de salida comercial.


**11.03 ¿Qué queda fuera del MVP?** — CONFIRMADO.
Cuentas corrientes de clientes, transferencias completas con remitos, modo offline, devoluciones parciales y módulo avanzado de estadísticas. Promociones completas y deuda de proveedores requieren fase explícita.
