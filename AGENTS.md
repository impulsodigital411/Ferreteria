# Instrucciones para agentes — MyA – La Ferretera

## Entrada de trabajo

- Fase 0 aprobada y cerrada en Trello. Fase 1 activa. Leer la sección técnica de la tarjeta, [README.md](README.md) y los documentos pertinentes. Confirmar rama, estado de Git, relación con `origin/main`, rutas y dependencias. Trabajar en una rama por cambio cuando se autorice.
- Aplicar los [acuerdos aprobados](documentacion/analisis/acuerdos_alcance.md). Si falta una decisión funcional, técnica o de seguridad, detener la parte dependiente y registrar el bloqueo. No convertir propuestas en reglas definitivas.
- El MVP incluye comprobantes internos de venta. Todo trabajo de ARCA y facturación electrónica, incluida preparación, configuración, integración, homologación y pruebas, queda fuera del MVP.

## Nombres y código

- Usar nombres propios, descriptivos y en español. Excluir nombres, números e IDs de tareas o fases de archivos, carpetas, clases, funciones y mensajes de commit. La numeración de tareas pertenece al tablero. Respetar los nombres técnicos obligatorios, como `package.json`, `tsconfig.json` y `AGENTS.md`.
- Separar por funcionalidad y responsabilidad dentro del [monolito modular](documentacion/sistema/arquitectura.md) acordado. Validar versiones y compatibilidad antes de instalar o desplegar.
- Conservar `index.php`, `servidor-router.php`, `api/health.php`, `infraestructura/conexion_base.php`, `VERSION`, `database/schema.sql` y `database/migraciones/` hasta una transición autorizada. Los IDs de migraciones siguen su historial. Las migraciones aplicadas son inmutables.

## Integridad y seguridad

- Validar permisos y sucursal del lado servidor. Proteger operaciones concurrentes mediante transacciones e idempotencia. Conservar históricos de ventas, cobros y movimientos y corregirlos con reversiones trazables. Usar datos de prueba en un entorno aislado.
- Mantener secretos fuera de Git y Trello, aplicar permisos mínimos y evitar el acceso HTTP a datos internos. `sudo` y las cuentas administrativas se reservan para operaciones explícitamente autorizadas. La aplicación usa su cuenta habitual.
- Obtener autorización antes de instalar dependencias, modificar conexiones o infraestructura, aplicar migraciones compartidas o desplegar.

## Acceso al servidor y migraciones

- Conectarse a `dogoantix` como `dogo` con la clave SSH dedicada existente, guardada fuera del repositorio. Verificar la identidad del servidor con la huella conocida. Introducir la frase de paso y la contraseña de `sudo` únicamente en la terminal interactiva cuando se soliciten.
- Reservar `sudo` y el usuario `root` de MariaDB por socket para intervenciones autorizadas. Mantener la cuenta habitual de la aplicación y conservar las credenciales y permisos existentes. El procedimiento está en [infraestructura](documentacion/sistema/infraestructura.md#mariadb-y-acceso-de-desarrolladores).
- Antes de aplicar una migración compartida, confirmar el destino, el inventario y `_migraciones`. Generar un respaldo privado fuera de Git y comprobar su restauración en un entorno aislado. Ensayar el incremento sobre la copia y detener la intervención ante un fallo o una discrepancia.
- Ejecutar únicamente el SQL incremental autorizado, con un solo ejecutor y sin `--force`. Verificar la estructura y el historial, registrar el nombre exacto una sola vez tras validar el DDL y comprobar la conexión habitual. Ante un fallo de DDL, identificar qué quedó aplicado antes de reintentar o recuperar. Conservar las migraciones y los registros históricos.

## Documentación

- Organizar análisis, alcance, requerimientos e historias en `documentacion/analisis/`. Mantener arquitectura, datos, infraestructura, pruebas y documentación de funcionalidades en `documentacion/sistema/`. El [índice](README.md#índice-documental) está en el README.
- Documentar cada funcionalidad implementada en su documento vigente. Registrar ubicación, responsabilidades, funcionamiento, dependencias, configuración sin secretos y pruebas reales con resultado y referencia de evidencia.
- Reemplazar el texto obsoleto en el documento dueño. Evitar copias, archivos vacíos y documentos por tarjeta. Mantener IDs y distinguir acuerdos, propuestas y pendientes. Actualizar enlaces e índice al mover o incorporar documentos. Git conserva el historial.

## Cierre

- Revisar diff, rutas, enlaces, nombres y criterios de la tarjeta. Informar archivos, resultado, pruebas ejecutadas y bloqueos. Marcar las pruebas no ejecutadas como previstas.
- Conservar cambios ajenos. Commit, merge, push, despliegue y cambios remotos requieren autorización. El desarrollador revisa antes de mover una tarjeta a Terminadas.
