# Compras, recepción y lotes

`aplicacion/servidor/src/modulos/compras/` implementa la recepción de mercadería mediante compras y `aplicacion/servidor/src/modulos/inventario/` expone los lotes resultantes y el resto de las operaciones de [inventario](inventario.md). Usa las tablas de inventario creadas por la migración `006`, el motor de [permisos](permisos.md), la [auditoría transaccional](auditoria.md) y la aritmética exacta de `infraestructura/decimales.ts`. No incluye interfaz, adjuntos, ventas ni la gestión de [precios](precios.md).

## Rutas

Todas las rutas requieren sesión vigente, `X-Proteccion-CSRF: 1` y la sucursal activa de la sesión. Los IDs son cadenas decimales positivas.

| Ruta | Permiso | Entrada | Respuesta |
|---|---|---|---|
| `POST /api/v1/compras` | `compras.registrar` | Cuerpo de recepción y `claveIdempotencia` en el cuerpo o cabecera `Idempotency-Key` | 201 con la compra y cabecera `Location`. Un reintento idempotente devuelve 201 con la misma compra y `Location`. |
| `GET /api/v1/compras` | `compras.consultar` | `proveedorId`, `desde`, `hasta`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `compras`, `pagina`, `limite` y `total`. |
| `GET /api/v1/compras/:id` | `compras.consultar` | ID de compra | 200 con la compra y sus líneas y lotes. |
| `GET /api/v1/inventario/lotes` | `inventario.consultar` | `varianteId`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `lotes`, `pagina`, `limite` y `total`. |

La configuración CORS admite la cabecera `Idempotency-Key` desde el origen de la interfaz. No se agregaron variables de entorno ni secretos.

## Alta de recepción

El cuerpo admite únicamente estos campos:

```json
{
  "proveedorId": "1",
  "referencia": "Remito 100",
  "recibidaEn": "2026-12-20T10:30:00Z",
  "claveIdempotencia": "recepcion-2026-12-20-001",
  "detalles": [
    {
      "varianteId": "1",
      "presentacionId": "1",
      "cantidad": "3",
      "importe": "3600.00",
      "referenciaProveedor": "L-1",
      "ubicacion": "Estante A"
    }
  ]
}
```

- `proveedorId` es obligatorio.
- `referencia` es opcional, se recorta y admite hasta 160 caracteres.
- `recibidaEn` es obligatorio y acepta `AAAA-MM-DD` o un instante UTC `AAAA-MM-DDTHH:mm:ssZ` con hasta seis decimales. Se interpreta en UTC y se devuelve con microsegundos.
- `detalles` contiene entre 1 y 500 líneas. Cada línea requiere `varianteId`, `presentacionId`, `cantidad` e `importe`; `referenciaProveedor` y `ubicacion` son opcionales de hasta 120 caracteres.
- `cantidad` admite hasta cuatro decimales y debe ser mayor que cero. `importe` admite hasta dos decimales y puede ser cero. Se aceptan cadenas o números JSON equivalentes; se rechaza precisión sobrante y valores fuera de rango.
- La presentación debe estar activa, pertenecer a la variante indicada y compartir su unidad y escala. La variante y su producto también deben estar activos. Un recurso inexistente devuelve 404; uno inactivo o una presentación ajena a la variante devuelve 409 o 400 según el caso.
- `claveIdempotencia` es obligatoria salvo que se envíe `Idempotency-Key`. Si se envían ambas deben coincidir. Se recorta, admite ASCII imprimible de hasta 96 caracteres y se vincula al usuario, sucursal activa y operación `compra`.
- Cualquier campo desconocido o un cuerpo inválido devuelve 400.

### Decimales y costos

Las conversiones y los importes se calculan con `BigInt`, sin coma flotante:

- La cantidad base resulta de multiplicar la cantidad por el factor de presentación. El resultado debe tener como máximo cuatro decimales.
- En unidades de conteo (`escala = 0`) la cantidad base debe ser entera.
- La cantidad base debe ser positiva y no superar el límite de `DECIMAL(18,4)`.
- El costo unitario base se obtiene de `importe / cantidadBase`, redondeado a cuatro decimales con mitad hacia arriba.
- El saldo acumulado de una variante en la sucursal se limita a `DECIMAL(18,4)`; un exceso devuelve 400.

Cuando la cuenta no tiene `costos.consultar`, se omiten `importeTotal`, `importe`, `costoUnitarioBase` y el costo de los lotes. La compra, las líneas y los lotes se devuelven igualmente con cantidades y referencias.

## Idempotencia y transacción

Cada alta crea una solicitud en `solicitudes_idempotentes` con la clave, una huella SHA-256 del payload normalizado y el usuario y sucursal autorizados. En una única transacción:

1. Se valida y bloquea el proveedor, la variante, el producto y la presentación.
2. Se actualizan las existencias de la sucursal agrupando por variante y ordenando los IDs. El upsert incrementa el saldo existente o crea la fila.
3. Se inserta la compra con origen `compra`, sus líneas y un lote por línea con código `LOTE-` seguido de 32 caracteres hexadecimales en mayúscula.
4. Se registra un movimiento `entrada` por lote con saldo anterior `0.0000` y saldo posterior igual a la cantidad base.
5. Se verifica que la suma de saldos de los lotes coincida con cada línea y con la existencia de cada variante, usando lecturas de bloqueo para observar transacciones concurrentes confirmadas.
6. Se guarda el ID de la compra en el resultado de la solicitud y se registra el evento de auditoría `compras.registrar` de entidad `compra`.

Un reintento con la misma clave y la misma huella devuelve la compra existente con 201 y el mismo `Location`, sin volver a actualizar existencias. La misma clave con otra huella devuelve 409. Si la clave ya existe pero la compra asociada no puede resolverse, devuelve 409. Cualquier error, incluido el fallo al escribir la auditoría, revierte todos los cambios, incluida la solicitud de idempotencia y el incremento de existencias.

## Representación de compras y lotes

La compra incluye `id`, `sucursalId`, `origen`, `referencia`, `recibidaEn`, `registradaEn`, `proveedor` (`id` y `nombre`), `usuario` (`id` y `nombre`), `cantidadLineas`, `detalles` y, con `costos.consultar`, `importeTotal`. Cada detalle incluye `id`, `varianteId`, `presentacionId`, `escala`, `factor`, `cantidadPresentacion`, `cantidadBase`, sus `lotes` y, con permiso de costos, `importe` y `costoUnitarioBase`.

Cada lote incluye `id`, `codigo`, `referenciaProveedor`, `ubicacion`, `cantidadInicial` y `saldo`. El listado de lotes agrega `varianteId`, `escala`, `detalleCompraId`, `compraId`, `proveedor` y `recibidaEn`; `costoUnitarioBase` solo aparece con `costos.consultar`.

El listado de compras devuelve un resumen con los datos de cabecera, `cantidadLineas` e `importeTotal` cuando corresponde. Se ordena por `recibidaEn` y `id` descendentes. El listado de lotes se ordena por la fecha de recepción de la compra y el ID del lote, también descendentes. Ambos usan página 1, 20 filas por defecto y 100 como máximo.

Las consultas se limitan a la sucursal activa. Una compra o un lote de otra sede no se expone: la compra individual devuelve 404 y no aparece en los listados. `proveedorId` en el listado de compras es opcional; un filtro inexistente devuelve un listado vacío. `desde` y `hasta` son inclusivos, admiten fecha o instante UTC, y un rango invertido devuelve 400.

## Permisos y dependencias

`compras.registrar` y `compras.consultar` son claves de sucursal activa; el Administrador de sistema las obtiene por su alcance y los demás perfiles requieren concesión expresa. `inventario.consultar` conserva la concesión inicial de Vendedor, Encargado y Depósito. `costos.consultar` sigue reservado a concesiones expresas o del Administrador.

La implementación usa las tablas `productos`, `variantes` y `presentaciones` de la migración `006` y sus claves foráneas, pero no crea ni modifica un módulo de productos. Los ajustes de stock y los conteos iniciales se documentan en [inventario](inventario.md); la gestión de precios, en [precios](precios.md). Quedan pendientes de otros incrementos la administración de productos y la interfaz de compras.

## Errores y pruebas

Además de los errores comunes de la [API](api.md#rutas-de-salud), el módulo devuelve 400 por payload, fechas, campos, precisión, conversión o paginación inválidos; 403 sin permiso o sin sucursal activa; 404 por proveedor, variante, presentación o compra inexistente; 409 por proveedor, variante, presentación o producto inactivo y por huella idempotente distinta; y 500 cuando falla una operación interna, incluida la auditoría, con reversión completa.

En MariaDB 10.4.32 aislada aprobaron cinco pruebas del módulo en `aplicacion/servidor/src/modulos/compras/compras.test.ts`. Cubren permisos, validaciones, conversiones exactas, costos, creación de lotes y movimientos, conciliación de saldos, auditoría, ocultamiento de costos, idempotencia por cuerpo y cabecera, conflictos, concurrencia con la misma clave y con claves distintas, filtros por sucursal, proveedor y fechas, paginación de compras y lotes, aislamiento entre sedes y reversión completa ante fallo de auditoría. El 21/12/2026 `npm run compilar:servidor` compiló sin errores y `npm run pruebas:servidor` aprobó las 92 pruebas del servidor, incluidas las seis de inventario y las tres de precios.
