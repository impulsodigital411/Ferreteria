# Roadmap del MVP

**Plan propuesto al 07/12/2026.** Hito objetivo: 02/01/2027 (presentación, pendiente de ratificación D-01). Fechas orientativas, no compromiso. Disponibilidad del equipo, hardware, carga inicial y decisiones deben validarse. Solo fase activa visible en Trello.

| Fase | Ventana tentativa | Resultado | Puerta de salida |
|---|---|---|---|
| 0. Documentación | 7–10 dic | Requisitos, mapas, historias, arquitectura, datos y plan de pruebas aprobados | Decisiones críticas cerradas, responsables y estimación aprobados |
| 1. Base segura | 11–14 dic | Estructura definitiva, transición controlada a Node/TS, conexión MariaDB, autenticación, roles y sucursales | Entorno de prueba funcional, permisos backend, rollback y conexión verificados |
| 2. Catálogo e inventario | 15–20 dic | Alta rápida, lector, entradas, consulta y stock por sede | Pruebas de códigos, saldos, costos históricos y carga inicial piloto |
| 3. Ventas y caja | 21–27 dic | Flujo venta, consulta modal, pago mixto, cierre y reversión autorizada | Venta completa transaccional y conciliación; sin duplicaciones |
| 4. Integración y validación | 28 dic–2 ene | Panel básico, pruebas integrales, respaldo/restauración y demostración | Aceptación del equipo y cliente; no comercial sin circuito fiscal válido |

**Ruta crítica:** alcance/stack/permisos/costos → esquema → catálogo y stock → venta/cobro → pruebas integradas. En paralelo: infraestructura, preparación fiscal autorizada, carga inicial por personal asignado y pruebas de dispositivos. No construir funcionalidades dependientes de reglas sin cerrar.

**Capacidad:** antes de comprometer fechas, cada responsable estima historias y disponibilidad efectiva (incluidos feriados), y se reserva margen para pruebas. Si no alcanza, reducir funcionalidades opcionales o presentar un piloto; no sacrificar integridad, seguridad o respaldo. La carga de 20.000 variantes no es un plazo garantizado de desarrollo.

**Fuera del corte inicial confirmado previamente:** transferencias completas, offline automático, cuentas corrientes y devolución parcial. Lotes físicos, rendimiento de proveedores, adjuntos, precios por sede, promociones y auditoría avanzada requieren decisión. No confundir trazabilidad mínima con módulo de auditoría comercial.

**Fiscal:** alcance anterior pedía ARCA antes de ventas reales. La propuesta posterior separa presentación sin emisión, preparación de integración y salida fiscal real. Ratificar con contador y cliente. Si se presenta sin ARCA, usar entorno de prueba/no fiscal; operación comercial solo con circuito fiscal válido aprobado y pruebas de salida.

**Versionado:** `VERSION` actual 0.0.03 pertenece al puente anterior. No resetearlo sin acuerdo; propuesta 0.0.1 para primer MVP. Versiones documentales independientes.
