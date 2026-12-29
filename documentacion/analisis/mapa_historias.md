# Mapa de historias

El MVP es un corte integrado de los incrementos. Los incrementos organizan el trabajo y la verificación de cada módulo. Ver [historias de usuario](historias_usuario.md) y [plan de entregas](plan_entregas.md).

| Incremento | Acceder y configurar | Preparar catálogo | Recibir y controlar | Vender y cobrar | Supervisar |
|---|---|---|---|---|---|
| Base segura | HU-01, HU-02, HU-22 y HU-27 | Contratos y estructura | Ámbito de sede | Contratos de seguridad | Eventos base y preparación de HU-15 y HU-16 |
| Catálogo e inventario | Permisos efectivos | HU-03, HU-04, HU-23 y HU-28 | HU-05, HU-06 y HU-24 | HU-07 | Alertas operativas |
| Ventas y caja | Sede y caja activas | Precio vigente | Asignación de lotes | HU-08 a HU-12, HU-25 y HU-31 | HU-13 y HU-26 |
| Integración | Pruebas de acceso | Carga piloto | Concurrencia | Circuito completo y devoluciones | HU-14 a HU-16, HU-29 y auditoría completa |
| Posterior o condicional | Configuraciones adicionales aprobadas | HU-30 | HU-18 | HU-19, HU-20 y HU-32 | Según alcance acordado |

## Flujo de mostrador

1. Ingresar con cuenta propia y elegir una sucursal autorizada. Para cobrar se requiere caja abierta de la sede.
2. Buscar o escanear una variante. La consulta de precio y disponibilidad conserva el carrito al cerrarse.
3. Confirmar cantidad y precio vigente, y asignar el lote real antes de descontar stock.
4. Confirmar el cobro con los medios elegidos. El servidor coordina venta, salida de inventario, pagos y caja en una transacción. El comprobante interno queda vinculado a la venta.
5. Revisar el historial. Una anulación o devolución autorizada conserva el registro original y agrega las reversiones vinculadas.
6. Arqueo manual por medio de pago, con motivo si existe diferencia. Cerrar la caja manualmente con permiso; una caja cerrada no se reabre. Consultar la actividad por sucursal.

El procedimiento manual de contingencia forma parte del corte: ante una interrupción se registra manualmente y se concilia con autorización posterior sin duplicidades, sin venta offline. HU-33 y HU-34 conservan alcance pendiente. Las reglas de lotes, fracciones, cajas, reintegros y comprobante interno están ratificadas; quedan pendientes su implementación y la validación de la impresión con hardware real.
