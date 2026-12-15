# Auditoría transversal

`aplicacion/servidor/src/servicios/auditoria.ts` registra eventos de negocio en `eventos_auditoria` para D-07. Recibe la consulta de una transacción activa, el contexto de la operación autorizada y un descriptor tipado. El servicio de cambios de permisos lo usa para confirmar la mutación y su evento en un solo commit de MariaDB. Si el evento falla, la transacción revierte la mutación.

## Datos registrados

| Dato | Origen |
|---|---|
| Usuario y sucursal | Sesión y alcance verificados por el backend. La sucursal es `NULL` para cambios de alcance global. |
| Fecha UTC | Valor predeterminado de `ocurrido_en` en MariaDB. |
| Acción, entidad y referencia | Clave del catálogo, entidad admitida y su ID decimal. |
| ID de solicitud | UUID generado por Fastify y conservado en `detalle`. |
| Cambio de permiso | Clave del permiso y efectos anterior y posterior. `null` representa la ausencia de una regla explícita. |

El escritor construye el JSON desde campos admitidos y omite cuerpos de solicitudes, credenciales, tokens, hashes y texto libre. Los disparadores existentes protegen las filas frente a edición y borrado. Los cambios repetidos con el mismo efecto conservan un solo evento por transición efectiva. [Registro de eventos en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude).

## Uso por otros módulos

Ejecutar la mutación con el `consultar` provisto por `servidor.permisos.ejecutar`. Dentro de esa transacción, esperar `registrarEventoAuditoria(consultar, contexto, evento)` antes de devolver el resultado. El `contexto` identifica al actor y la sucursal autorizados. Una operación nueva que necesite datos adicionales define su lista de campos admitidos en el escritor.

Los errores HTTP conservan su trazabilidad técnica con el ID de solicitud. Las vistas simple y avanzada, su filtrado y los adjuntos se incorporarán en las funcionalidades de consulta de auditoría. La [matriz aprobada](permisos.md#matriz-inicial-aprobada) distingue la vista y el alcance global. Los costos y las ganancias requerirán sus permisos expresos también en esas vistas.

## Pruebas locales

En MariaDB 10.4.32 aislada se comprobó la persistencia del actor, la sucursal, la fecha y la referencia, el descarte de detalles libres y la denegación de escrituras de auditoría fuera de una transacción. Se retiró el permiso de inserción de eventos de la cuenta ficticia y se verificó que el cambio de permiso se revirtió. Los disparadores rechazaron la edición y el borrado de un evento existente. [Ejecución de la suite](permisos.md#pruebas-locales).
