# Plan de pruebas y aceptación

Plan preliminar; ejecutar en entorno aislado con datos de prueba y autorización. Registrar resultado real, fecha, evidencia y responsable en tarjeta; no duplicar informes.

| Caso | Verificación | Aceptación |
|---|---|---|
| Acceso | Credenciales inválidas, usuario sin permiso, URL/API directa, otra sede | Acceso denegado sin filtrar datos ni costos |
| Catálogo | Escanear código registrado/desconocido, alta repetida, variantes, caja/unidad | No duplica variante ni vende código ambiguo; conversión aprobada |
| Stock | Entrada repetida, ajuste, dos ventas por última unidad | Saldo consistente, solo una confirmación, historial trazable |
| Consulta | Venta abierta, abrir modal, escanear, cerrar | Carrito y total no cambian; vuelve al modo venta |
| Venta | Cantidades decimales, pago mixto, reintento, error intermedio | Totales exactos, atomicidad e idempotencia |
| Caja | Cambio de PC, cierre, diferencia, reversión total | Responsable correcto, no duplica cierre, conciliación aprobada |
| Históricos | Cambiar precio/costo y consultar ventas viejas | Importes anteriores inmutables |
| Rendimiento | 20.000+ productos, 12–14 usuarios, volumen diario estimado | Umbrales aprobados antes de medir; sin sobreventa ni errores |
| Dispositivos | Lector USB, impresora real, PC/celular | Lectura rápida y comprobante legible; cámara según alcance |
| Infraestructura | Salud MariaDB, HTTPS, reinicio, backup y restauración aislada | Conexión efectiva y recuperación comprobada, sin secretos expuestos |
| Contingencia | Caída de Internet/servidor y carga posterior | Protocolo manual sin duplicados; no prometer offline en MVP |
| Fiscal | Preparación/homologación y posterior CAE, timeout, nota crédito | Sin emisión real no autorizada; salida comercial bloqueada si no hay circuito válido |

**Definición de terminado:** criterio funcional probado, revisión de diff, documentación vigente, sin regresiones detectadas y aprobación del responsable. Para fase 0 se valida coherencia documental, no se reportan pruebas de módulos inexistentes.
