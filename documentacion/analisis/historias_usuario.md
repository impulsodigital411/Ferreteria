# Historias de usuario

Historias del maestro 0.4, vinculadas a la [matriz](requerimientos.md) y a los [acuerdos aprobados](acuerdos_alcance.md). Las referencias PRO, INV, VEN, CAJ, FAC, USR, PRI, DAS, COM y OFF usan el prefijo RF de la matriz. Las historias condicionales requieren aprobación de alcance. [HU-17 y HU-21](requerimientos.md#historias-históricas) se conservan como antecedentes fuera del MVP.

| ID y corte | Actor y objetivo | Criterio de aceptación previsto | Referencias |
| --- | --- | --- | --- |
| HU-01 · Base segura | Empleado: ingresar con cuenta propia para operar identificado | Credencial inválida rechazada. Cierre invalida sesión. Identidad por operación | USR-02/04, RNF-04 |
| HU-02 · Base segura | Administrador: configurar perfiles y permisos para proteger acciones | Administrador completo. Vendedor, Encargado y Depósito configurables. Permiso individual. API deniega acceso no concedido y oculta costos | USR-01/05, D-02 |
| HU-03 · Catálogo e inventario | Depósito: registrar variante y códigos para evitar duplicados | Código interno único. Códigos externos no ambiguos. Baja lógica sin afectar histórico | PRO-01–03/05 |
| HU-04 · Catálogo e inventario | Depósito: cargar catálogo manualmente para iniciar rápido | Escanear ejemplar, elegir variante, cargar cantidad y sede. No duplicar producto existente | PRO-06, D-15 |
| HU-05 · Catálogo e inventario | Depósito: registrar ingreso de proveedor para conocer lote y costo | Cada ingreso registra lote, proveedor, fecha, sede, cantidad y costo real. Reintentar conserva un solo ingreso y movimiento de stock. | INV-01/02/07, COM-01 |
| HU-06 · Catálogo e inventario | Encargado: controlar y ajustar existencias para corregir diferencias | Motivo y actor obligatorios. Saldo por lote/sede y consolidado concilian. Alerta por mínimo | INV-01/03/04/09 |
| HU-07 · Catálogo e inventario | Vendedor: consultar precio sin alterar la venta en curso | Abrir modal, escanear y cerrar deja carrito idéntico. Muestra precio de sede y stock autorizado | PRO-04, VEN-03, D-04 |
| HU-08 · Ventas y caja | Vendedor: armar venta con lector para agilizar atención | Código conocido agrega variante. El servidor valida cantidades, precio, stock y total. Los descuentos y recargos simples sobre el total exigen `ventas.ajustar_total` y no se acumulan. | VEN-01/02, INV-08 |
| HU-09 · Ventas y caja | Vendedor: atender consumidor sin ficha obligatoria | Venta simple sin ficha obligatoria. Responsable y sede registrados. Comprobante interno. | VEN-04/05, D-01 |
| HU-10 · Ventas y caja | Autorizado: cobrar por uno o varios medios | Suma de pagos igual al total. Venta, stock, asignación de lotes y caja atómicos. Reintento no duplica | VEN-05/06, CAJ-01, RNF-07 |
| HU-11 · Ventas y caja | Encargado: gestionar y cerrar una caja para conciliar | Varias cajas independientes y varios puestos autorizados por caja. Apertura, movimientos y cierre manuales autorizados. Arqueo por medio con diferencia y motivo. Una sola apertura vigente y una caja cerrada no se reabre. | CAJ-01–04 |
| HU-12 · Ventas y caja | Autorizado: anular o devolver total/parcial para corregir | Autorización previa a la ejecución, motivo y original vinculados; no se exige ticket físico si la operación es identificable. Límite acumulado por línea/lote, reintegro por medios originales sin operaciones bancarias automáticas. Conserva costo y lote; solo reingresa stock apto e identificado y el resto queda fuera con motivo. No borra histórico ni duplica reintegros. | VEN-07/08/09, D-11 |
| HU-13 · Ventas e integración | Administrador: revisar detalle de actividad | Filtrar por sede, actor, fecha y tipo. Consultar compra, venta, devolución y adjunto con autorización y sin exponer secretos. | USR-06/07/09, VEN-09, D-07/08 |
| HU-14 · Integración | Administrador: ver auditoría simple para supervisión rápida | Datos globales y por sede coinciden con movimientos. Acceso a avanzada. Sin métricas comerciales avanzadas | DAS-01–03, USR-08, D-07 |
| HU-15 · Integración | Técnico: restaurar respaldo para recuperar datos | Restauración aislada verificada y procedimiento reproducible. Copia externa protegida | RNF-03/05/06/12 |
| HU-16 · Integración | Equipo: verificar concurrencia y fallos | Una sola venta de última unidad. Fallo intermedio revierte todo. Caída no confirma operación ficticia | INV-08, RNF-01/02/07/13 |
| HU-18 · Posterior | Encargado: trasladar mercadería con remito | Envío, tránsito, recepción y diferencias trazables | INV-10–12 |
| HU-19 · Posterior | Administrador: gestionar cuentas corrientes | Saldos y pagos conciliados, sujeto a contratación | CAJ-05/06, COM-02 (deuda) |
| HU-20 · Posterior condicional | Vendedor: operar sin Internet | Sincronización idempotente y conflictos resueltos. Solo si se aprueba | OFF-02–04 |
| HU-22 · Base segura | Empleado: cambiar sede autorizada para trabajar en distintas sucursales | Sede activa visible y cambio solo entre sedes asignadas. La API rechaza una sede ajena. El cambio se bloquea si el usuario es responsable de una caja abierta o tiene una operación pendiente. | USR-03, INV-09, D-03/13 |
| HU-23 · Catálogo e inventario | Administrador: gestionar precios y márgenes | Precio general con excepción por sede. Ajuste masivo con vista previa y auditoría. Ventas anteriores intactas | PRI-01–03, D-05/06 |
| HU-24 · Catálogo e inventario | Encargado: consultar proveedores e historial | Datos y compras filtrables por sede. Adjuntos opcionales protegidos | COM-01/02 (historial), D-08/10 |
| HU-25 · Ventas y caja | Vendedor: asignar lotes a venta sin alterar el precio vigente | Costo del lote real registrado. Una venta puede consumir varios lotes. Sin atribución ficticia | INV-07/08, VEN-01, D-09 |
| HU-26 · Ventas e integración | Autorizado: consultar comprobante de pago o compra | Imagen comprimida y opcional, vinculada a su compra o pago. Solo se consulta con permiso. Presentación de la vista por validar. | D-08, COM-01, USR-09 |
| HU-27 · Base segura | Administrador: administrar configuraciones y sedes | Administrar sedes y configuraciones de ámbito general y local con permiso. Registrar el cambio en auditoría. | D-03/13. USR-01/03/06, INV-09 |
| HU-28 · Catálogo e inventario | Depósito: manejar presentaciones y fracciones | Código y conversión inequívocos según P-10. Saldo y venta en unidad base exacta | PRO-05, P-09/10 |
| HU-29 · Integración | Encargado: recuperar operación tras interrupción | Procedimiento manual escrito, conciliación y ausencia de doble carga. Sin venta offline del sistema | OFF-01, RNF-07/12 |
| HU-30 · Posterior condicional | Depósito: importar productos o reposiciones | Formato acordado, vista previa, detección de duplicados y operación idempotente | INV-05/06, D-15 |
| HU-31 · Ventas y caja | Vendedor: entregar comprobante interno de venta | Comprobante interno no fiscal con identificador único y datos históricos vinculados a la venta, importes y sede originales. Consultarlo o reimprimirlo no duplica la venta ni operaciones. Impresión desde el navegador con ancho configurable de 58 u 80 mm. | FAC-05/08, RNF-11, D-01 |
| HU-32 · Posterior | Comercial: gestionar promociones y combos | Vigencias, permisos y reglas acordadas, fuera del MVP. Los descuentos y recargos simples de venta ya están delimitados y no se acumulan. | PRI-04, P-21 |
| HU-33 · Pendiente | Administrador: consultar cotización informativa | Solo si se aprueba alcance. Tipo, fecha, fuente y actualización visibles | DAS-05, P-19 |
| HU-34 · Propuesta condicional | Vendedor: escanear códigos con cámara móvil | Solo si se aprueba: cámara compatible vía HTTPS, lectura correcta y alternativa manual. | VEN-10, RNF-11 |

Los casos de prueba se mantienen en el [plan de pruebas](../sistema/plan_pruebas.md). Sus criterios son resultados esperados.
