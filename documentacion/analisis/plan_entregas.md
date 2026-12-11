# Plan de entregas

Fase 0 aprobada y cerrada en Trello. Fase 1 activa. La demostración integrada del MVP `0.0.1` está prevista para el **02/01/2027**. Las ventanas del maestro 0.4 son orientativas. El equipo debe ratificar responsables y capacidad. Las condiciones para una salida comercial están en [acuerdos de alcance](acuerdos_alcance.md#condiciones-de-salida).

| Incremento | Ventana propuesta | Entrega | Criterio de salida |
|---|---|---|---|
| Base segura | 10–14 dic | Estructura, API, interfaz base, acceso, permisos, sucursales, configuraciones y auditoría inicial | Entorno reproducible, compatibilidad verificada, conexión de pruebas autorizada y separación efectiva por sede |
| Catálogo e inventario | 15–20 dic | Variantes, códigos, proveedores, lotes, existencias y precios | Reglas de lotes y unidades ratificadas, pruebas de duplicados, saldos y costos |
| Ventas y caja | 21–27 dic | Consulta, venta, cobros, cajas, devoluciones y comprobantes internos | Circuito transaccional, concurrencia y reintegros comprobados |
| Integración | 28 dic–2 ene | Auditoría simple y avanzada, adjuntos, panel, reportes, pruebas y demostración | Revisión del equipo, recorridos integrados, restauración ensayada y riesgos registrados |

## Preparación de la base segura

Trabajo previsto tras la autorización de cada cambio. El cierre documental da origen a esta secuencia de desarrollo.

1. Confirmar compatibilidad de runtime y dependencias y seleccionar el entorno aislado.
2. Preparar estructura modular, herramientas y compilación reproducible. El equipo puede empezar la interfaz base en paralelo tras disponer de esa estructura.
3. Preparar API y conexión de pruebas con cuenta autorizada, salud HTTP y de base de datos, y errores uniformes.
4. Aprobar el modelo de identidad y la línea base. Probar instalación limpia y actualización sobre una base aislada antes de autorizar cambios de esquema.
5. Implementar autenticación y sesiones. Después, usuarios, perfiles y auditoría de cambios administrativos.
6. Aplicar permisos y excepciones por acción del lado servidor.
7. Incorporar sucursales, asignaciones, selector de sede activa y configuraciones generales y por sede.
8. Integrar navegación según permisos, estados de carga y error, pruebas y documentación de cada funcionalidad.

## Decisiones por incremento

| Antes de | Validación requerida |
|---|---|
| Base segura | P-04 y P-23. Entorno aislado, compatibilidad, estructura, identidad, sesiones, permisos y modelo de sedes. |
| Cambio de esquema | Reconciliar `_migraciones`, verificar restauración, definir línea base y obtener autorización explícita. |
| Catálogo e inventario | P-08 a P-11. Lotes físicos, costo de referencia, códigos, conversiones, filtros y aprobación de precios. |
| Ventas y caja | P-12 a P-15. Asignación, arqueo, cambio de sede, reintegros, estado de mercadería y comprobante interno. Precisar descuentos de venta frente a promociones posteriores. |
| Demostración | P-03, P-05, P-06, P-07 y P-18. Capacidad, recuperación, túnel, contingencia y criterios de aceptación. P-19 aplica si se aprueba la cotización informativa. |

La ruta crítica pasa por los contratos de seguridad, identidad, catálogo y stock, ventas y caja e integración. Reservar margen para pruebas y feriados y acordar disponibilidad de desarrollador, revisor y personal para carga piloto. La carga del catálogo completo es un trabajo operativo del cliente. Los demás límites están en [acuerdos de alcance](acuerdos_alcance.md#exclusiones-del-mvp).
