# Historias de usuario

Borrador trazable a la matriz. En las referencias se omite el prefijo RF por brevedad. La etapa y autorización finales se rigen por requerimientos y decisiones. Criterios verificables mínimos; completar casos de borde en el plan de pruebas.

| ID | Como / quiero / para | Aceptación | RF |
|---|---|---|---|
| HU-01 | Como empleado quiero ingresar con mi cuenta para operar de forma identificable. | Credenciales inválidas se rechazan; sesión y acciones tienen identidad. | USR-02/04 |
| HU-02 | Como administrador quiero controlar acceso y sucursal para proteger información. | API rechaza acción sin permiso; sucursal explícita; definir roles D-02/03. | USR-01/03/05, INV-09 |
| HU-03 | Como encargado quiero dar de alta una variante y sus códigos para evitar duplicados. | Código interno único; lector vincula código existente; baja lógica; campos y unidades validados. | PRO-01/02/03/05/06 |
| HU-04 | Como encargado quiero registrar productos rápidamente para reducir carga inicial. | Un escaneo por código/variante; cantidad y sede explícitas; código desconocido no crea venta ni duplicado automático. | PRO-06, INV-05/06 (importación a validar) |
| HU-05 | Como encargado quiero registrar compras y reposiciones para conocer existencias y costos históricos. | Entrada única con proveedor, fecha, cantidad, costo y referencia; no cambia históricos. | INV-01/02/07, COM-01 |
| HU-06 | Como administrador quiero consultar y ajustar stock para corregir diferencias. | Ajuste autorizado con motivo y antes/después; alerta por mínimo; total consolidado correcto. | INV-01/03/04/09 |
| HU-07 | Como vendedor quiero escanear en consulta de precio para responder sin alterar carrito. | Modal abierto muestra precio y disponibilidad; antes/después del carrito idénticos. | PRO-04, VEN-03 |
| HU-08 | Como vendedor quiero escanear o buscar para armar una venta. | Código reconocido añade variante; cantidades y total correctos; no se vende saldo inexistente. | VEN-01/02/10, INV-08 |
| HU-09 | Como vendedor quiero vender sin ficha innecesaria para atender rápido. | Consumidor final sin ficha salvo datos exigibles; se conserva vendedor y sucursal. | VEN-04/05 |
| HU-10 | Como cajero quiero cobrar por uno o varios medios para registrar el pago correctamente. | Total de pagos igual a total; reintento no duplica; venta, cobro y stock coherentes. | VEN-05/06, CAJ-01, RNF-07 |
| HU-11 | Como cajero quiero registrar movimientos y cerrar caja para conciliar el día. | Motivo, responsable, arqueo y diferencias según regla aprobada; cierre no se duplica. | CAJ-02/03/04 |
| HU-12 | Como autorizado quiero revertir venta completa para corregir errores o devoluciones. | Motivo, vínculo a original, reversión exacta de caja/stock; conservar historial. D-11 pendiente. | VEN-07/09, FAC-06 si fiscal |
| HU-13 | Como administrador quiero revisar actividad para identificar errores. | Filtro por sede/actor/fecha; registro histórico no editable por vendedor; panel ampliado sujeto a D-07/08. | USR-06/07, VEN-09 |
| HU-14 | Como administrador quiero ver resumen operativo para controlar sucursales. | Totales coinciden con ventas/cajas/stock; permisos correctos. | DAS-01/02/03 |
| HU-15 | Como responsable técnico quiero restaurar una copia para recuperar datos. | Restauración probada en entorno aislado; no se publican secretos. | RNF-03/04/05/06/12 |
| HU-16 | Como equipo quiero probar concurrencia y contingencia para operar con seguridad. | Dos ventas por última unidad: solo una confirma; procedimiento de caída y conciliación documentado. | INV-08, OFF-01, RNF-01/02/13 |
| HU-17 | Como responsable fiscal quiero preparar homologación para habilitar ARCA posteriormente. | Alcance y entorno de prueba autorizados; no CAE real en MVP sin habilitación. | FAC-01–08, D-01 |
| HU-18 | Como encargado quiero trasladar mercadería con remito para conciliar diferencias. | Envío, tránsito, recepción y diferencias trazables; posterior. | INV-10/11/12 |
| HU-19 | Como administrador quiero gestionar saldos de clientes/proveedores para conocer deuda. | Pagos parciales conservan historial y saldo conciliado; posterior. | CAJ-05/06, COM-02 |
| HU-20 | Como cajero quiero registrar operaciones ante caída para continuar luego. | Persistencia local, sincronización idempotente y conflictos visibles; posterior. | OFF-02/03/04 |
| HU-21 | Como autorizado quiero emitir comprobante fiscal para cumplir obligaciones. | Emisión manual autorizada, sin CAE duplicado, reimpresión y nota de crédito; condicionado a habilitación fiscal. | FAC-01–08 |

Funciones aún sin corte definitivo: PRI-02/03/04, DAS-05, VEN-08, lote/proveedor, comprobantes adjuntos, configuraciones. No se descartan; cerrar decisiones antes de asignar tareas de implementación.
