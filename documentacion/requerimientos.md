# Matriz de requerimientos

Base: matriz del 25/11/2026, revisión 09/12/2026. 64 RF originales y 13 RNF; se incorporan RF-USR-08 y RF-USR-09 derivados de D-07 (auditoría simple y avanzada), totalizando 66 RF. Las etapas reflejan los acuerdos aprobados D-01 a D-15 en [alcance y acuerdos](alcance_preliminar.md). MVP = alcance de la versión `0.0.1` para presentación 02/01/2027 sin integración ARCA. «Posterior al MVP» = etapas futuras no comprometidas en la primera entrega. «Condicional» = sujeto a solicitud o aprobación expresa. «Pendiente» = requiere definición antes de planificar. Las preguntas P-XX al final. Ninguna propuesta pendiente autoriza desarrollo. El alcance aprobado de la primera entrega y las condiciones de salida comercial están sujetas a P-18.

## Requerimientos funcionales


### Productos

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-PRO-01 | Alta, consulta, edición y baja lógica; código interno único por variante | MVP / Alta | Un producto con varias unidades idénticas mantiene un único identificador e historial. |
| RF-PRO-02 | Campos: código, nombre, marca, categoría/tipo, unidad, costo, precio y mínimo | MVP / Alta | Campos obligatorios validados; costos visibles solo con permiso; revisar D-02. |
| RF-PRO-03 | Asociar código de barras del fabricante al código interno; etiqueta propia cuando falte | MVP / Alta | El lector reconoce ambos códigos sin crear otro artículo; se rechaza la asociación ambigua. |
| RF-PRO-04 | Búsqueda rápida por nombre y código, aun sin abrir venta | MVP / Alta | Devuelve precio y stock de sucursal activa; otras sucursales según configuración y permisos; revisar D-04. |
| RF-PRO-05 | Unidades decimales y conversiones o presentaciones según producto | MVP / Alta | Cantidad y saldo mantienen precisión y conversiones aprobadas  [Validar P-10] |
| RF-PRO-06 | Carga inicial manual por producto y cantidad, con captura por lector | MVP / Alta | Escanear un ejemplar y registrar la cantidad; si existe código, reutilizar producto; importación Excel/CSV queda para etapa posterior sujeta a disponibilidad y calidad de datos de proveedores [P-09, P-10]. |

### Inventario

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-INV-01 | Existencias separadas por sucursal y vista consolidada | MVP / Crítica | El total global equivale a la suma de las sedes autorizadas |
| RF-INV-02 | Registrar entradas de mercadería y costos históricos | MVP / Alta | Ingreso aumenta existencia y conserva su costo, fecha y responsable; revisar D-09. |
| RF-INV-03 | Ajustes autorizados con motivo y auditoría | MVP / Alta | Cada ajuste guarda actor, antes/después, razón y sucursal |
| RF-INV-04 | Mínimos y alerta de producto agotado o bajo stock | MVP / Alta | Lista de alertas calculada por producto y sucursal |
| RF-INV-05 | Importación Excel/CSV con validación y vista previa | Posterior al MVP / sujeta a evaluación de disponibilidad y calidad de datos de proveedores / Alta | Archivo inválido no modifica datos. Carga inicial manual confirmada; importación sujeta a evaluación según D-15 y alcance_preliminar.md. [P-09] |
| RF-INV-06 | Reposición masiva vía importación sin duplicar existencias ni productos | Posterior al MVP / sujeta a evaluación de disponibilidad y calidad de datos de proveedores / Alta | Repetir un ingreso no duplica cantidades; alcance de importación sujeta a evaluación según D-15 y alcance_preliminar.md. [P-09] |
| RF-INV-07 | Conservar movimientos y costos por entrada sin alterar históricos | MVP / Alta | Cambios actuales no reescriben transacciones anteriores; costo de referencia para sugerencias y valoración de devoluciones pendientes [Validar P-08 reformulada]; revisar D-09. |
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
| RF-VEN-10 | Consultar o escanear artículos con cámara de celular compatible | Pendiente de validación técnica / Alta | Escaneo móvil por HTTPS identifica código y permite alternativa manual; compatibilidad y etapa por validar según relevamiento 03.02. |
| RF-VEN-03 | Modal de consulta de precio y disponibilidad independiente de la venta | MVP / Alta | Escanear en el modal no cambia renglones, cantidades ni total del carrito; cerrar restaura modo venta. |
| RF-VEN-04 | Venta sin ficha de cliente, respetando requisitos fiscales | MVP / Alta | No exige ficha en compra simple salvo datos obligatorios de ARCA  [Validar P-01] |
| RF-VEN-05 | Registrar vendedor, cobrador, emisor y sucursal separadamente | MVP / Crítica | Cada acción atribuye su actor aunque cambie dispositivo; revisar D-02, D-03. |
| RF-VEN-06 | Pago en efectivo, transferencia, tarjeta o combinado | MVP / Crítica | Importes por medio suman total, sin duplicar cobros |
| RF-VEN-07 | Anulación completa autorizada y trazable | MVP / Crítica | Venta histórica permanece; caja y stock registran reversión  [Validar P-14]; revisar D-11. |
| RF-VEN-08 | Devolución parcial por renglón | MVP / Alta | Devuelve cantidades elegidas sin afectar otros renglones; reversión atómica y trazable; revisar D-11. |
| RF-VEN-09 | Historial por sucursal, fecha y vendedor | MVP / Alta | Filtros muestran venta con importes originales y estados |

### Caja

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-CAJ-01 | Múltiples cajas independientes por sucursal | MVP / Crítica | Cada caja identifica sucursal y responsable autorizado; registros independientes por caja; revisar D-02, D-03. Cuestiones de simultaneidad, asignación y cambio de sucursal con caja abierta en P-12, P-13. |
| RF-CAJ-02 | Movimientos de ingreso/egreso con motivo | MVP / Alta | Registros no desaparecen y balance se puede conciliar |
| RF-CAJ-03 | Apertura y cierre manual de caja por usuario autorizado | MVP / Crítica | Apertura registra fondo inicial, responsable, fecha y caja; cierre registra monto declarado, responsable, fecha y caja; permisos requeridos para cada operación; revisar D-02, P-13. Arqueo, diferencias, reaperturas y simultaneidad en P-12, P-13. |
| RF-CAJ-04 | Resumen del día por medio de pago, vendedor y sucursal | MVP / Alta | Totales coinciden con operaciones registradas |
| RF-CAJ-05 | Cuentas corrientes de clientes, deuda y pagos parciales | Posterior al MVP / Alta | Saldo y pagos permiten trazabilidad por cliente |
| RF-CAJ-06 | Administración de deudas de proveedores y vencimientos | Posterior al MVP / Media | Compra, pagos y saldo concilian por proveedor  [Validar P-22] |

### Facturación

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-FAC-01 | Emitir factura ARCA por acción manual posterior a la venta | Posterior al MVP / Crítica | Solo usuario habilitado solicita factura sobre venta registrada; requiere procedimiento fiscal validado e integración ARCA [Validar P-01, P-02]; revisar D-01. Su implementación corresponde a una etapa posterior y requiere definición del procedimiento fiscal, integración correspondiente y habilitación comercial independiente. La presentación demostrativa no autoriza emisión fiscal ni operación comercial real (D-01). |
| RF-FAC-02 | Estados pendiente, autorizada y rechazada de comprobantes fiscales | Posterior al MVP / Crítica | El estado coincide con respuesta fiscal persistida; prevención de duplicados [Validar P-02]; revisar D-01. Su implementación corresponde a una etapa posterior y requiere definición del procedimiento fiscal, integración correspondiente y habilitación comercial independiente. La presentación demostrativa no autoriza emisión fiscal ni operación comercial real (D-01). |
| RF-FAC-03 | Reintentos idempotentes sin duplicar CAE ni numeración | Posterior al MVP / Crítica | Ante timeout se consulta estado antes de nuevo intento; conciliación automática [Validar P-02]; revisar D-01. Su implementación corresponde a una etapa posterior y requiere definición del procedimiento fiscal, integración correspondiente y habilitación comercial independiente. La presentación demostrativa no autoriza emisión fiscal ni operación comercial real (D-01). |
| RF-FAC-04 | Factura fiscal autorizada con información y QR requeridos | Posterior al MVP / Crítica | No se emite como fiscal sin autorización válida; formato según normativa ARCA [Validar P-01]; revisar D-01. Su implementación corresponde a una etapa posterior y requiere definición del procedimiento fiscal, integración correspondiente y habilitación comercial independiente. La presentación demostrativa no autoriza emisión fiscal ni operación comercial real (D-01). |
| RF-FAC-05 | Comprobante interno no fiscal (formato, uso y alcance por definir) | Pendiente de definición / Media | Debe llevar aviso NO FISCAL y nunca aparentar CAE; formato, impresión, caso de uso y dispositivo de impresión por acordar con contador y cliente [Validar P-01, P-15]; revisar D-01. El alcance, formato, uso y dispositivo de impresión deberán acordarse con el contador y el cliente. El comprobante interno no debe simular ni presentarse como comprobante fiscal. No se asumen formatos, impresión automática, modelo de impresora, ancho definitivo ni leyendas obligatorias. |
| RF-FAC-06 | Emitir nota de crédito vinculada cuando corresponda (circuito fiscal) | Posterior al MVP / Alta | No borra comprobante original; mantiene relación fiscal y auditoría [Validar P-02]; revisar D-01. Su implementación corresponde a una etapa posterior y requiere definición del procedimiento fiscal, integración correspondiente y habilitación comercial independiente. La presentación demostrativa no autoriza emisión fiscal ni operación comercial real (D-01). |
| RF-FAC-07 | Consulta, reimpresión y seguimiento de comprobantes fiscales pendientes | Posterior al MVP / Alta | Reimprimir no genera nueva autorización fiscal; trazabilidad completa [Validar P-20]; revisar D-01. Su implementación corresponde a una etapa posterior y requiere definición del procedimiento fiscal, integración correspondiente y habilitación comercial independiente. La presentación demostrativa no autoriza emisión fiscal ni operación comercial real (D-01). |
| RF-FAC-08 | Impresión térmica de comprobantes (modelo, ancho y modo por definir) | Pendiente de definición / Media | Compatibilidad con impresoras 58/80 mm a validar con hardware real del cliente; modo de impresión (diálogo/automático) pendiente [Validar P-15]; revisar D-01. El alcance, formato, uso y dispositivo de impresión deberán acordarse con el contador y el cliente. No se asumen modelo de impresora, ancho definitivo, impresión automática ni diseño final del comprobante. |

### Usuarios y auditoría

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-USR-01 | Administrador y empleado; modelo de permisos por persona según D-02 | MVP / Crítica | Perfiles predeterminados configurables (Administrador, Vendedor, Encargado, Depósito); perfiles personalizados admitidos; permisos individuales por módulo y acción; validación de permisos en backend; administración de usuarios y autorizaciones; revisar D-02. |
| RF-USR-02 | Ingreso seguro con identidad propia por empleado | MVP / Crítica | Cada acción registra identidad sin cuentas compartidas |
| RF-USR-03 | Acceso a cualquier sucursal registrando dónde opera | MVP / Alta | La sucursal de cada operación queda explícita; revisar D-03. |
| RF-USR-04 | Sesiones concurrentes en PC y celular | MVP / Alta | Sesiones individuales y operaciones rastreables |
| RF-USR-05 | Ocultar costos, utilidades y funciones protegidas | MVP / Crítica | Sin permiso no se accede ni por URL/API a costos; revisar D-02. |
| RF-USR-06 | Registrar sesiones, ventas, anulaciones, caja, precios y stock | MVP / Crítica | Evento guarda identidad, fecha, acción, sucursal y referencia; revisar D-07. |
| RF-USR-07 | Vista administrativa de usuarios activos y última actividad | MVP / Media | Dueño ve actividad reciente sin exponer datos sensibles; revisar D-07. |
| RF-USR-08 | Auditoría simple: vista global y operativa de eventos relevantes del sistema | MVP / Media | Interfaz simple con información global y operativa de eventos (ventas, cobros, devoluciones, compras, cambios de stock, caja, precios, permisos); accesible a usuarios administrativos autorizados; consume registros de trazabilidad esencial; revisar D-07. |
| RF-USR-09 | Auditoría avanzada: consulta de movimientos, responsables, históricos, detalles y comprobantes | MVP / Alta | Interfaz avanzada con consulta de movimientos, responsables, históricos, detalles de operaciones y comprobantes/archivos adjuntos opcionales; acceso restringido mediante permisos; consume registros de trazabilidad esencial; revisar D-07, D-08. |

### Precios

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-PRI-01 | Precio general vigente con excepciones configurables por sucursal | MVP / Alta | Cada producto tiene precio base único; se permite excepción por sucursal; venta aplica precio de la sucursal activa y guarda precio aplicado; histórico de precios inmutable; revisar D-05. |
| RF-PRI-02 | Sugerencia de precio según costo de referencia y margen configurado | MVP / Alta | Sugerencia calculada con costo de referencia pendiente de definición; no cambia precio sin confirmación del operador autorizado; registra costo de cada lote; revisar D-06, D-09, P-08 (reformulada). |
| RF-PRI-03 | Ajuste porcentual masivo con vista previa, registro y auditoría | MVP / Alta | Aplica variación porcentual con filtros y exclusiones por definir; vista previa antes de confirmar; precios históricos inmutables; registra actor, alcance y resultado; revisar D-06, P-11. |
| RF-PRI-04 | Promociones, descuentos y combos con vigencia | Posterior al MVP / Media | Vigencia y reglas de aplicación por definir; incorporación sujeta a aprobación de alcance según P-21; revisar D-06. Excluida del MVP según alcance_preliminar.md. |

### Panel y reportes

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-DAS-01 | Resumen por sucursal: ventas, cajas, alertas y operaciones pendientes | MVP / Alta | Totales coinciden con las fuentes de operación; alertas de stock según D-04; trazabilidad según D-07; alcance de primera entrega y condiciones de salida sujetas a P-18. |
| RF-DAS-02 | Mostrar actividad reciente y empleados conectados | MVP / Media | Últimas operaciones y sesiones se visualizan con permisos |
| RF-DAS-03 | Informes y filtros operativos básicos | MVP / Alta | Se puede consultar actividad por período y sede |
| RF-DAS-04 | Comparativas y estadísticas avanzadas | Fuera V1 / Baja | No incluido en la primera versión contratada; revisar D-10. |
| RF-DAS-05 | Cotización informativa del dólar con fecha y fuente | Pendiente de definición de alcance / Media | Muestra tipo de dólar identificado y actualización válida; tipo de referencia, fuente y frecuencia por definir [Validar P-19]. No se asigna fase de implementación hasta decisión aprobada. |

### Compras

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-COM-01 | Registrar proveedor, recepción, cantidades, costo y comprobante | MVP (entradas) / Alta | Entrada enlazada a referencia de proveedor/comprobante; permite adjuntar imagen opcional comprimida vinculada a la operación, con acceso restringido y consulta desde auditoría avanzada (D-08); los adjuntos no son obligatorios para registrar la compra; revisar D-09. |
| RF-COM-02 | Historial de compras y cuentas por pagar | Posterior al MVP / Alta | Monto pagado y deuda pendientes conciliados  [Validar P-22]; revisar D-10. |

### Continuidad

| ID | Requerimiento | Fase / prioridad | Criterio de aceptación |
|---|---|---|---|
| RF-OFF-01 | Procedimiento manual de contingencia ante caída de servidor o Internet | MVP / Crítica | Existe protocolo escrito, operación recuperable sin doble carga, conciliación al restablecer servicio; revisar D-12. P-12 corresponde a cajas, no a contingencia. |
| RF-OFF-02 | Modo offline de PC con ventas/cobros locales persistentes | Condicional a solicitud expresa del cliente / Alta | Operaciones locales se identifican y restauran tras reconexión; evaluación solo si cliente lo solicita [Validar P-17] |
| RF-OFF-03 | Sincronización posterior sin duplicados y con auditoría | Condicional a solicitud expresa del cliente / Crítica | Repetir envío no duplica venta; conflicto queda visible y trazable [Validar P-17] |
| RF-OFF-04 | Cierre provisional y conciliación posterior offline | Condicional a solicitud expresa del cliente / Alta | Cierre queda pendiente hasta sincronizar movimientos; conciliación de caja y pagos no acreditados [Validar P-17] |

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

| ID | Requerimiento | Prioridad | Etapa | Criterio |
|---|---|---|---|---|
| RNF-01 | Búsqueda de productos y consulta de precio ágil con 20.000+ registros | Crítica | MVP | Definir umbral medible y probar con catálogo realista  [Validar P-03] |
| RNF-02 | Manejar 12-14 usuarios simultáneos sin sobreventa | Crítica | MVP | Prueba de concurrencia para última unidad y confirmación de cobro  [Validar P-03] |
| RNF-13 | Dimensionar para hasta 2.000 transacciones diarias estimadas, sujeto a verificación | Alta | MVP | Escenario de carga aprobado con el equipo y prueba de rendimiento documentada  [Validar P-03] |
| RNF-03 | Servicios automáticos tras reinicio y túnel de dominio estable | Alta | MVP (sujeto a infraestructura pendiente P-06) | Reinicio completo recupera web sin cambio de URL; dominio y túnel permanente pendientes de definición [Validar P-06]. El túnel permanente no está confirmado ni implementado. |
| RNF-04 | HTTPS, autenticación, autorización backend y secretos fuera de Git | Crítica | MVP | Intentos sin permiso fallan y secretos no están en repositorio; separación de entornos desarrollo/pruebas/producción y validación de permisos/capacidad sujeta a P-04. |
| RNF-05 | Copias verificables y restauración en instalación separada | Crítica | MVP | Respaldo manual validado y restaurable en instalación separada (situación actual documentada); cobertura automática, copia externa, cifrado, ensayo de restauración y plan de recuperación sujetos a P-05 [Validar P-05]. No se afirma que todas estas capacidades están implementadas. |
| RNF-06 | Aplicación, configuración, archivos y BD migrables a otro servidor | Alta | MVP | Portabilidad confirmada (relevamiento 09.05); migración de prueba conserva datos y operación; compatibilidad de versiones y entorno antiX sujeta a validación conforme a P-23 [Validar P-23]. No se presenta esa validación como ya realizada. |
| RNF-07 | Operaciones de venta, stock, caja y fiscal protegidas contra duplicación | Crítica | MVP | Reintento no repite cobro, venta ni solicitud fiscal  [Validar P-02] |
| RNF-08 | Admitir nuevas sucursales y productos sin rediseño | Alta | MVP | Se agrega sucursal adicional sin modificar lógica de datos |
| RNF-09 | Interfaz responsive y operación rápida de mostrador | Alta | MVP | Flujo de consulta/venta probado en PC y celular |
| RNF-10 | Logs técnicos y eventos de negocio con datos sensibles protegidos | Alta | MVP | Alertas y errores registrados sin contraseñas ni claves fiscales |
| RNF-11 | Compatibilidad probada con lector USB e impresora térmica reales | Alta | MVP | Compatibilidad con lector USB confirmada; impresora térmica 58/80 mm a validar con hardware real del cliente; modelo exacto, ancho y modo de impresión (diálogo/automático) pendientes [Validar P-15]. No se garantiza compatibilidad antes de realizar las pruebas. |
| RNF-12 | Definir procedimiento ante falla total del servidor físico | Crítica | MVP (sujeto a P-05, P-07) | Procedimiento básico de contingencia manual contemplado en D-12; plan completo de recuperación, UPS, continuidad eléctrica y recuperación de respaldos sujetos a P-05 y P-07 [Validar P-05, P-07]. No se afirma que el plan completo está resuelto. |

## Reglas transversales

- Validar permisos en servidor, no solamente en interfaz. Identificar usuario, sucursal y operación.
- Preservar históricos de ventas, compras y cobros; corregir mediante reversiones trazables.
- Confirmar ventas, stock y cobros de manera transaccional y sin duplicación.
- Diferenciar documento interno no fiscal de factura autorizada. Salida comercial condicionada a procedimiento fiscal válido.
- Múltiples cajas independientes por sucursal operadas por personal autorizado; conciliación por medio de pago y caja.
- Procedimiento de contingencia manual en MVP; modo offline automático condicional a solicitud expresa del cliente.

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
| P-08 | ¿Cómo se identifica físicamente cada lote? ¿Cómo se selecciona el lote correspondiente durante una venta? ¿Qué costo de referencia se utilizará para las sugerencias de precios? ¿Cómo se valora una devolución: con el costo del lote original o con otro criterio aprobado? ¿Cómo se conserva y consulta el costo histórico? D-09 establece que no se deben imponer FIFO ni costo promedio. |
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
