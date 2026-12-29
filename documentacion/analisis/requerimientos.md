# Matriz de requerimientos

Matriz del 25/11/2026, sincronizada con el maestro 0.4 del 10/12/2026 y los [acuerdos D-01 a D-15](acuerdos_alcance.md). Se conservan **66 RF, 13 RNF y 23 preguntas**. Seis RF y tres preguntas son antecedentes reservados al anexo. «Posterior» y «condicional» indican funciones fuera del corte inicial. Las propuestas técnicas requieren ratificación antes de implementarse.

## Requerimientos funcionales

### Productos

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-PRO-01 | MVP · Alta | Alta, consulta, edición y baja lógica. Las unidades idénticas conservan un mismo identificador de variante y su historial. |
| RF-PRO-02 | MVP · Alta | Validar código, nombre, marca, categoría o tipo y unidad. Consultar precio vigente, costo histórico por ingreso y mínimo por sucursal. Los costos se muestran solo con permiso. |
| RF-PRO-03 | MVP · Alta | El lector reconoce el código interno y el del fabricante sin duplicar artículos. Rechazar asociaciones ambiguas y permitir etiqueta propia. |
| RF-PRO-04 | MVP · Alta | Buscar por nombre o código aun sin abrir venta. Mostrar precio y stock de la sede activa y existencias externas según configuración y permisos. |
| RF-PRO-05 | MVP · Alta | Soportar decimales y las conversiones o presentaciones acordadas. Cantidades y saldos mantienen la precisión aprobada en P-10. |
| RF-PRO-06 | MVP · Alta | Escanear un ejemplar, informar cantidad y reutilizar la variante si el código ya existe. La importación se evalúa aparte. |

### Inventario

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-INV-01 | MVP · Crítica | Stock separado por sede. El consolidado equivale a la suma de las existencias de las sedes autorizadas. |
| RF-INV-02 | MVP · Alta | El ingreso aumenta el stock y conserva costo, fecha y responsable. D-09 agrega proveedor, sucursal y cantidad por lote. |
| RF-INV-03 | MVP · Alta | Un ajuste autorizado registra actor, motivo, sucursal y valores anterior y posterior. |
| RF-INV-04 | MVP · Alta | Calcular alertas de bajo stock y agotados por producto y sucursal, según su mínimo. |
| RF-INV-05 | Posterior sujeto a evaluación · Alta | Importación con validación y vista previa. Un archivo inválido no modifica datos. Evaluar calidad y disponibilidad de los archivos. |
| RF-INV-06 | Posterior sujeto a evaluación · Alta | Reposición masiva por importación. Repetir un ingreso no duplica cantidades ni productos. |
| RF-INV-07 | MVP · Alta | Cambios actuales preservan movimientos y costos históricos. La devolución conserva el costo y lote originales; el costo de referencia para precios queda en P-08. Solo reingresa a stock vendible el artículo apto e identificado; el resto queda fuera con motivo. |
| RF-INV-08 | MVP · Crítica | Dos ventas simultáneas no consumen dos veces la última unidad ni superan el saldo. |
| RF-INV-09 | MVP · Alta | Consultar por depósito y sucursal. Incorporar una nueva sede sin cambiar la lógica de saldos. |
| RF-INV-10 | Posterior · Alta | Transferencias con estados pendiente, en tránsito y recibida o confirmada. Origen y destino concilian cantidades enviadas y recibidas. |
| RF-INV-11 | Posterior · Alta | Remito imprimible vinculado a la transferencia completa. Registrar responsables de entrega y recepción y sus firmas. |
| RF-INV-12 | Posterior · Crítica | Faltantes y excedentes quedan trazables para revisión autorizada. Su detección no genera una pérdida automática. |

### Ventas

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-VEN-01 | MVP · Crítica | Crear venta con renglones, precios, descuentos o recargos simples sobre el total —porcentuales o fijos— y totales exactos. Exigir `ventas.ajustar_total` para ajustar el total. No acumular descuentos ni incluir promociones. |
| RF-VEN-02 | MVP · Alta | Capturar artículos por búsqueda y por lector USB. El escáner estándar reconoce el código en el flujo normal. |
| RF-VEN-03 | MVP · Alta | Consultar precio y disponibilidad en un modal independiente. Escanear y cerrar conserva renglones, cantidades y total. |
| RF-VEN-04 | MVP · Alta | Permitir venta simple sin ficha de cliente obligatoria. Emitir el comprobante interno no fiscal con identificador único y datos históricos. Consultarlo o reimprimirlo no duplica la venta. |
| RF-VEN-05 | MVP · Crítica | Atribuir la venta y el cobro a sus respectivos responsables y registrar la sucursal, incluso si cambia el dispositivo. |
| RF-VEN-06 | MVP · Crítica | Efectivo, transferencia, tarjeta o pago combinado. La suma por medio coincide con el total y el cobro no se duplica. |
| RF-VEN-07 | MVP · Crítica | Anulación o devolución total autorizada antes de ejecutarse y vinculada a la venta original, sin exigir ticket físico si la operación es identificable. Conservar la venta y revertir caja e inventario de forma atómica, trazable y sin duplicados; reintegrar por el medio original sin operaciones bancarias automáticas. |
| RF-VEN-08 | MVP · Alta | Devolución parcial por renglón, autorizada antes de ejecutarse. Solo afecta las cantidades elegidas, aplica la distribución determinista de descuentos y recargos, conserva costo y lote originales y revierte de forma atómica y trazable. |
| RF-VEN-09 | MVP · Alta | Filtrar historial por sucursal, fecha y vendedor. Se visualizan importes originales y estados. |
| RF-VEN-10 | Pendiente de validación técnica · Alta | Probar que una cámara de celular compatible identifica el código por HTTPS y admite alternativa manual. Etapa y compatibilidad abiertas. |

### Cajas

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-CAJ-01 | MVP · Crítica | Múltiples cajas independientes por sucursal. Cada caja admite varios puestos autorizados y cada movimiento conserva su actor. Una caja tiene una sola apertura vigente y no se permite cambiar de sucursal si el usuario tiene una operación pendiente o es responsable de una caja abierta. |
| RF-CAJ-02 | MVP · Alta | Registrar ingresos y egresos manuales de caja con motivo. Los movimientos se conservan y el balance se puede conciliar. |
| RF-CAJ-03 | MVP · Crítica | Apertura y cierre manuales con permisos separados. Apertura registra fondo inicial, caja, fecha y responsable. El arqueo por medio registra monto esperado, declarado, diferencia, motivo si existe diferencia, actor y fecha. El cierre registra monto declarado, caja, fecha y responsable; una caja cerrada no se reabre. |
| RF-CAJ-04 | MVP · Alta | Resumen diario por medio de pago, vendedor y sucursal. Los totales coinciden con las operaciones registradas. |
| RF-CAJ-05 | Posterior · Alta | Cuentas corrientes de clientes. Saldos y pagos parciales son trazables por cliente. |
| RF-CAJ-06 | Posterior · Media | Deuda y vencimientos de proveedores. Compras, pagos y saldos concilian por proveedor. |

### Comprobantes internos

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-FAC-05 | MVP · Media | Emitir un comprobante interno no fiscal con identificador único derivado de la venta inmutable y datos históricos de la operación. Permitir consultarlo y reimprimirlo sin duplicar ventas, cobros ni movimientos. No incluye ARCA ni facturación electrónica. |
| RF-FAC-08 | MVP · Media | Imprimir el comprobante interno desde el navegador con ancho configurable de 58 u 80 mm. Validar el diseño y la impresión con hardware real. |

### Usuarios y auditoría

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-USR-01 | MVP · Crítica | Administrador con acceso completo. Vendedor, Encargado y Depósito son perfiles predeterminados configurables. Admitir perfiles personalizados y permisos individuales por módulo y acción. Validar en backend según D-02. |
| RF-USR-02 | MVP · Crítica | Acceso seguro con identidad individual. Cada acción identifica a su autor y se evitan cuentas compartidas. |
| RF-USR-03 | MVP · Alta | El empleado opera en las sucursales autorizadas. Una sede activa por sesión, siempre visible. El cambio se restringe a sedes asignadas y cada operación registra su sede. |
| RF-USR-04 | MVP · Alta | Sesiones concurrentes en PC y celular, con sesiones y acciones identificables. |
| RF-USR-05 | MVP · Crítica | Impedir a usuarios sin permiso consultar costos, utilidades o funciones protegidas, también por URL o API directa. |
| RF-USR-06 | MVP · Crítica | Cada evento relevante registra identidad, fecha, acción, sucursal y referencia. |
| RF-USR-07 | MVP · Media | Usuarios autorizados ven usuarios activos y actividad reciente sin exponer datos sensibles. |
| RF-USR-08 | MVP · Media | La auditoría simple usa el registro transversal y muestra información global y operativa a usuarios administrativos autorizados. |
| RF-USR-09 | MVP · Alta | La auditoría avanzada permite consultar movimientos, responsables, históricos, detalles y adjuntos opcionales con permisos efectivos. |

### Precios

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-PRI-01 | MVP · Alta | Precio general vigente con excepción por sede. La venta aplica el precio correspondiente y conserva el importe histórico. |
| RF-PRI-02 | MVP · Alta | Sugerir precio según margen configurado y costo de referencia pendiente. El precio cambia solo con confirmación de un operador autorizado. |
| RF-PRI-03 | MVP · Alta | Ajuste porcentual masivo con filtros, vista previa y confirmación. Registrar actor, alcance y resultado y preservar históricos. Filtros y exclusiones quedan en P-11. |
| RF-PRI-04 | Posterior · Media | Promociones, descuentos promocionales y combos con vigencia, fuera del MVP. Reglas y alcance sujetos a P-21. Los descuentos y recargos simples de venta están definidos en RF-VEN-01. |

### Panel y reportes

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-DAS-01 | MVP · Alta | Resumen por sucursal de ventas, cajas, alertas y operaciones pendientes. Los totales concilian con sus fuentes. |
| RF-DAS-02 | MVP · Media | Mostrar actividad reciente y empleados conectados según permisos. |
| RF-DAS-03 | MVP · Alta | Consultar informes operativos de ventas, cobros, caja y existencias por período y sede. |
| RF-DAS-04 | Fuera V1 · Baja | Comparativas y estadísticas comerciales avanzadas quedan fuera del alcance contratado. |
| RF-DAS-05 | Pendiente de alcance · Media | Cotización informativa con tipo, fecha, hora, fuente y actualización identificables. La fase depende de P-19. |

### Compras y proveedores

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-COM-01 | MVP, entradas · Alta | Registrar proveedor, recepción, cantidades y costo. Permitir imagen comprimida opcional, vinculada y restringida, consultable desde auditoría avanzada. La compra puede registrarse sin adjunto. |
| RF-COM-02 | MVP (historial) y posterior (deuda) · Alta | El MVP incluye consulta del historial de ingresos por proveedor y sucursal. La conciliación de montos pagados, deuda y vencimientos pertenece a una etapa posterior según D-10 y P-22. |

### Continuidad

| ID | Etapa y prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RF-OFF-01 | MVP · Crítica | Contar con protocolo manual escrito ante caídas de servidor o Internet. Ante una interrupción, registrar manualmente y conciliar con autorización posterior sin duplicidades. No se admite venta offline del sistema. |
| RF-OFF-02 | Condicional · Alta | Si el cliente lo solicita, evaluar ventas y cobros locales persistentes e identificables que puedan recuperarse al reconectar. |
| RF-OFF-03 | Condicional · Crítica | Un reenvío no duplica una venta. Los conflictos quedan visibles y trazables para revisión. |
| RF-OFF-04 | Condicional · Alta | El cierre provisional queda pendiente hasta sincronizar movimientos. Conciliar caja y pagos aún no acreditados. |

## Requerimientos no funcionales

| ID | Prioridad | Requerimiento y aceptación |
| --- | --- | --- |
| RNF-01 | Crítica | Búsqueda y consulta de precio con 20.000+ productos. Definir un umbral medible y ensayarlo con un catálogo realista. |
| RNF-02 | Crítica | 12–14 usuarios simultáneos como carga estimada. Probar concurrencia sobre la última unidad y confirmación del cobro. |
| RNF-03 | Alta | Recuperar automáticamente la web tras reiniciar y conservar una URL estable. Dominio y túnel permanente sujetos a P-06. |
| RNF-04 | Crítica | HTTPS, autenticación, autorización del backend y secretos fuera de Git. Probar rechazos efectivos y definir separación y permisos por entorno en P-04. |
| RNF-05 | Crítica | Copias verificables con restauración ensayada en una instalación separada. Consta el respaldo manual validado. Automatización, copia externa, cifrado y ensayo siguen en P-05. |
| RNF-06 | Alta | Portabilidad de aplicación, configuración, archivos y datos a otro servidor o VPS. Una migración de prueba conserva datos y operación. Compatibilidad pendiente en P-23. |
| RNF-07 | Crítica | Reintentos sin duplicar ventas, cobros ni movimientos de stock y caja. |
| RNF-08 | Alta | Agregar sucursales y productos sin rediseñar la lógica de datos. |
| RNF-09 | Alta | Interfaz adaptable y operación ágil en mostrador. Probar consulta y venta en PC y celular. |
| RNF-10 | Alta | Registrar errores técnicos, alertas y eventos de negocio protegiendo datos sensibles, contraseñas y secretos. |
| RNF-11 | Alta | Comprobar lector USB e impresora térmica con hardware real. El lector USB está contemplado. La impresión se realiza desde el navegador con ancho configurable de 58 u 80 mm; el modelo de impresora y su validación física quedan pendientes. |
| RNF-12 | Crítica | Definir el procedimiento ante falla total del servidor. Acordar recuperación, responsables, tiempos, continuidad eléctrica y restauración en P-05 y P-07. |
| RNF-13 | Alta | Dimensionar para hasta 2.000 transacciones diarias estimadas. Acordar el escenario de carga y documentar la prueba de rendimiento. |

Los objetivos de catálogo, concurrencia y volumen requieren pruebas. El respaldo manual documentado en [infraestructura](../sistema/infraestructura.md#respaldos-y-recuperación) se verificó como archivo. La restauración aislada sigue pendiente.

## Preguntas técnicas pendientes

P-12 a P-15 quedaron resueltas el 28/12/2026 en las [reglas ratificadas de ventas y caja](acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja). Las preguntas restantes son:

| ID | Por definir |
| --- | --- |
| P-03 | Consolidar inventario de hardware y validar salud del disco, subida, estabilidad y rendimiento bajo las cargas previstas. |
| P-04 | Separación entre desarrollo, pruebas y producción y validación de permisos y capacidad de cada entorno. |
| P-05 | Automatización, frecuencia, cifrado, copia externa, ensayo de restauración y plan de recuperación. |
| P-06 | Dominio, Cloudflare Tunnel permanente, responsable y mecanismo de arranque y recuperación. El túnel temporal es el documentado actualmente. |
| P-07 | UPS y procedimientos ante cortes de electricidad o Internet. |
| P-08 | Identificación física y selección de lotes, costo de referencia para precios y consulta de costo histórico. La valorización y el destino del reingreso de devoluciones están definidos. |
| P-09 | Reglas de deduplicación, asociación de códigos, diferenciación de variantes, reposiciones y eventual formato de importación Excel o CSV. |
| P-10 | Conversiones caja/unidad, kg/g y m/cm, redondeo y tratamiento de presentaciones independientes. |
| P-11 | Filtros, exclusiones y autorización del ajuste porcentual masivo. |
| P-16 | Firmas, numeración, diferencias, recepción en tránsito y procedimiento manual de traslados hasta incorporar transferencias. |
| P-17 | Si se solicita offline, definir identificación, reservas, sincronización, conflictos, idempotencia, conciliación y pagos no acreditados. |
| P-18 | Criterios de aceptación de la demostración y condiciones operativas para una eventual salida comercial. El alcance definido en D-01 está aprobado. |
| P-19 | Alcance, tipo de referencia del dólar, fuente y frecuencia. |
| P-21 | Vigencias, acumulación, combos, permisos y etapa de las promociones. |
| P-22 | Documentos, reglas de pago e incorporación eventual de cuentas por pagar a proveedores. |
| P-23 | Versiones exactas del stack acordado, compatibilidad con antiX y transición desde PHP. |

## Trazabilidad de exclusiones

Estos antecedentes conservan sus IDs fuera de la planificación del MVP. No generan tareas, diseño, datos ni pruebas para las entregas previstas.

### Requerimientos históricos

| ID | Etapa y prioridad | Requerimiento histórico |
| --- | --- | --- |
| RF-FAC-01 | Posterior · Crítica | Un usuario habilitado solicita explícitamente la factura ARCA sobre una venta ya registrada. |
| RF-FAC-02 | Posterior · Crítica | Los estados pendiente, autorizada y rechazada coinciden con la respuesta fiscal persistida y se evitan duplicados. |
| RF-FAC-03 | Posterior · Crítica | Ante un timeout, consultar el estado antes de reintentar. La conciliación evita duplicar CAE o numeración. |
| RF-FAC-04 | Posterior · Crítica | Factura con información y QR requeridos, emitida como fiscal únicamente con autorización válida. |
| RF-FAC-06 | Posterior · Alta | Cuando corresponda, la nota de crédito se vincula al comprobante original, que se conserva con su auditoría. |
| RF-FAC-07 | Posterior · Alta | Consultar, seguir y reimprimir comprobantes con trazabilidad. Reimprimir no genera otra autorización fiscal. |

### Historias históricas

| ID | Historia | Criterio histórico | Referencias |
| --- | --- | --- | --- |
| HU-17 | Responsable fiscal: preparar homologación ARCA | Entorno autorizado y pruebas fiscales antes de emitir | RF-FAC-01, RF-FAC-02, RF-FAC-03 y RF-FAC-04 |
| HU-21 | Autorizado: emitir factura fiscal | Autorización válida, reintentos sin duplicar y nota de crédito | RF-FAC-01, RF-FAC-03, RF-FAC-06 y RF-FAC-07 |

### Preguntas reservadas

| ID | Por definir en una etapa independiente |
| --- | --- |
| P-01 | Condición fiscal, CUIT, comprobantes, certificados, puntos de venta y homologación ARCA con el contador. |
| P-02 | Consulta de estado ante timeout, rechazo o reintento, prevención de CAE duplicados, conciliación y protocolo de nota de crédito. |
| P-20 | Pantallas, estados y acciones de facturación para perfiles autorizados en la etapa fiscal. |
