# Interfaz administrativa

La interfaz vive en `aplicacion/interfaz/src/` y usa React, TypeScript, Vite, Tailwind CSS, la tarjeta de shadcn/ui y los iconos Lucide del proyecto. `tema.css` centraliza la paleta y `estilos.css` adapta el menú, las tablas y los formularios al ancho de pantalla. La marca se representa con texto de MyA – La Ferretera hasta contar con un archivo de logo autorizado.

## Flujos y ubicación

| Ubicación | Responsabilidad |
|---|---|
| `Aplicacion.tsx` y `componentes/Navegacion.tsx` | Restaurar y validar la sesión, resolver la ruta, mostrar la sucursal activa y ofrecer el cambio de sede. El menú lateral puede plegarse en PC y se abre como diálogo en celular. |
| `modulos/acceso/` | Ingreso, selección de sede cuando hay varias asignaciones y presentación de errores de autenticación. |
| `modulos/usuarios/`, `modulos/perfiles/` y `modulos/permisos/` | Buscar, filtrar y paginar cuentas y perfiles. Crear, editar, desactivar o reactivar, y gestionar reglas explícitas de permiso. |
| `modulos/sucursales/` | Administrar sedes y gestionar las asignaciones de usuarios según el alcance autorizado. |
| `modulos/proveedores/` | Buscar, filtrar y paginar proveedores; crear, editar, desactivar y reactivar; y consultar el historial de ingresos por fechas de la sucursal activa. |
| `modulos/compras/` | Consultar y paginar compras por proveedor y fechas, registrar recepciones idempotentes con líneas dinámicas, ver el detalle y sus lotes, y consultar, cargar y previsualizar adjuntos privados. |
| `modulos/inventario/` | Consultar existencias, lotes y movimientos; configurar mínimos; registrar ajustes trazables; y crear, consultar y conciliar conteos iniciales. |
| `modulos/cajas/` | Administrar cajas con baja lógica, abrir sesiones, consultar resumen y movimientos, registrar movimientos manuales, arqueos por medio y cierre inmutable según las capacidades de caja. |
| `modulos/configuraciones/` | Consultar y editar el valor general y el de la sede activa. Ante un 409 obliga a recargar la versión antes de guardar de nuevo. |
| `componentes/controles.tsx` y `ganchos/operaciones.ts` | Reutilizar tablas, paginación, búsqueda, campos, diálogos, confirmaciones, notificaciones y solicitudes cancelables. |
| `servicios/api.ts` y `utilidades/utilidades.ts` | Enviar solicitudes JSON, binarias y descargas con cookie y protección CSRF, normalizar estados de error y proveer claves idempotentes, fechas y tamaños de archivo. |

## Sesión, alcance y configuración local

El navegador conserva la cookie HttpOnly y la aplicación mantiene en memoria el contexto de la sesión. Al abrir o volver a la aplicación consulta `GET /api/v1/acceso/contexto`. Un 401 vuelve al ingreso y un 403 actualiza las capacidades que guían el menú. Las llamadas envían `credentials: include` y `X-Proteccion-CSRF: 1`. La API vuelve a autorizar cada operación. [Autenticación](autenticacion.md#contrato-http) y [capacidades](permisos.md#capacidades-para-navegación).

### Capacidades de los módulos y dependencia pendiente

`GET /api/v1/acceso/contexto` expone `proveedores`, `compras`, `comprasRegistrar`, `comprasAdjuntos`, `inventario`, `inventarioAjustar`, `inventarioOtrasSucursales`, `cajas`, `cajasAdministrar`, `cajaAbrir`, `cajaRegistrarMovimiento` y `cajaCerrar`. El menú, las rutas directas y las acciones se muestran según esas capacidades; una ruta sin autorización presenta “Acceso restringido” y la API revalida cada solicitud. `comprasAdjuntos` exige `compras.consultar_adjuntos` y `auditoria.consultar_avanzada` en la sucursal activa. `cajas` se concede con `configuraciones.editar` o con alguna clave de lectura de caja; `cajasAdministrar` usa `configuraciones.editar`. Al cambiar de sede se refresca el contexto y se recalculan las capacidades.

La API de productos aún no está integrada. Las recepciones, los conteos y los ajustes solicitan IDs numéricos de variante, presentación y lote; las pantallas muestran avisos de esta limitación y no inventan búsqueda por nombre ni descripciones de producto. La consulta de existencias de otra sucursal es de solo lectura para mínimos: la edición siempre se aplica sobre la sucursal activa.

La interfaz de [cajas](cajas.md) ya está integrada sobre la migración 007: la sección `Cajas` permite administrar cajas, abrir sesiones, consultar el resumen por medio y los movimientos, registrar movimientos manuales, arquear y cerrar. Las acciones se habilitan con las capacidades expuestas y el servidor revalida permisos, sesión abierta, cierres, arqueos e idempotencia. Los servicios y pantallas de ventas, pagos, devoluciones y comprobantes internos aún no están implementados; queda pendiente el comprobante interno no fiscal consultable y reimprimible, la impresión desde el navegador con ancho configurable de 58 u 80 mm y el bloqueo de cambio de sucursal con operación pendiente de venta. El bloqueo por caja abierta ya opera en la API y la interfaz muestra los conflictos correspondientes.

Los adjuntos se cargan como contenido binario con su tipo declarado y se previsualizan con URLs temporales creadas en memoria y revocadas al desmontar el detalle. El historial de ingresos de proveedores oculta los importes cuando la API los omite por falta de permiso de costos; las pantallas de compras, lotes y conteos aplican la misma regla según los campos presentes en cada respuesta.

En desarrollo, Vite usa `http://127.0.0.1:5173` y el cliente llama a Fastify en `http://127.0.0.1:3001`. El build de producción usa el origen de la interfaz para `/api/v1`; Fastify publica ese build cuando `FERRETERIA_INTERFAZ_DIR` apunta a `aplicacion/interfaz/dist`. `VITE_API_ORIGEN` permite indicar de forma explícita un origen de API autorizado. Debe coincidir el origen real de la interfaz con el `ORIGEN_INTERFAZ` de Fastify. La aplicación espera una cuenta activa con al menos una asignación vigente y el esquema hasta la [migración 007](base_datos.md#actualización-incremental). [Configuración de la API](api.md#conexión-y-configuración).

## Pruebas y capturas

El 25/12/2026 `npm run compilar` de la interfaz y `npm run compilar:servidor` compilaron sin errores, Vitest aprobó 4 pruebas y Playwright aprobó 9 recorridos en Chromium con Fastify real y MariaDB 10.4.32 aislada. Además del ingreso con elección de sede, la cookie y expiración, la paginación, los cambios de cuentas y perfiles, las asignaciones, el cambio de sede en celular, la navegación por permisos, el conflicto HTTP 409 entre dos pestañas y el recorrido completo de proveedores, compras con adjunto privado, historial de ingresos, mínimos, lotes, ajustes, movimientos, conteos iniciales y conciliación con stock actualizado, se verificaron capacidades limitadas de proveedores, compras e inventario, el ocultamiento de acciones, costos y adjuntos no autorizados, las respuestas 403 de la API, las rutas directas restringidas y el cambio de sucursal con contexto actualizado. La prueba focalizada de permisos del servidor aprobó 13 pruebas. La evidencia previa del servidor consta en las pruebas de cada módulo.

El 29/12/2026 se incorporó la interfaz de cajas. `npm run compilar` aprobó ambos workspaces y Vitest aprobó 8 pruebas de interfaz: las 4 previas y 4 de `Cajas.prueba.tsx` con `fetch` simulado. Las de cajas cubren la lectura sin capacidad de administración, el conflicto al desactivar una caja con sesión abierta y la reactivación, el reintento de alta tras un error y el ciclo de apertura, movimiento manual, arqueo con diferencia justificada y cierre con claves idempotentes por operación. La suite del servidor aprobó 141 pruebas en MariaDB 10.4.32 aislada y la focalizada de permisos 13. La ejecución focalizada de Playwright sobre `cajas.spec.ts` aprobó 3 recorridos en Chromium con Fastify real y MariaDB 10.4 aislada: el ciclo completo de caja con arqueo y cierre, las restricciones de lectura, apertura y operación con respuestas 403, y el aislamiento por sucursal con respuestas 404. La suite Playwright completa no se volvió a ejecutar en esta validación; el historial de migraciones esperado en la suite existente se actualizó para incluir la 007.

Para reproducir la integración, usar una instalación MariaDB 10.4 compatible con la utilidad de XAMPP y Chromium de Playwright. La suite levanta Vite y Fastify en los puertos locales habituales y crea una instancia temporal con datos ficticios y el esquema consolidado. El proceso retira esa instancia al terminar.

```powershell
$env:FERRETERIA_PRUEBAS_MARIADB_BIN = 'F:\xampp\mysql\bin'
npm.cmd run pruebas:extremo-a-extremo
```

La [suite de integración](../../aplicacion/interfaz/pruebas-extremo-a-extremo/administracion.spec.ts) genera las capturas al verificar el estado de la interfaz. La [suite de cajas](../../aplicacion/interfaz/pruebas-extremo-a-extremo/cajas.spec.ts) valida en una instancia aislada propia el ciclo de caja, los permisos y el aislamiento por sucursal.

- [Escritorio, administración de usuarios](capturas/administracion-escritorio.png)
- [Celular, configuración de la sucursal activa](capturas/administracion-celular.png)
