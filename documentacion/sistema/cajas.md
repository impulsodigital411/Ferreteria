# Cajas y sesiones de caja

`aplicacion/servidor/src/modulos/cajas/` implementa la administración de cajas, las sesiones de caja, los movimientos manuales, el resumen por medio, los arqueos y el cierre inmutable. `aplicacion/interfaz/src/modulos/cajas/` provee la interfaz administrativa correspondiente. Usa las tablas de caja y movimientos de la migración [007](base_datos.md#actualización-incremental), el motor de [permisos](permisos.md), la [auditoría transaccional](auditoria.md) y la aritmética exacta de `infraestructura/decimales.ts`. El módulo de cajas no contiene ventas ni devoluciones; expone el contrato transaccional que consume la confirmación de ventas. Tampoco incluye impresión de comprobantes.

## Ubicación y responsabilidades

| Archivo | Responsabilidad |
|---|---|
| `modulos/cajas/comunes.ts` | Constantes de medios, tipos, orígenes, estados y operaciones idempotentes; validación de clave, motivo, identificadores y detección de duplicados o campos nulos; reserva idempotente con huella SHA-256. |
| `modulos/cajas/cajas.ts` | CRUD lógico de cajas, apertura y consulta de sesiones, movimientos manuales, listados, resumen por medio, arqueos, cierre y contrato reutilizable para movimientos de venta y devolución. |
| `modulos/cajas/rutas-cajas.ts` | Rutas `/api/v1/cajas`, autorización y respuestas HTTP. |
| `modulos/cajas/cajas.test.ts` | Cinco pruebas de integración contra MariaDB aislada. |

No agrega variables de entorno ni secretos: reutiliza la configuración del servidor, la cookie de sesión, CORS y la sucursal activa existentes.

El módulo se registra en `aplicacion/servidor/src/servidor.ts` con prefijo `/api/v1/cajas`. `modulos/acceso/sesiones.ts` traduce el fallo del disparador de cambio de sucursal a HTTP 409. `servicios/auditoria.ts` admite las entidades `caja`, `sesion_caja`, `movimiento_caja` y `arqueo_caja`. `modulos/usuarios/administracion-pruebas.ts` otorga a la cuenta ficticia de pruebas los privilegios SQL necesarios sobre estas tablas.

## Rutas y permisos

Todas las rutas requieren sesión vigente, sucursal activa y `X-Proteccion-CSRF: 1` en las escrituras. Los IDs son decimales positivos. Los listados usan página 1, 20 filas por defecto y 100 como máximo.

| Ruta | Permiso | Entrada | Respuesta |
|---|---|---|---|
| `GET /api/v1/cajas` | Lectura de caja | `busqueda`, `activo`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `cajas`, `pagina`, `limite` y `total`. |
| `POST /api/v1/cajas` | `configuraciones.editar` | `codigo` y `nombre` | 201 con la caja y cabecera `Location`. |
| `GET /api/v1/cajas/:id` | Lectura de caja | ID de caja | 200 con la caja de la sucursal activa. |
| `PATCH /api/v1/cajas/:id` | `configuraciones.editar` | Al menos uno de `codigo`, `nombre` o `activa` | 200 con la caja actualizada. |
| `DELETE /api/v1/cajas/:id` | `configuraciones.editar` | ID de caja | 204. Desactiva la caja y conserva su historial. |
| `GET /api/v1/cajas/:cajaId/sesiones` | Lectura de caja | `estado` (`abierta` o `cerrada`), `pagina` y `limite` opcionales | 200 con `sucursalId`, `cajaId`, `sesiones`, `pagina`, `limite` y `total`. |
| `POST /api/v1/cajas/:cajaId/sesiones` | `caja.abrir` | `fondoInicial` y clave idempotente | 201 con la sesión y cabecera `Location`. |
| `GET /api/v1/cajas/:cajaId/sesiones/:id` | Lectura de caja | IDs de caja y sesión | 200 con la sesión. |
| `GET /api/v1/cajas/:cajaId/sesiones/:id/resumen` | Lectura de caja | IDs de caja y sesión | 200 con `sesion`, `medios` y `totales`. |
| `GET /api/v1/cajas/:cajaId/sesiones/:id/movimientos` | Lectura de caja | `tipo`, `medio`, `origen`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `cajaId`, `sesionCajaId`, `movimientos`, `pagina`, `limite` y `total`. |
| `POST /api/v1/cajas/:cajaId/sesiones/:id/movimientos` | `caja.registrar_movimiento` | `tipo`, `medio`, `importe`, `motivo` y clave idempotente | 201 con el movimiento. |
| `POST /api/v1/cajas/:cajaId/sesiones/:id/arqueos` | `caja.cerrar` | `medio`, `montoDeclarado`, `motivo` opcional y clave idempotente | 201 con el arqueo. |
| `POST /api/v1/cajas/:cajaId/sesiones/:id/cierre` | `caja.cerrar` | `montoDeclarado` y clave idempotente | 200 con la sesión cerrada. |

La lectura de caja se permite con `configuraciones.editar` o con alguna de `caja.cobrar`, `caja.abrir`, `caja.cerrar` y `caja.registrar_movimiento`. La administración de cajas usa `configuraciones.editar` en lugar de una clave nueva; no se agregaron permisos al catálogo. `GET /api/v1/acceso/contexto` expone `cajas` (cualquiera de las claves de lectura), `cajasAdministrar` (`configuraciones.editar`), `cajaAbrir`, `cajaRegistrarMovimiento` y `cajaCerrar`, todas con la sede activa. `caja.cobrar` habilita la lectura y es exigido por la confirmación de ventas, que registra cada cobro como movimiento vinculado.

## Interfaz administrativa

La sección `Cajas` del menú se muestra con la capacidad `cajas` y se monta desde `Aplicacion.tsx`; el módulo se ubica en `aplicacion/interfaz/src/modulos/cajas/`.

| Archivo | Responsabilidad |
|---|---|
| `Cajas.tsx` | Pestañas Cajas y Sesiones; listado con búsqueda, filtro de estado y paginación; alta, edición, baja lógica y reactivación condicionadas por `cajasAdministrar`; navegación a sesiones y detalle. |
| `SesionesCaja.tsx` | Selector de caja, listado paginado con filtro de estado y apertura de sesión condicionada por `cajaAbrir`. |
| `DetalleSesion.tsx` | Resumen y totales por medio, historial de movimientos filtrable y paginado, y modales de movimiento manual, arqueo y cierre según `cajaRegistrarMovimiento` y `cajaCerrar`. |
| `comunes.ts` | Etiquetas de medios, tipos y orígenes; `aCentavos` y `formatearCentavos` con `BigInt` para previsualizar diferencias sin coma flotante. |
| `Cajas.prueba.tsx` | Cuatro pruebas Vitest con `fetch` simulado: lectura limitada, conflicto al desactivar y reactivación, reintento de alta y ciclo de apertura, movimiento, arqueo con diferencia y cierre. |

La interfaz consume las rutas reales mediante `servicios/api.ts`, reutiliza `controles.tsx`, `operaciones.ts` y `utilidades.ts`, y adapta las clases nuevas `.acciones-caja`, `.detalle-panel` y `.subtitulo-panel` en `estilos.css`. No agrega dependencias, variables de entorno ni secretos. Cada modal genera una clave con `claveIdempotencia` al abrirse y la conserva en los reintentos de esa operación; al reabrirlo se genera otra. La validación del navegador acompaña a la del servidor: el motivo de arqueo es obligatorio cuando la diferencia no es cero y el servidor sigue siendo la autoridad de permisos, reglas y conflictos. Las sesiones cerradas se muestran sin acciones de escritura. La baja y la reactivación piden confirmación; un 409 al desactivar explica que la caja tiene una sesión abierta. Los demás mensajes de conflicto explican código de caja duplicado, sesión cerrada, arqueo repetido y conflicto idempotente. El diseño es adaptable al ancho de pantalla.

## Administración de cajas

Cada sucursal puede tener varias cajas independientes. La representación incluye `id`, `sucursalId`, `codigo` normalizado a mayúsculas de hasta 32 caracteres, `nombre` de hasta 120, `activa` y `creadaEn` en UTC. El código es único dentro de la sucursal; un duplicado devuelve 409. La baja lógica desactiva la caja sin borrar sesiones, movimientos ni arqueos.

No se puede desactivar una caja con una sesión abierta: la operación bloquea la caja y sus sesiones abiertas y responde 409 si existe una. Un cambio sin efecto devuelve la caja sin nuevo evento. El alta, la edición y la desactivación registran `configuraciones.editar` con entidad `caja` y detalle de operación o campos modificados.

## Sesiones y apertura

Una sesión representa una apertura de caja. La representación incluye `id`, `cajaId`, `caja` (`id`, `codigo`, `nombre`), `sucursalId`, `estado` (`abierta` o `cerrada`), `fondoInicial` a dos decimales, `abiertaEn`, `abiertaPor` (`id`, `nombre`, `nombreUsuario`), `cerradaEn`, `cerradaPor` o `null` y `montoDeclarado` o `null`.

`POST /api/v1/cajas/:cajaId/sesiones` exige `fondoInicial` no negativo de hasta dos decimales. En una transacción se reserva la clave idempotente `caja_abrir`, se bloquea la caja y se rechaza con 409 si está inactiva o ya tiene una sesión abierta. La restricción `abierta_unica` respalda la exclusión en la base. El alta registra `caja.abrir` con entidad `sesion_caja`.

Una sesión cerrada conserva todos sus datos y no se reabre. La misma caja puede recibir una nueva sesión después del cierre. La consulta y el listado de sesiones exigen que la caja pertenezca a la sucursal activa; una caja o sesión de otra sede devuelve 404.

## Movimientos manuales

`POST /api/v1/cajas/:cajaId/sesiones/:id/movimientos` acepta únicamente:

```json
{
  "tipo": "ingreso",
  "medio": "efectivo",
  "importe": "150.00",
  "motivo": "Reposición de cambio",
  "claveIdempotencia": "mov-2026-12-28-001"
}
```

- `tipo` es `ingreso` o `egreso`.
- `medio` es `efectivo`, `transferencia` o `tarjeta`.
- `importe` es mayor que cero, con hasta dos decimales.
- `motivo` es obligatorio, se recorta y admite hasta 255 caracteres.
- La clave idempotente se envía en el cuerpo o en `Idempotency-Key`; si se envían ambas deben coincidir. Se recorta, admite ASCII imprimible de hasta 96 caracteres y se vincula al usuario, la sucursal y la operación `caja_movimiento`.

La operación reserva la clave, bloquea la sesión, exige que esté abierta y registra un movimiento con `origen = manual`. Un reintento con la misma clave y huella devuelve el mismo movimiento con 201; la misma clave con otro contenido devuelve 409. Cada alta registra `caja.registrar_movimiento` con entidad `movimiento_caja` y detalle `{ operacion: 'alta' }`, sin importes ni motivos.

La representación del movimiento incluye `id`, `sesionCajaId`, `tipo`, `medio`, `importe` a dos decimales, `origen`, `motivo`, `pagoId`, `reintegroId`, `ocurridoEn` y `usuario` (`id`, `nombre`, `nombreUsuario`). El listado se ordena del más reciente al más antiguo y admite filtros por tipo, medio y origen.

## Resumen por medio

`GET /api/v1/cajas/:cajaId/sesiones/:id/resumen` devuelve la sesión y tres medios fijos: `efectivo`, `transferencia` y `tarjeta`. Para cada medio informa:

- `fondoInicial`: el fondo de apertura solo en `efectivo`; los demás medios parten de cero.
- `ingresos` y `egresos`: totales de los movimientos de la sesión para ese medio.
- `esperado`: `fondoInicial + ingresos - egresos`, con signo cuando corresponde.
- `cantidad`: número de movimientos del medio.
- `arqueo`: el arqueo registrado para ese medio o `null`.

`totales` suma fondo inicial, ingresos, egresos y esperado de los tres medios. El resumen no modifica la sesión.

## Arqueos y cierre

`POST /api/v1/cajas/:cajaId/sesiones/:id/arqueos` exige `medio`, `montoDeclarado` no negativo de hasta dos decimales, `motivo` opcional de hasta 255 caracteres y clave idempotente. En una transacción se reserva la clave `caja_arqueo`, se bloquea la sesión abierta, se calcula el esperado del medio con `fondoInicial` para efectivo y los movimientos registrados, y se obtiene `diferencia = montoDeclarado - esperado`. Si la diferencia no es cero, el motivo es obligatorio y su ausencia devuelve 400. Solo puede existir un arqueo por sesión y medio; un segundo arqueo devuelve 409. El alta registra `caja.cerrar` con entidad `arqueo_caja` y detalle `{ operacion: 'alta' }`.

El arqueo devuelve `id`, `sesionCajaId`, `medio`, `montoEsperado`, `montoDeclarado`, `diferencia` con signo, `motivo`, `registradoEn` y `usuario`.

`POST /api/v1/cajas/:cajaId/sesiones/:id/cierre` exige `montoDeclarado` no negativo de hasta dos decimales y clave idempotente. Se reserva la clave `caja_cerrar`, se bloquea la sesión abierta y se actualizan juntos `cerrada_por_id`, `monto_declarado` y `cerrada_en`. Un segundo cierre con otra clave devuelve 409; un reintento con la misma clave y huella devuelve la misma sesión con 200 sin modificar el cierre. El cierre registra `caja.cerrar` con entidad `sesion_caja` y detalle `{ operacion: 'edicion' }`. El cierre no se reabre ni se borra.

## Idempotencia y concurrencia

Las operaciones idempotentes son `caja_abrir`, `caja_movimiento`, `caja_arqueo` y `caja_cerrar`. La clave se guarda en `solicitudes_idempotentes` con huella SHA-256 del contenido normalizado y el resultado con el ID del recurso. Un reintento devuelve el recurso original; una huella distinta produce 409. La reserva, la validación de negocio, la escritura, el resultado y la auditoría comparten la transacción.

La apertura bloquea la fila de la caja; los movimientos, arqueos y cierres bloquean la sesión. La unicidad de sesión abierta y de arqueo por medio en la base respalda las comprobaciones del servicio. Cualquier fallo, incluida la auditoría, revierte la operación completa.

## Contrato transaccional reutilizable

`modulos/cajas/cajas.ts` exporta dos funciones para que los módulos de ventas y devoluciones registren movimientos en su misma transacción:

- `bloquearSesionCajaAbierta(consultar, { sucursalId, sesionCajaId, cajaId? })` exige una transacción activa, bloquea la sesión de la sucursal y opcionalmente de la caja, y devuelve su ID, caja, sucursal, autor de apertura, fondo inicial exacto y fecha de apertura. Devuelve 404 si no existe en la sucursal y 409 si está cerrada.
- `registrarMovimientoCajaVinculado(consultar, datos)` exige una transacción activa, valida sucursal, importe positivo, identificadores y el vínculo `origen: 'venta'` con `pagoId` o `origen: 'devolucion'` con `reintegroId`. Bloquea la sesión abierta, deriva `ingreso` para ventas y `egreso` para devoluciones, inserta el movimiento con el vínculo correspondiente y registra `caja.cobrar` o `ventas.devolver` con entidad `movimiento_caja`, sin importes ni motivos. Devuelve `{ movimientoId }`.

Estas funciones no se exponen como rutas HTTP propias. `modulos/ventas/confirmacion.ts` consume ambas dentro de su transacción de confirmación: bloquea la sesión de la sucursal activa, registra cada pago y su movimiento de caja vinculado, y conserva la auditoría de cobro. Las devoluciones podrán usar el mismo contrato cuando se implementen.

## Errores y pruebas

Además de los errores comunes de la [API](api.md#rutas-de-salud), el módulo devuelve 400 por cuerpos, filtros, decimales, tipos, medios, importes o claves inválidas, o por un arqueo con diferencia sin motivo; 403 sin permiso o sin sucursal activa; 404 por caja, sesión o recurso de otra sucursal; 409 por código duplicado, caja inactiva o con sesión abierta, sesión ya abierta o cerrada, arqueo repetido para el mismo medio, cierre repetido con otra clave, conflicto de idempotencia o bloqueo de cambio de sucursal; y 500 con reversión completa ante un fallo interno o de auditoría.

El 28/12/2026, en MariaDB 10.4.32 aislada, las cinco pruebas de `aplicacion/servidor/src/modulos/cajas/cajas.test.ts` aprobaron:

1. Administración de cajas, permisos de lectura y edición, baja lógica, auditoría y aislamiento por sucursal.
2. Apertura con idempotencia por cuerpo y cabecera, concurrencia, permisos, filtros, aislamiento y rechazo de sesión en caja inactiva.
3. Ciclo completo de movimientos manuales, resumen por medio, arqueos con diferencia y motivo, conflicto por arqueo duplicado, cierre inmutable, reintento idempotente y nueva sesión en la misma caja.
4. Bloqueo de cambio de sucursal mientras el usuario es responsable de una caja abierta y liberación después del cierre.
5. Registro transaccional de movimientos vinculados de venta y devolución con la auditoría correspondiente, mediante una ruta de ensayo de la prueba.

Ese mismo día `npm run compilar` aprobó servidor e interfaz, y `npm run pruebas` aprobó 141 pruebas del servidor y 4 de la interfaz. La suite completa del servidor usa MariaDB 10.4.32 aislada; la migración `007` no se aplicó a la base compartida.

El 29/12/2026 se incorporó la interfaz de cajas. `npm run compilar` aprobó ambos workspaces. La suite completa del servidor aprobó 141 pruebas en MariaDB 10.4.32 aislada y la focalizada de `permisos.test.ts` aprobó 13, incluidas las banderas nuevas, la semántica OR de `cajas`, las denegaciones individuales y el recálculo al cambiar de sede. La suite de interfaz aprobó 8 pruebas, de las cuales 4 son de `Cajas.prueba.tsx`, ejecutadas con `fetch` simulado y sin base real.

Ese mismo día, la ejecución focalizada de Playwright en `aplicacion/interfaz/pruebas-extremo-a-extremo/cajas.spec.ts` aprobó 3 recorridos en Chromium con Fastify real y MariaDB 10.4 aislada, tras validar el historial de migraciones 003–007. El primero creó una caja desde la interfaz, abrió con fondo de 100.00, registró un ingreso de 50.00 en efectivo y un egreso de 20.00 por transferencia, verificó totales, un arqueo de efectivo por 145.00 con diferencia -5.00 y motivo obligatorio, el cierre por 130.00 y la persistencia en base. El segundo comprobó acciones ocultas, detalle de solo lectura y respuestas 403 sin permiso de lectura, apertura u operación, además de la apertura mediante `caja.abrir`. El tercero verificó que una caja y sesión de Centro no se muestran ni son accesibles desde Norte (404). La suite Playwright completa no se volvió a ejecutar en esta validación.

El 01/01/2027 se volvió a ejecutar la suite completa tras corregir la prueba de vigencia de precios y ampliar `hookTimeout` de Vitest a 30 segundos: `npm.cmd run pruebas:servidor` aprobó 145 pruebas en MariaDB 10.4.32 aislada, `npm.cmd run pruebas:interfaz` aprobó 8 y `npm.cmd run compilar` compiló servidor e interfaz. La verificación HTTP de la URL publicada confirmó `/api/v1/salud` y `/api/v1/salud/base-datos` con 200, versión `0.0.03` y commit `afa7548`, mientras `/api/v1/cajas`, `/api/v1/ventas/articulos` y `/api/v1/ventas/calculo-previo` devolvieron 404 `Ruta no encontrada`: el backend desplegado no contiene el módulo de cajas. La inspección de solo lectura de la base compartida confirmó la migración 007 aplicada, las tablas de cajas vacías y las concesiones de perfil para `caja.cobrar` y `ventas.registrar`.

Ese mismo día se incorporó la confirmación transaccional de ventas, que usa `bloquearSesionCajaAbierta` y `registrarMovimientoCajaVinculado` para cada pago. `npm.cmd run pruebas:servidor` aprobó 151 pruebas en MariaDB 10.4.32 aislada, incluidas las diez de `ventas.test.ts`, entre ellas venta con tres medios de pago y movimientos de caja vinculados, reversión total ante fallo de pago y concurrencia por la última unidad. La validación pública de cajas y ventas sigue bloqueada porque el backend desplegado devuelve 404 en esas rutas.

## Alcance pendiente

- La confirmación de ventas, sus pagos y la consulta individual están implementados; faltan las rutas, servicios y pantallas de devoluciones, anulaciones y comprobantes internos, y la interfaz de ventas.
- La impresión configurable de 58 u 80 mm y la validación en hardware real quedan pendientes.
- El cambio de sucursal se bloquea si el usuario es responsable de una caja abierta mediante el disparador de `007`; la confirmación de venta exige una sesión abierta de la sucursal y no existen operaciones de venta pendientes separadas del cobro.
- `007_crear_ventas_y_caja.sql` se aplicó y registró en la base compartida el 31/12/2026, con verificación de 43 tablas, 37 disparadores y 33 permisos; no debe repetirse.
