# Plan de entregas

Fase 0 aprobada y cerrada en Trello. Fase 1 activa. La demostración integrada del MVP `0.0.1` está prevista para el **02/01/2027**. Las ventanas del maestro 0.4 son orientativas. El equipo debe ratificar responsables y capacidad. Las condiciones para una salida comercial están en [acuerdos de alcance](acuerdos_alcance.md#condiciones-de-salida).

| Incremento | Ventana propuesta | Entrega | Criterio de salida |
|---|---|---|---|
| Base segura | 10–14 dic | Base de datos inicial y migración como prioridad. Después, estructura, API, acceso, permisos, sucursales, configuraciones, auditoría inicial e interfaz base | Esquema probado en entorno aislado, compatibilidad verificada y separación efectiva por sede |
| Catálogo e inventario | 15–20 dic | Variantes, códigos, proveedores, lotes, existencias y precios | Reglas de lotes y unidades ratificadas, pruebas de duplicados, saldos y costos |
| Ventas y caja | 21–27 dic | Consulta, venta, cobros, cajas, devoluciones y comprobantes internos | Circuito transaccional, concurrencia y reintegros comprobados |
| Integración | 28 dic–2 ene | Auditoría simple y avanzada, adjuntos, panel, reportes, pruebas y demostración | Revisión del equipo, recorridos integrados, restauración ensayada y riesgos registrados |

## Preparación de la base segura

Trabajo previsto tras la autorización de cada cambio. El cierre documental da origen a esta secuencia de desarrollo.

1. Revisar el [esquema inicial y el historial de migraciones](../sistema/base_datos.md) con MariaDB en un entorno aislado autorizado. Validar instalación limpia y actualización antes de un cambio compartido.
2. Cerrar las decisiones SQL de identidad y acordar la línea base de despliegue. La aplicación a una base compartida requiere respaldo, restauración y autorización independiente.
3. Confirmar compatibilidad de runtime y dependencias. Preparar estructura modular, herramientas y compilación reproducible. La interfaz base puede empezar en paralelo después de disponer de esa estructura y contar con autorización.
4. Preparar API y conexión de pruebas con cuenta autorizada, salud HTTP y de base de datos y errores uniformes.
5. Implementar autenticación y sesiones. Después, usuarios, perfiles y auditoría de cambios administrativos.
6. Aplicar permisos y excepciones por acción del lado servidor.
7. Incorporar sucursales, asignaciones, selector de sede activa y configuraciones generales y por sede.
8. Integrar navegación según permisos, estados de carga y error, pruebas y documentación de cada funcionalidad.

## Decisiones por incremento

| Antes de | Validación requerida |
|---|---|
| Base segura | P-04 y P-23. Entorno aislado y después compatibilidad del runtime. Resolver identidad, sesiones, permisos y modelo de sedes antes de sus contratos dependientes. |
| Cambio de esquema | Reconciliar `_migraciones`, verificar restauración, definir línea base y obtener autorización explícita. |
| Catálogo e inventario | P-08 a P-11. Lotes físicos, costo de referencia, códigos, conversiones, filtros y aprobación de precios. |
| Ventas y caja | Reglas P-12 a P-15 ratificadas en [acuerdos de alcance](acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja). Queda validar la impresión del comprobante con hardware real y redactar el procedimiento manual de contingencia. |
| Demostración | P-03, P-05, P-06, P-07 y P-18. Capacidad, recuperación, túnel, contingencia y criterios de aceptación. P-19 aplica si se aprueba la cotización informativa. |

La ruta crítica pasa por los contratos de seguridad, identidad, catálogo y stock, ventas y caja e integración. Reservar margen para pruebas y feriados y acordar disponibilidad de desarrollador, revisor y personal para carga piloto. La carga del catálogo completo es un trabajo operativo del cliente. Los demás límites están en [acuerdos de alcance](acuerdos_alcance.md#exclusiones-del-mvp).
