# Instrucciones para agentes — MyA – La Ferretera

## Alcance y verificación

- Leer solo los archivos relacionados con la tarea. Consultar Git y Trello cuando ayuden a comprobar el estado, el alcance o la aceptación. Comprobar servidor y base de datos solo si la tarea lo requiere y está autorizado. Evitar repetir verificaciones.
- Aplicar los [acuerdos aprobados](documentacion/analisis/acuerdos_alcance.md). Ante una decisión pendiente, detener la parte que depende de ella y registrar el bloqueo. El MVP incluye comprobantes internos y excluye ARCA y facturación electrónica.
- Ejecutar pruebas proporcionales a los cambios con datos aislados cuando corresponda. Revisar el diff y los enlaces afectados. Informar cambios, pruebas ejecutadas y bloqueos.

## Arquitectura y seguridad

- Separar funcionalidades y responsabilidades dentro del [monolito modular](documentacion/sistema/arquitectura.md). Usar nombres descriptivos en español sin nombres, números ni IDs de tareas o fases en código, archivos o commits. Respetar los nombres técnicos obligatorios.
- Validar permisos y sucursal en el servidor. Usar transacciones e idempotencia en operaciones concurrentes. Conservar históricos de ventas, cobros y movimientos mediante reversiones trazables.
- Mantener secretos fuera de Git y Trello, aplicar privilegios mínimos y proteger los datos internos del acceso público. La aplicación usa su cuenta habitual.

## Infraestructura y migraciones

- Para acceder a `dogoantix`, usar `dogo` con la clave SSH dedicada fuera del repositorio y verificar la huella del servidor. Introducir credenciales solo en la terminal interactiva. Reservar `sudo` y `root` de MariaDB por socket para intervenciones autorizadas. [Procedimiento de acceso](documentacion/sistema/infraestructura.md#mariadb-y-acceso-de-desarrolladores).
- Conservar el puente PHP, `VERSION` y las migraciones aplicadas. Mantener `database/schema.sql` alineado con el historial. Validar compatibilidad y obtener autorización antes de instalar dependencias, cambiar conexiones o infraestructura, migrar una base compartida o desplegar.
- Antes de una migración compartida, confirmar destino, tablas y `_migraciones`. Hacer un respaldo privado fuera de Git, verificar su restauración y ensayar el incremento en una copia aislada. Ejecutar solo el incremento autorizado con un ejecutor y sin `--force`. Si falla, revisar qué quedó aplicado antes de reintentar. Tras validar estructura e historial, registrar el nombre exacto una sola vez y comprobar la conexión habitual.

## Documentación y colaboración

- Mantener análisis en `documentacion/analisis/` y documentación técnica en `documentacion/sistema/`. Actualizar el documento vigente y el [índice](README.md#índice-documental) cuando corresponda. Evitar duplicados y distinguir acuerdos de propuestas y pendientes.
- Documentar cada funcionalidad implementada con ubicación, responsabilidades, funcionamiento, dependencias, configuración sin secretos y evidencia de las pruebas.
- Conservar los cambios ajenos. Crear ramas, hacer commits, merge, push o cambios remotos solo con autorización. El desarrollador revisa antes de cerrar una tarjeta.
