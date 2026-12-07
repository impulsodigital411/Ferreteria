# Arquitectura y estructura

Estado: propuesta para revisión, no implementación. TypeScript y Node.js elegidos según comunicación del usuario; MariaDB existente. React, Vite, Tailwind y shadcn/ui figuran en el repositorio previo como frontend objetivo, pero falta confirmar acuerdo final y framework backend/versiones. No imponer MVC.

## Diseño recomendado
Aplicación web modular, una API central y MariaDB; separar interfaz, reglas de negocio y acceso a datos por funcionalidad. Evitar microservicios, múltiples bases o capas genéricas sin necesidad. El servidor actual PHP/8082 permanece hasta probar su reemplazo; conservar URL, salud, secretos y script de arranque o migrarlos con plan de reversión.

```text
aplicacion/           # propuesta, crear solo al implementar
  servidor/           # API, reglas y persistencia por módulo
  interfaz/           # pantallas y componentes por módulo
  compartido/         # contratos reutilizables si son necesarios
infraestructura/     # configuración y conexiones
database/            # ruta existente; migraciones según contrato
documentacion/      # Markdown vigente
```
Las rutas existentes `api/health.php`, `index.php`, `servidor-router.php`, `VERSION` y `database/schema.sql` no se renombran en fase documental. Las rutas propuestas no existen aún. El equipo aprobará estructura final y nombres obligatorios de herramientas.

## Contratos críticos
- Identidad y permisos verificados en API; sucursal explícita, secretos en entorno privado. No enviar costos a usuarios sin autorización.
- Venta, cobro y movimiento de stock coherentes en transacción, bloqueo/actualización condicional de saldos y clave de idempotencia; sin borrado físico de históricos.
- Códigos externos únicos por identificador válido; unidades y presentación distinguibles. Escaneo modal no altera carrito.
- Validar tipos de dinero/cantidades decimales; reglas de costo, lotes y precios por sede antes de cerrar esquema.
- Migraciones versionadas e inmutables una vez aplicadas; entorno aislado de pruebas; respaldo y rollback antes de desplegar. No exponer documentación ni SQL.

Pendiente: framework/versiones, estrategia de sesiones, ORM o consultas, herramientas y gestor de paquetes, compatibilidad antiX, permisos y convenciones de pruebas. Ver [decisiones](alcance_preliminar.md) y [modelo de datos](modelo_datos.md).
