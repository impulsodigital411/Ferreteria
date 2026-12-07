# Matriz de requerimientos

Base: matriz del 25/11/2026, revisión 07/12/2026. 63 RF originales y 13 RNF; se añade RF-PRO-06 para la carga manual confirmada. Las etapas son propuestas de planificación, no compromiso final. MVP = conjunto de incrementos descritos en [roadmap](roadmap.md); «Posterior al MVP» no significa fase 2 del nuevo roadmap. Las propuestas D-XX están en [decisiones](alcance_preliminar.md); las preguntas P-XX al final. Ninguna propuesta pendiente autoriza desarrollo.

## Requerimientos funcionales


### Productos

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-PRO-01 | Alta, consulta, edición y baja lógica; código interno único por variante | MVP / Alta | Un producto con varias unidades idénticas mantiene un único identificador e historial. |
| RF-PRO-02 | Campos: código, nombre, marca, categoría/tipo, unidad, costo, precio y mínimo | MVP / Alta | Campos obligatorios validados; costos visibles solo con permiso; revisar D-02. |
| RF-PRO-03 | Asociar código de barras del fabricante al código interno; etiqueta propia cuando falte | MVP / Alta | El lector reconoce ambos códigos sin crear otro artículo; se rechaza la asociación ambigua. |
| RF-PRO-04 | Búsqueda rápida por nombre y código, aun sin abrir venta | MVP / Alta | Devuelve precio y stock de sucursal seleccionada y otras según permiso; revisar D-04. |
| RF-PRO-05 | Unidades decimales y conversiones o presentaciones según producto | MVP / Alta | Cantidad y saldo mantienen precisión y conversiones aprobadas  [Validar P-10] |
| RF-PRO-06 | Carga inicial manual por producto y cantidad, con captura por lector | MVP / Alta | Escanear un ejemplar y registrar la cantidad; si existe código, reutilizar producto. [P-09, P-10] |

### Inventario

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-INV-01 | Existencias separadas por sucursal y vista consolidada | MVP / Crítica | El total global equivale a la suma de las sedes autorizadas |
| RF-INV-02 | Registrar entradas de mercadería y costos históricos | MVP / Alta | Ingreso aumenta existencia y conserva su costo, fecha y responsable; revisar D-09. |
| RF-INV-03 | Ajustes autorizados con motivo y auditoría | MVP / Alta | Cada ajuste guarda actor, antes/después, razón y sucursal |
| RF-INV-04 | Mínimos y alerta de producto agotado o bajo stock | MVP / Alta | Lista de alertas calculada por producto y sucursal |
| RF-INV-05 | Importación Excel/CSV con validación y vista previa | Etapa a validar / Alta | Archivo inválido no modifica datos. Carga inicial manual confirmada; decidir importación futura. [P-09] |
| RF-INV-06 | Reposición masiva sin duplicar existencias ni productos | Etapa a validar / Alta | Repetir un ingreso no duplica cantidades; decidir alcance de importación. [P-09] |
| RF-INV-07 | Conservar movimientos y costos por entrada sin alterar históricos | MVP / Alta | Cambios actuales no reescriben transacciones anteriores  [Validar P-08]; revisar D-09. |
| RF-INV-08 | No permitir ventas online superiores al saldo disponible | MVP / Crítica | Dos ventas simultáneas no consumen dos veces la última unidad |
| RF-INV-09 | Consulta de stock por depósito y sucursal extensible | MVP / Alta | Nueva sucursal se crea sin cambiar código de saldos; revisar D-03. |
| RF-INV-10 | Transferencias pendientes, en tránsito y recibidas | Posterior al MVP / Alta | Origen y destino concilian cantidades enviadas/recibidas  [Validar P-16] |
| RF-INV-11 | Remito imprimible con responsables y firmas | Posterior al MVP / Alta | Queda remito vinculado a una transferencia completa  [Validar P-16] |
| RF-INV-12 | Faltantes/excedentes no se declaran pérdidas automáticamente | Posterior al MVP / Crítica | Diferencias permanecen trazables hasta revisión autorizada  [Validar P-16] |

### Ventas

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-VEN-01 | Crear venta con detalle, precio, descuentos permitidos y totales | MVP / Crítica | La suma de renglones y descuentos coincide con total final |
| RF-VEN-02 | Capturar artículos mediante búsqueda y lector USB | MVP / Alta | Escáner estándar reconoce código en flujo normal |
| RF-VEN-10 | Consultar o escanear artículos con cámara de celular compatible | Fase a validar / Alta | Escaneo móvil por HTTPS identifica código y permite alternativa manual |
| RF-VEN-03 | Modal de consulta de precio y disponibilidad independiente de la venta | MVP / Alta | Escanear en el modal no cambia renglones, cantidades ni total del carrito; cerrar restaura modo venta. |
| RF-VEN-04 | Venta sin ficha de cliente, respetando requisitos fiscales | MVP / Alta | No exige ficha en compra simple salvo datos obligatorios de ARCA  [Validar P-01] |
| RF-VEN-05 | Registrar vendedor, cobrador, emisor y sucursal separadamente | MVP / Crítica | Cada acción atribuye su actor aunque cambie dispositivo; revisar D-01. |
| RF-VEN-06 | Pago en efectivo, transferencia, tarjeta o combinado | MVP / Crítica | Importes por medio suman total, sin duplicar cobros |
| RF-VEN-07 | Anulación completa autorizada y trazable | MVP / Crítica | Venta histórica permanece; caja y stock registran reversión  [Validar P-14]; revisar D-11. |
| RF-VEN-08 | Devolución parcial por renglón | Posterior al MVP / Media | Devuelve cantidades elegidas sin afectar otros renglones; revisar D-11. |
| RF-VEN-09 | Historial por sucursal, fecha y vendedor | MVP / Alta | Filtros muestran venta con importes originales y estados |

### Caja

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-CAJ-01 | Caja individual de cobros por vendedor, independiente de PC | MVP / Crítica | Cobro queda asociado al cajero y sucursal correctos  [Validar P-12]; revisar D-02, D-03. |
| RF-CAJ-02 | Movimientos de ingreso/egreso con motivo | MVP / Alta | Registros no desaparecen y balance se puede conciliar |
| RF-CAJ-03 | Cierre manual por usuario autorizado | MVP / Crítica | Guarda fecha, monto, responsable y evita cierres duplicados  [Validar P-13]; revisar D-02. |
| RF-CAJ-04 | Resumen del día por medio de pago, vendedor y sucursal | MVP / Alta | Totales coinciden con operaciones registradas |
| RF-CAJ-05 | Cuentas corrientes de clientes, deuda y pagos parciales | Posterior al MVP / Alta | Saldo y pagos permiten trazabilidad por cliente |
| RF-CAJ-06 | Administración de deudas de proveedores y vencimientos | Posterior al MVP / Media | Compra, pagos y saldo concilian por proveedor  [Validar P-22] |

### Facturación

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-FAC-01 | Emitir factura ARCA por acción manual posterior a la venta | Salida fiscal real / Crítica | Solo usuario habilitado solicita factura sobre venta registrada  [Validar P-01]; etapa a confirmar D-01. |
| RF-FAC-02 | Estados pendiente, autorizada y rechazada | Salida fiscal real / Crítica | El estado coincide con respuesta fiscal persistida  [Validar P-02]; etapa a confirmar D-01. |
| RF-FAC-03 | Reintentos idempotentes sin duplicar CAE ni numeración | Salida fiscal real / Crítica | Ante timeout se consulta estado antes de nuevo intento  [Validar P-02]; etapa a confirmar D-01. |
| RF-FAC-04 | Factura fiscal autorizada con información y QR requeridos | Salida fiscal real / Crítica | No se imprime como fiscal sin autorización válida  [Validar P-01]; etapa a confirmar D-01. |
| RF-FAC-05 | Comprobante interno no fiscal cuando no puede emitirse | Salida fiscal real / Crítica | Lleva aviso NO FISCAL y nunca aparenta CAE  [Validar P-01]; etapa a confirmar D-01. |
| RF-FAC-06 | Emitir nota de crédito vinculada cuando corresponda | Salida fiscal real / Alta | No borra comprobante original; mantiene relación fiscal  [Validar P-02]; etapa a confirmar D-01. |
| RF-FAC-07 | Consulta, reimpresión y seguimiento de pendientes | Salida fiscal real / Alta | Reimprimir no genera una nueva autorización fiscal  [Validar P-20]; etapa a confirmar D-01. |
| RF-FAC-08 | Ticket térmico compatible con formato 58/80 mm | Salida fiscal real / Alta | Ticket y QR legibles en hardware real seleccionado  [Validar P-15]; etapa a confirmar D-01. |

### Usuarios y auditoría

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-USR-01 | Administrador y empleado; modelo de permisos original por persona, pendiente de ratificar | MVP / Crítica | El dueño configura autorizaciones conforme al modelo aprobado; se validan en servidor; D-02 bloquea el diseño definitivo. |
| RF-USR-02 | Ingreso seguro con identidad propia por empleado | MVP / Crítica | Cada acción registra identidad sin cuentas compartidas |
| RF-USR-03 | Acceso a cualquier sucursal registrando dónde opera | MVP / Alta | La sucursal de cada operación queda explícita; revisar D-03. |
| RF-USR-04 | Sesiones concurrentes en PC y celular | MVP / Alta | Sesiones individuales y operaciones rastreables |
| RF-USR-05 | Ocultar costos, utilidades y funciones protegidas | MVP / Crítica | Sin permiso no se accede ni por URL/API a costos; revisar D-02. |
| RF-USR-06 | Registrar sesiones, ventas, anulaciones, caja, precios y stock | MVP / Crítica | Evento guarda identidad, fecha, acción, sucursal y referencia; revisar D-07. |
| RF-USR-07 | Vista administrativa de usuarios activos y última actividad | MVP / Media | Dueño ve actividad reciente sin exponer datos sensibles; revisar D-07. |

### Precios

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-PRI-01 | Precio de venta general único entre sucursales | MVP / Alta | Mismo artículo conserva precio base central; revisar D-05. |
| RF-PRI-02 | Sugerencia de precio según costo y margen configurado | Fase a validar / Alta | Sugerencia no cambia precio sin confirmación del operador  [Validar P-08]; revisar D-06, D-09. |
| RF-PRI-03 | Ajuste porcentual masivo con vista previa y auditoría | Fase a validar / Alta | Precios futuros se actualizan; históricos inmutables  [Validar P-11]; revisar D-06. |
| RF-PRI-04 | Promociones, descuentos y combos con vigencia | Fase a validar / Media | Vigencia y reglas de aplicación probadas  [Validar P-21]; revisar D-06. |

### Panel y reportes

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-DAS-01 | Resumen por sucursal: ventas, cajas, alertas y facturas pendientes | MVP / Alta | Totales coinciden con las fuentes de operación; revisar D-01, D-07. |
| RF-DAS-02 | Mostrar actividad reciente y empleados conectados | MVP / Media | Últimas operaciones y sesiones se visualizan con permisos |
| RF-DAS-03 | Informes y filtros operativos básicos | MVP / Alta | Se puede consultar actividad por período y sede |
| RF-DAS-04 | Comparativas y estadísticas avanzadas | Fuera V1 / Baja | No incluido en la primera versión contratada; revisar D-10. |
| RF-DAS-05 | Cotización informativa del dólar con fecha y fuente | Fase a validar / Media | Muestra tipo de dólar identificado y actualización válida  [Validar P-19] |

### Compras

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-COM-01 | Registrar proveedor, recepción, cantidades, costo y comprobante | MVP (entradas) / Alta | Entrada enlazada a referencia de proveedor/comprobante; revisar D-09. |
| RF-COM-02 | Historial de compras y cuentas por pagar | Posterior al MVP / Alta | Monto pagado y deuda pendientes conciliados  [Validar P-22]; revisar D-10. |

### Continuidad

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-OFF-01 | Procedimiento manual ante caída de servidor o Internet | MVP / Crítica | Existe protocolo escrito y operación recuperable sin doble carga; revisar D-12. |
| RF-OFF-02 | Modo offline de PC con ventas/cobros locales persistentes | Posterior al MVP / Alta | Operaciones locales se identifican y restauran tras reconexión  [Validar P-17] |
| RF-OFF-03 | Sincronización posterior sin duplicados y con auditoría | Posterior al MVP / Crítica | Repetir envío no duplica venta; conflicto queda visible  [Validar P-17] |
| RF-OFF-04 | Cierre provisional y conciliación posterior offline | Posterior al MVP / Alta | Cierre queda pendiente hasta sincronizar movimientos  [Validar P-17] |

## Propuestas pendientes de ratificación (no RF aprobados)

| Decisión | Función candidata | Criterio a validar |
|---|---|---|
| D-02/D-03/D-13 | Roles configurables, módulo Sucursales y Configuraciones | Permisos efectivos en API; alta y baja lógica de sede, sin borrar historial. |
| D-04/D-05 | Aviso de stock externo y precios configurables por sede | No descontar de otra sede; precio correcto e histórico preservado. |
| D-07/D-08 | Auditoría simple/avanzada y pegar comprobantes | Imagen legible comprimida, acceso restringido, vínculo a venta. No acredita pago por sí sola. |
| D-09/D-10 | Lotes con costo/proveedor y rendimiento | Distinguir lote físico de asignación contable; indicadores definidos y verificables. |
| D-11 | Nombre Devoluciones | Diferenciar corrección de venta y devolución; no borrar operación ni doble reintegro. |
| D-01 | Preparación ARCA sin emisión real para presentación | Entorno de prueba y permisos; ratificar alcance antes de habilitar fiscalmente. |

## Requerimientos no funcionales

| ID | Requerimiento | Prioridad | Criterio |
|---|---|---|---|
| RNF-01 | Búsqueda de productos y consulta de precio ágil con 20.000+ registros | Crítica | Definir umbral medible y probar con catálogo realista  [Validar P-03] |
| RNF-02 | Manejar 12-14 usuarios simultáneos sin sobreventa | Crítica | Prueba de concurrencia para última unidad y confirmación de cobro  [Validar P-03] |
| RNF-13 | Dimensionar para hasta 2.000 transacciones diarias estimadas, sujeto a verificación | Alta | Escenario de carga aprobado con el equipo y prueba de rendimiento documentada  [Validar P-03] |
| RNF-03 | Servicios automáticos tras reinicio y túnel de dominio estable | Alta | Reinicio completo recupera web sin cambio de URL  [Validar P-06] |
| RNF-04 | HTTPS, autenticación, autorización backend y secretos fuera de Git | Crítica | Intentos sin permiso fallan y secretos no están en repositorio |
| RNF-05 | Copias verificables y restauración en instalación separada | Crítica | Restauración de una copia ensayada con datos de prueba  [Validar P-05] |
| RNF-06 | Aplicación, configuración, archivos y BD migrables a otro servidor | Alta | Migración de prueba conserva datos y operación  [Validar P-23] |
| RNF-07 | Operaciones de venta, stock, caja y fiscal protegidas contra duplicación | Crítica | Reintento no repite cobro, venta ni solicitud fiscal  [Validar P-02] |
| RNF-08 | Admitir nuevas sucursales y productos sin rediseño | Alta | Se agrega sucursal adicional sin modificar lógica de datos |
| RNF-09 | Interfaz responsive y operación rápida de mostrador | Alta | Flujo de consulta/venta probado en PC y celular |
| RNF-10 | Logs técnicos y eventos de negocio con datos sensibles protegidos | Alta | Alertas y errores registrados sin contraseñas ni claves fiscales |
| RNF-11 | Compatibilidad probada con lector USB e impresora térmica reales | Alta | Dispositivos del cliente superan prueba funcional  [Validar P-15] |
| RNF-12 | Definir procedimiento ante falla total del servidor físico | Crítica | Responsables, pasos y tiempos objetivo documentados  [Validar P-05] |

## Reglas transversales

- Validar permisos en servidor, no solamente en interfaz. Identificar usuario, sucursal y operación.
- Preservar históricos de ventas, compras y cobros; corregir mediante reversiones trazables.
- Confirmar ventas, stock y cobros de manera transaccional y sin duplicación.
- Diferenciar documento interno no fiscal de factura autorizada. Salida comercial condicionada a procedimiento fiscal válido.
- Caja por operador y sucursal; conciliación por medio de pago.
- Procedimiento de contingencia manual; modo offline automático posterior.

## Preguntas técnicas pendientes

| ID | Decisión requerida |
|---|---|
| P-01 | ¿Cuál es la condición fiscal, CUIT, comprobantes habilitados, certificados, puntos de venta y circuito de homologación ARCA? |
| P-02 | ¿Cómo evitar duplicados de CAE ante timeout, rechazo o reintento? ¿Cuál es el protocolo de nota de crédito y conciliación? |
| P-03 | ¿Cuál es el procesador exacto, arquitectura de 64 bits, RAM instalada, tipo/estado de disco, subida de Internet y estabilidad del antiX? |
| P-04 | MariaDB ya configurada según repositorio anterior. ¿Cómo se separan desarrollo, pruebas y producción, y se validan permisos y capacidad? |
| P-05 | ¿Cómo se harán respaldos fuera del gabinete, cifrado, frecuencia, restauración ensayada y plan de recuperación? |
| P-06 | ¿Cuál será el dominio, Cloudflare Tunnel permanente, responsable del servicio y método de arranque automático? |
| P-07 | ¿Se comprará UPS y habrá procedimientos ante corte de energía o Internet? |
| P-08 | ¿Qué método de costo se usará (promedio móvil, FIFO u otro), cómo se valoran devoluciones y cómo se guarda el costo histórico? |
| P-09 | ¿Cómo evitar duplicados en carga manual, asociar códigos de barras, distinguir variantes y registrar reposiciones? ¿Se conserva Excel/CSV? |
| P-10 | ¿Cómo convertir unidades (caja/unidad; kg/g; m/cm), redondear y manejar presentaciones independientes? |
| P-11 | ¿Qué filtros requiere el aumento porcentual masivo y quién debe aprobar la modificación? |
| P-12 | ¿Cómo se separan caja por vendedor y sucursal si la misma persona usa varias PC o cambia de local? |
| P-13 | ¿El cierre exige arqueo físico, admite diferencias y cómo se autorizan cierres/reaperturas? |
| P-14 | ¿Anulaciones requieren aprobación previa, ticket físico obligatorio y registro de entrega al administrador? |
| P-15 | ¿Qué modelos de impresora térmica tienen y se necesita impresión automática sin cuadro de diálogo? |
| P-16 | ¿Cómo documentar firmas, diferencias y la mercadería en tránsito? ¿Qué procedimiento manual se usará hasta esa versión? |
| P-17 | Para una versión futura, ¿qué política maneja ventas desconectadas simultáneas, idempotencia, pagos no acreditados y conflictos? |
| P-18 | ¿Cuál es el alcance aprobado de la primera entrega y qué pruebas y condiciones fiscales bloquean la salida comercial? |
| P-19 | ¿Qué tipo de dólar se mostrará (oficial, blue, MEP), de qué fuente y con qué frecuencia? |
| P-20 | ¿Qué pantalla de facturación mostrarán vendedores y administrador y qué estados/acciones estarán disponibles? |
| P-21 | ¿Cómo se programan promociones acumulables, combos, vigencia y permisos? ¿En qué sprint entran? |
| P-22 | ¿Qué documentos y reglas de pago requieren las cuentas corrientes con proveedores y cuándo ingresan al alcance? |
| P-23 | Confirmar frameworks, versiones compatibles con antiX, arquitectura modular y transición de PHP a Node.js/TypeScript; verificar acuerdo final del equipo. |
