# Inventario por sucursal, ajustes y conteos iniciales

`aplicacion/servidor/src/modulos/inventario/` expone existencias por sucursal, stock mínimo por variante, movimientos de stock, ajustes trazables y conteos iniciales conciliables. `aplicacion/interfaz/src/modulos/inventario/` implementa las pestañas administrativas correspondientes en `Inventario.tsx`, con componentes para existencias, lotes, movimientos, ajustes y conteos. Reutiliza las tablas de la migración [006](base_datos.md#actualización-incremental), el motor de [permisos](permisos.md), la [configuración de stock externo](configuracion.md#precedencia-y-concurrencia), la [auditoría transaccional](auditoria.md) y la aritmética exacta de `infraestructura/decimales.ts`. No incorpora productos, precios, ventas ni adjuntos.

## Rutas

Todas las rutas requieren sesión vigente, `X-Proteccion-CSRF: 1`, sucursal activa y IDs decimales positivos. Los listados usan página 1, 20 filas por defecto y 100 como máximo.

| Ruta | Permiso | Entrada | Respuesta |
|---|---|---|---|
| `GET /api/v1/inventario/existencias` | `inventario.consultar` | `sucursalId`, `varianteId`, `busqueda`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `existencias`, `pagina`, `limite` y `total`. |
| `PUT /api/v1/inventario/existencias/:varianteId/minimo` | `inventario.ajustar` | `{ "minimo": "10" }` o `{ "minimo": null }` | 200 con la existencia actualizada. |
| `GET /api/v1/inventario/movimientos` | `inventario.consultar` | `varianteId`, `loteId`, `tipo` (`entrada` o `ajuste`), `pagina` y `limite` opcionales | 200 con `sucursalId`, `movimientos`, `pagina`, `limite` y `total`. |
| `POST /api/v1/inventario/ajustes` | `inventario.ajustar` | `motivo`, `detalles` y `claveIdempotencia` en el cuerpo o cabecera `Idempotency-Key` | 201 con `sucursalId`, `motivo` y `movimientos`. |
| `POST /api/v1/inventario/conteos-iniciales` | `inventario.ajustar` | Variante, presentación, cantidad y datos documentales opcionales; clave idempotente | 201 con el conteo pendiente y cabecera `Location`. |
| `GET /api/v1/inventario/conteos-iniciales` | `inventario.ajustar` | `varianteId`, `estado` (`pendiente` o `conciliado`), `pagina` y `limite` opcionales | 200 con `sucursalId`, `conteos`, `pagina`, `limite` y `total`. |
| `GET /api/v1/inventario/conteos-iniciales/:id` | `inventario.ajustar` | ID del conteo | 200 con el conteo de la sucursal activa. |
| `POST /api/v1/inventario/conteos-iniciales/:id/conciliar` | `inventario.ajustar` | `proveedorId`, `importe`, `referencia` opcional y clave idempotente | 200 con `{ conteo, compra }`. |

`GET /api/v1/inventario/lotes` continúa disponible con el contrato de [compras y lotes](compras.md#rutas). No se agregaron variables de entorno ni secretos; CORS ya admite `Idempotency-Key`.

## Existencias y stock mínimo

`GET /api/v1/inventario/existencias` consulta por defecto la sucursal activa. Cada fila incluye `sucursalId`, `varianteId`, `codigoInterno`, `nombre`, `producto` (`id` y `nombre`), `unidadId`, `escala`, `saldo` y `minimo` formateados a cuatro decimales, `bajoMinimo` y `estado`:

- `agotado`: saldo igual a cero.
- `bajo_minimo`: saldo mayor que cero e inferior o igual al mínimo configurado.
- `normal`: saldo mayor que el mínimo o sin mínimo configurado.

`busqueda` busca sin distinguir mayúsculas en el nombre de la variante, su código interno o el nombre del producto. `sucursalId` permite consultar otra sede solo si la cuenta cumple `inventario.consultar_otras_sucursales`, tiene asignación vigente a la sede destino y la opción `inventario.consulta_otras_sucursales` está habilitada. Si el ID solicitado coincide con la sucursal activa se trata como consulta local. La respuesta informa la `sucursalId` efectivamente consultada.

`PUT /api/v1/inventario/existencias/:varianteId/minimo` exige `inventario.ajustar` y un objeto con el único campo `minimo`. Acepta `null` para quitar el umbral o un decimal no negativo de hasta cuatro posiciones; en unidades de conteo (`escala = 0`) debe ser entero. Valida variante y producto activos (404 si no existe, 409 si está inactivo). Si la fila de existencia no existe y se fija un mínimo, la crea con saldo `0.0000`; si no existe y se envía `null`, devuelve 404. Un valor idéntico al actual devuelve la existencia sin generar un evento nuevo.

El cambio de mínimo registra `inventario.ajustar`, entidad `existencia`, referencia `varianteId` y detalle `{ operacion: 'edicion', minimo: { varianteId, sucursalId, anterior, nuevo } }`, con valores anteriores y nuevos formateados o `null`. No usa control de versión porque la operación es idempotente por valor efectivo.

## Ajustes y movimientos

`POST /api/v1/inventario/ajustes` acepta únicamente:

```json
{
  "motivo": "Recuento físico",
  "claveIdempotencia": "ajuste-2026-12-21-001",
  "detalles": [
    { "loteId": "1", "cantidad": "-2" },
    { "loteId": "2", "cantidad": "1.5" }
  ]
}
```

- `motivo` es obligatorio, se recorta y admite hasta 255 caracteres.
- `detalles` contiene entre 1 y 500 líneas, sin `loteId` repetidos. `cantidad` es distinta de cero, firmada y de hasta cuatro decimales; en unidades de conteo debe ser entera. Se aceptan cadenas o números JSON equivalentes.
- La clave idempotente es obligatoria en el cuerpo o en `Idempotency-Key`; si se envían ambas deben coincidir. Se recorta, admite ASCII imprimible de hasta 96 caracteres y se vincula al usuario, sucursal y operación `ajuste`.
- Cualquier campo desconocido o un cuerpo inválido devuelve 400. Un lote inexistente o de otra sucursal devuelve 404.

En una única transacción se crea la solicitud idempotente con huella SHA-256 del motivo y los detalles normalizados y ordenados por `loteId`. Se leen los lotes, se bloquean las existencias de las variantes afectadas ordenadas por ID y luego los lotes ordenados por ID; este orden evita interbloqueos entre ajustes concurrentes. Se calculan los saldos anteriores y posteriores, se rechaza un saldo posterior negativo con 409 y un valor fuera de rango con 400. Se actualizan existencias y lotes, se inserta un movimiento `tipo = 'ajuste'` por lote con `solicitud_id`, cantidad firmada, saldos y motivo, se verifica que la suma de saldos de lotes coincida con cada existencia y se registra `inventario.ajustar` por cada movimiento con entidad `movimiento_inventario`, referencia al ID del movimiento y detalle `{ operacion: 'alta' }` sin texto libre ni importes.

La respuesta 201 contiene `sucursalId`, `motivo` y `movimientos`; cada movimiento incluye `id`, `loteId`, `loteCodigo`, `varianteId`, `escala`, `tipo`, `cantidad`, `saldoAnterior`, `saldoPosterior`, `motivo`, `ocurridoEn` y `usuario` (`id` y `nombre`). Un reintento con la misma clave y huella devuelve el mismo ajuste sin volver a modificar saldos; la misma clave con otra huella devuelve 409. Cualquier fallo, incluida la auditoría, revierte solicitud, saldos, lotes y movimientos.

`GET /api/v1/inventario/movimientos` devuelve los movimientos de la sucursal activa, incluidos los de recepciones (`entrada`) y ajustes (`ajuste`), ordenados por fecha e ID descendentes. Cada fila reutiliza la representación de movimientos y agrega `usuario` y `loteCodigo`; no expone costos. Filtros inexistentes devuelven un listado vacío y parámetros inválidos devuelven 400.

## Conteos iniciales

Un conteo documenta mercadería física relevada antes de incorporarla al stock. Su alta no modifica existencias, lotes ni movimientos: permanece `pendiente` hasta una conciliación explícita.

### Alta y consulta

`POST /api/v1/inventario/conteos-iniciales` admite únicamente `varianteId`, `presentacionId`, `cantidad`, `proveedorId`, `importe` y `claveIdempotencia` (o `Idempotency-Key`). `cantidad` es positiva y de hasta cuatro decimales; `importe` es opcional, no negativo y de hasta dos decimales. La presentación debe estar activa, pertenecer a la variante y compartir unidad y escala; variante y producto deben estar activos. Se valida también que el proveedor exista y esté activo cuando se informa.

La huella idempotente incluye la variante, la presentación, la cantidad normalizada, el proveedor y el importe. La operación es `conteo_inicial` y un reintento con la misma clave y huella devuelve el mismo conteo con 201 y el mismo `Location`; una huella distinta devuelve 409. El alta registra `inventario.ajustar`, entidad `conteo_inicial`, referencia al conteo y detalle `{ operacion: 'alta' }`.

La representación de un conteo incluye `id`, `sucursalId`, `estado`, `varianteId`, `presentacionId`, `escala`, `factor`, `cantidadPresentacion`, `cantidadBase`, `proveedor` (`id` y `nombre` o `null`), `usuario`, `detalleCompraId`, `compraId`, `contadoEn` y `conciliadoEn`. Con `costos.consultar` agrega `importe` formateado a dos decimales; sin ese permiso el campo se omite. El listado admite filtrar por variante y estado y se limita a la sucursal activa; un conteo de otra sede devuelve 404.

### Conciliación

`POST /api/v1/inventario/conteos-iniciales/:id/conciliar` exige `proveedorId`, `importe` no negativo de hasta dos decimales, `referencia` opcional de hasta 160 caracteres y clave idempotente. El conteo debe pertenecer a la sucursal activa y estar pendiente; un conteo ya conciliado devuelve 409. Si el alta documentó proveedor o importe, la conciliación debe coincidir con esos valores o devuelve 409. El proveedor debe existir y estar activo.

En una transacción se bloquea el conteo y se reutiliza `registrarIngreso` de [compras](compras.md#alta-de-recepción) con origen `carga_inicial`, que valida catálogo, crea la compra y su detalle, genera el lote, registra el movimiento `entrada`, incrementa existencias y audita `compras.registrar`. Luego se vincula `detalle_compra_id`, se guarda `conciliado_en` y se registra `inventario.ajustar` de entidad `conteo_inicial` con `{ operacion: 'edicion' }`. La operación idempotente es `conciliar_conteo_inicial`; su huella incluye conteo, proveedor, importe y referencia. Un reintento idempotente devuelve el mismo `{ conteo, compra }` sin duplicar stock; cualquier fallo revierte también la compra, el lote, el movimiento, la existencia y el vínculo del conteo.

El costo y el importe se rigen por `costos.consultar`: sin ese permiso se omiten `importe` en el conteo, `importeTotal` en la compra y `importe`/`costoUnitarioBase` en los detalles, aunque la conciliación se complete correctamente.

## Permisos, dependencias y alcance

- `inventario.consultar` conserva su concesión inicial para Vendedor, Encargado y Depósito; `inventario.consultar_otras_sucursales` también está concedido inicialmente, pero la consulta externa exige además asignación vigente y configuración habilitada.
- `inventario.ajustar` está concedido inicialmente a Encargado y puede delegarse; el Administrador lo obtiene por su alcance. Habilita ajustes, mínimos y conteos.
- `costos.consultar` sigue reservado a concesiones expresas o del Administrador.
- La implementación usa `existencias`, `lotes`, `movimientos_stock`, `conteos_iniciales`, `productos`, `variantes`, `presentaciones`, `proveedores`, `compras` y `detalle_compra` de la migración `006`. `estadoExistencia` y `listarExistencias` usan `existencias.minimo` ya presente en el esquema; no se requirió una migración nueva ni cambios en concesiones productivas.
- La consulta externa reutiliza `inventario.consulta_otras_sucursales` y el alcance `stock_externo` del evaluador de permisos. No se modifican rutas de configuración ni de permisos.

## Interfaz administrativa

La ruta `#/inventario` muestra pestañas para Existencias, Lotes, Movimientos, Ajustes y Conteos iniciales. Existencias permite buscar, paginar y editar el mínimo de la sucursal activa; al consultar otra sede autorizada la vista es de solo lectura para mínimos. Lotes filtra por variante y permite iniciar un ajuste desde el lote elegido, que abre el formulario con el ID precargado. Movimientos filtra por variante, lote y tipo. Ajustes exige motivo y líneas por lote, usa una clave idempotente por apertura y muestra los movimientos resultantes. Conteos admite alta con datos documentales opcionales, filtros por variante y estado, detalle y conciliación con los valores documentados precargados y bloqueados cuando corresponden.

Los formularios usan IDs numéricos manuales de variante, presentación y lote porque la API de productos aún no está integrada; las pantallas lo informan y no simulan búsqueda por nombre. Las pestañas y acciones se muestran según capacidades: Existencias, Lotes y Movimientos requieren `inventario`, la consulta de otra sede requiere además `inventarioOtrasSucursales` y la edición de mínimos, Ajustes y Conteos requieren `inventarioAjustar`. La consulta externa es de solo lectura para mínimos y las acciones de edición se limitan a la sucursal activa. Si ninguna pestaña está autorizada, la ruta queda restringida; la API revalida con 403 y el cambio de sucursal refresca el contexto. Los importes y costos solo se renderizan cuando la API los devuelve según `costos.consultar`.

## Errores y pruebas

Además de los errores comunes de la [API](api.md#rutas-de-salud), el módulo devuelve 400 por payload, filtros, paginación, decimales o conversiones inválidas; 403 sin permiso, sin sucursal activa o sin autorización de stock externo; 404 por variante, lote, proveedor o conteo inexistente; 409 por variante/producto/presentación/proveedor inactivo, saldo insuficiente, huella idempotente distinta o conteo ya conciliado; y 500 cuando falla una operación interna, incluida la auditoría, con reversión completa.

En MariaDB 10.4.32 aislada se agregaron seis pruebas en `aplicacion/servidor/src/modulos/inventario/inventario.test.ts`. Cubren existencias por sucursal, búsqueda, mínimos, auditoría del mínimo, consulta externa con permiso, asignación y configuración; ajustes con validaciones, saldos, lotes, movimientos, idempotencia por cuerpo y cabecera, concurrencia con la misma clave y claves distintas, y reversión ante fallo de auditoría; conteos pendientes, idempotencia, conciliación con `carga_inicial`, compra, lote, movimiento, existencias, auditoría, conflictos de datos documentados, ocultamiento de costos y reversión completa ante fallo de auditoría. El 21/12/2026 `npm run compilar:servidor` compiló sin errores y `npm run pruebas:servidor` aprobó las 92 pruebas del servidor, incluidas las tres de [precios](precios.md#pruebas). El 23/12/2026 `npm run compilar` de la interfaz compiló sin errores, Vitest aprobó 4 pruebas y Playwright aprobó el recorrido de mínimos, ajustes desde lotes, movimientos, conteos pendientes y conciliación que actualiza el saldo. El 25/12/2026 Playwright aprobó el recorrido limitado de inventario: verificó pestañas y acciones según `inventario` e `inventarioAjustar`, el selector de sede solo con `inventarioOtrasSucursales`, las rutas directas restringidas y el cambio de sucursal con contexto actualizado; la suite completa aprobó 9 recorridos. [Evidencia](../../aplicacion/interfaz/pruebas-extremo-a-extremo/administracion.spec.ts).
