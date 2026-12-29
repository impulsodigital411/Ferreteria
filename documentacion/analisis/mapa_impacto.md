# Mapa de impacto

Agilizar el mostrador y controlar la mercadería, el dinero y la responsabilidad operativa de las sucursales. Las evidencias se comprobarán con las [pruebas previstas](../sistema/plan_pruebas.md) y los [criterios de la matriz](requerimientos.md).

| Actor | Cambio buscado | Entregable | Evidencia de éxito |
| --- | --- | --- | --- |
| Vendedor | Atender sin búsquedas repetitivas | Lector, buscador, consulta separada, carrito y cobro autorizado | El lector reconoce el código, la consulta conserva el carrito y el total de venta es correcto. RF-PRO-03/04 y RF-VEN-01/02/03/06. |
| Depósito | Registrar mercadería una sola vez | Alta manual, códigos, proveedores, lotes, stock por sede | Reintento no duplica ingreso. Saldo por lote concilia. RF-PRO-01/05/06, RF-INV-01/02/03/07, RF-COM-01 |
| Encargado | Controlar disponibilidad y cajas | Consulta entre sedes, cajas independientes, anulaciones y devoluciones | No hay sobreventa ni reintegro doble. Cierre conciliable. RF-INV-08/09, RF-CAJ-01–04, RF-VEN-07/08 |
| Administrador | Controlar operaciones y acceso | Perfiles, sucursales, precios, auditoría simple y avanzada, adjuntos | Rechazo en API sin permiso. Histórico reproducible. Precio de sede correcto. RF-USR-01–09, RF-PRI-01–03, RF-DAS-01–03 |
| Cliente del local | Recibir atención y correcciones confiables | Venta, comprobante interno y devolución parcial o total. | Importe original preservado y devolución trazable. RF-VEN-01, RF-VEN-06 a RF-VEN-09, D-11 y RF-FAC-05. |
| Equipo técnico | Mantener disponibilidad e integridad | Salud, backups, restauración, pruebas, despliegue reversible | Recuperación ensayada y prueba concurrente. Sin secretos. RNF-01–13, RF-OFF-01 |

## Indicadores por validar

- Tiempo p95 de búsqueda y consulta, rechazos por saldo insuficiente, diferencias de arqueo, cobertura de códigos y tiempo de recuperación. Registrar la línea de base durante el piloto.
- Priorizar identidad, permisos, ámbito de sede e integridad de inventario, caja y devoluciones. Los proveedores se consultan por historial de ingresos. Los reportes son operativos.
- El procedimiento de contingencia es manual: registro posterior y conciliación autorizada sin duplicidades, sin venta offline. Las reglas de ventas y caja están ratificadas. El alcance de cámara, la validación del comprobante impreso en hardware real y la cotización informativa siguen por validar. Las demás exclusiones están en [acuerdos de alcance](acuerdos_alcance.md#exclusiones-del-mvp).
