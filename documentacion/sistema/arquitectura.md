# Arquitectura y estructura

El [stack acordado en D-14](../analisis/acuerdos_alcance.md#acuerdos-aprobados) usa TypeScript, React, Vite, Tailwind CSS, shadcn/ui, Node.js LTS, Fastify y MariaDB, con Vitest y Playwright. La arquitectura aprobada es un monolito modular. El maestro 0.4 propone una API central y el despliegue de interfaz y API en el mismo origen. Las versiones y demás decisiones de implementación requieren verificación.

## Compatibilidad por comprobar

| Componente | Propuesta del maestro | Comprobación requerida |
|---|---|---|
| Node.js y Fastify | Node 24 LTS y Fastify 5 son candidatos. | Revisar requisitos de la versión elegida, CPU, glibc, kernel y arranque real en antiX o en un entorno alternativo autorizado. |
| Frontend | Compilar en un equipo de desarrollo y servir archivos estáticos. | Fijar versiones compatibles y verificar navegador y lector reales. |
| Dependencias | npm workspaces y `package-lock.json`. | Acordar gestor y comprobar instalación y compilación reproducibles. |
| Persistencia | Conector oficial de MariaDB, SQL parametrizado y pool acotado. | Compatibilidad con 10.4.32, transacciones, DECIMAL y capacidad del servidor. |
| Pruebas | Vitest y Playwright sobre entornos aislados. | Medir en PC o CI y validar capacidad antes de afectar el servidor actual. |

Un proceso Node y un pool inicial de cuatro conexiones son propuestas para medir. Los recursos verificados están en [infraestructura](infraestructura.md#servidor-y-arranque).

## Organización propuesta

Separar interfaz, reglas y persistencia por funcionalidad. Las carpetas de aplicación se incorporarán con el trabajo autorizado que las necesite.

```text
aplicacion/
  servidor/
    modulos/
    servicios/
  interfaz/
    modulos/
    componentes/
  compartido/
infraestructura/
database/
documentacion/
  analisis/
  sistema/
```

Los servicios y contratos compartidos se incorporan cuando existe un uso real. Las rutas y archivos vigentes de PHP, conexión, versión y esquema se documentan en [infraestructura](infraestructura.md).

## Contratos de la base segura

- **API propuesta.** JSON versionada en `/api/v1`, esquemas de entrada y salida y límites de tamaño. Respuestas estables para validación, falta de autenticación, permiso insuficiente, recurso no visible, conflicto y dependencia no disponible. Consultas parametrizadas, paginación e identificación técnica de solicitudes sin datos sensibles.
- **Sesiones.** La API usa una sesión opaca por dispositivo, revocación individual y plazos de vigencia por actividad y absolutos. El módulo aplica `scrypt`, cookies protegidas, comprobación CSRF y límites de intentos. Los plazos iniciales configurables son 12 horas de duración y 30 minutos de inactividad. [Autenticación y sesiones](autenticacion.md).
- **Permisos.** El motor verifica módulo, acción y alcance de sucursal en la transacción de la operación. Las restricciones del Administrador de sistema tienen prioridad sobre los permisos individuales, que a su vez prevalecen sobre el perfil. La denegación es el valor predeterminado. La administración de cuentas, perfiles y reasignaciones queda reservada al Administrador. Los cambios de cuentas y sedes que puedan retirar el último acceso administrativo comparten un bloqueo transaccional y verifican que quede un administrador operativo. [Catálogo y política de permisos](permisos.md).
- **Sucursal y caja.** La sede activa pertenece a la sesión y se valida en cada petición. Cada operación conserva su sede. La caja se identifica por su ID y su sucursal. No se permite cambiar de sede si el usuario es responsable de una caja abierta. La API de [cajas](cajas.md) implementa apertura, movimientos, arqueos y cierre con bloqueo transaccional y devuelve 409 cuando el disparador de `sesiones` rechaza el cambio; las operaciones pendientes de venta se verificarán en la misma transacción cuando ese módulo exista. [Reglas ratificadas](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja).
- **Trazabilidad y datos privados.** Los cambios de permisos registran actor, alcance y acción dentro de la transacción. Los módulos reutilizan el escritor de eventos y aplican permisos expresos a datos sensibles. [Auditoría transversal](auditoria.md) y [modelo conceptual](modelo_datos.md).
- **Interfaz administrativa.** Los módulos React consumen los contratos HTTP y consultan las capacidades que el servidor calcula con el motor de permisos. El cliente mantiene la identidad en memoria y el navegador conserva la cookie de sesión. [Interfaz administrativa](interfaz.md).

## Migraciones y transición

1. Verificar runtime y acceso en un entorno aislado con una cuenta autorizada. Mantener el puente PHP y el túnel mientras se valida el reemplazo.
2. Antes de migrar, comparar esquema, registro `_migraciones` y archivos históricos. Aprobar la línea base, el plan de respaldo y restauración y la estrategia de numeración. Conservar el registro histórico.
3. Propuesta para cambios de esquema aprobados: `database/schema.sql` como fotografía de una instalación nueva y `database/migraciones/` como historial incremental. Probar instalación limpia y actualización de una base aislada antes de aplicar cualquier cambio compartido.
4. Antes de cambiar el enrutamiento, verificar por separado salud, autenticación, conexión y recuperación. La puesta en servicio y la reversión requieren autorización y un plan. `sudo` queda reservado a la administración autorizada.

`0.0.1` es el objetivo del producto. La revisión 0.4 corresponde al maestro documental. El esquema y las migraciones tienen su historial propio.
