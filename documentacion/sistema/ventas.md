# Ventas: consulta, cálculo previo y confirmación

`aplicacion/servidor/src/modulos/ventas/` implementa la consulta de artículos aptos para vender, el cálculo previo y la confirmación transaccional de una venta en la sucursal activa. Usa las tablas de catálogo, precios y stock de la [migración 006](base_datos.md#actualización-incremental) y las tablas y permisos de ventas y caja de la [migración 007](base_datos.md#actualización-incremental). La consulta y el cálculo no reservan stock ni escriben; la confirmación revalida todo bajo bloqueo, descuenta existencias y lotes, registra pagos y sus movimientos de caja, y conserva la venta para consulta. Las devoluciones, los comprobantes y la interfaz de ventas quedan pendientes.

## Ubicación y responsabilidades

| Archivo | Responsabilidad |
|---|---|
| `modulos/ventas/comunes.ts` | Lectura de descuentos y recargos, constantes, redondeo en centavos, presentación de ajustes y paginación positiva. |
| `modulos/ventas/articulos.ts` | Consulta paginada de presentaciones vendibles con precio efectivo, existencia y lotes con saldo de la sucursal activa. |
| `modulos/ventas/calculo.ts` | Contrato reutilizable de cálculo: `leerSolicitudCalculoVenta`, `calcularVenta` y `presentarCalculoVenta`; conversiones, precios, lotes, disponibilidad, redondeo y prorrateo. `calcularVenta` admite bloqueo de existencias y lotes para la confirmación. |
| `modulos/ventas/confirmacion.ts` | Lectura y validación de la solicitud de confirmación; idempotencia, bloqueo de sesión y stock, pagos, escritura transaccional, auditoría y consulta de la venta confirmada. |
| `modulos/ventas/rutas-ventas.ts` | Rutas `/api/v1/ventas/articulos`, `/api/v1/ventas/calculo-previo`, `/api/v1/ventas` y `/api/v1/ventas/:id`; autorización y respuestas HTTP. |
| `modulos/ventas/ventas.test.ts` | Diez pruebas de integración con MariaDB aislada. |

`servidor.ts` registra las rutas con prefijo `/api/v1/ventas`. El módulo reutiliza la sesión, la sucursal activa, el motor de permisos, `infraestructura/decimales.ts`, `infraestructura/validaciones.ts`, el contrato transaccional de `modulos/cajas/cajas.ts` y el pool configurado. No agrega dependencias, migraciones, variables de entorno ni secretos.

## Rutas y permisos

Todas las rutas requieren sesión vigente, sucursal activa y `ventas.registrar`. Las escrituras requieren además origen permitido y `X-Proteccion-CSRF: 1`. La lectura de costos exige `costos.consultar`; los descuentos y recargos exigen `ventas.ajustar_total`; la confirmación exige además `caja.cobrar`.

| Ruta | Permiso adicional | Entrada | Respuesta |
|---|---|---|---|
| `GET /api/v1/ventas/articulos` | `costos.consultar` solo para incluir costos | `busqueda`, `pagina` y `limite` opcionales por consulta | 200 con `sucursalId`, `articulos`, `pagina`, `limite` y `total`. |
| `POST /api/v1/ventas/calculo-previo` | `ventas.ajustar_total` solo si hay `descuento` o `recargo` | Renglones con presentación, cantidad y lotes; ajustes opcionales | 200 con el cálculo valorizado. |
| `POST /api/v1/ventas` | `caja.cobrar`; `ventas.ajustar_total` solo si hay ajustes | Sesión de caja abierta, renglones, ajustes opcionales, pagos y clave idempotente | 201 con la venta confirmada y cabecera `Location`. |
| `GET /api/v1/ventas/:id` | `costos.consultar` solo para incluir costos | ID de venta | 200 con la venta de la sucursal activa; 404 si es de otra sucursal. |

`pagina` es un entero positivo desde 1, `limite` es un entero entre 1 y 100 con 20 por defecto y `busqueda` admite hasta 120 caracteres. Una consulta sin permiso devuelve 403 y los parámetros fuera de contrato devuelven 400.

## Consulta de artículos

Devuelve presentaciones activas cuyos productos y variantes también están activos. La búsqueda no distingue mayúsculas y busca coincidencias parciales en el nombre del producto, el nombre y código interno de la variante, y el nombre y código de la presentación. El orden es por nombre de producto, variante, presentación e ID.

Cada artículo incluye:

- `presentacionId`, `presentacionCodigo`, `presentacionNombre`, `factor` (4 decimales), `unidadId`, `unidadCodigo` y `escala`.
- `varianteId`, `varianteCodigo`, `varianteNombre`, `productoId` y `productoNombre`.
- `precioUnitarioBase` (4 decimales) y `precioOrigen` (`sucursal`, `general` o `null`). Se prioriza la excepción local de la sucursal activa y, si no existe, el precio general. Un artículo sin precio queda visible con ambos campos en `null`.
- `existencia` de la sucursal activa (4 decimales; `0.0000` si no hay fila de existencia).
- `lotes` de la sucursal activa con `saldo > 0`, ordenados por código e ID. Cada lote incluye `id`, `codigo`, `referenciaProveedor`, `ubicacion` y `saldo`. El costo unitario base solo se incluye con `costos.consultar`.

La consulta no reserva stock y refleja el estado confirmado al momento de leer. Las existencias y saldos pueden cambiar antes de confirmar una venta.

## Cálculo previo

### Solicitud

```json
{
  "lineas": [
    {
      "presentacionId": "12",
      "cantidad": "0.5000",
      "lotes": [
        { "loteId": "31", "cantidad": "2.0000" },
        { "loteId": "32", "cantidad": "4.0000" }
      ]
    }
  ],
  "descuento": { "tipo": "porcentaje", "valor": "10.0000" },
  "recargo": { "tipo": "fijo", "valor": "2.50" }
}
```

- `lineas` es obligatorio y contiene entre 1 y 500 renglones.
- Cada renglón exige `presentacionId`, `cantidad` y `lotes` (entre 1 y 500 lotes, sin lotes repetidos en el mismo renglón). El total de selecciones de lote no puede superar 2000.
- `cantidad` es la cantidad en unidades de la presentación, con hasta 4 decimales y mayor que cero. Se convierte a unidades base con el factor de la presentación: `cantidadBase = cantidad * factor`. El resultado debe ser entero para unidades que no admiten fracción y no puede superar los límites decimales admitidos.
- Cada lote se selecciona explícitamente. La suma de las cantidades de sus lotes, expresadas en unidades base con hasta 4 decimales, debe ser exactamente `cantidadBase`. No se aplica FIFO ni asignación automática.
- `descuento` y `recargo` son opcionales y aceptan `{ "tipo": "porcentaje" | "fijo", "valor": "..." }`. Porcentaje admite hasta 4 decimales y debe ser mayor que cero; para descuentos no puede superar `100`. El importe fijo admite hasta 2 decimales y debe ser mayor que cero. Ambos ajustes pueden coexistir.
- Los campos desconocidos, los tipos inválidos y los valores negativos o con más decimales devuelven 400.

### Validaciones de negocio

Dentro de la transacción de lectura se verifica que la presentación exista y que la presentación, la variante y el producto estén activos. Cada presentación debe tener precio efectivo de la sucursal activa o general. Los lotes deben existir, pertenecer a la sucursal activa, corresponder a la variante y escala del renglón y tener saldo suficiente.

La suma de cantidades base por variante no puede superar la existencia de la sucursal, incluso cuando la misma variante aparece en varios renglones o cuando un lote se repite entre renglones. La suma de cantidades seleccionadas sobre un mismo lote tampoco puede superar su saldo. Los errores de recursos inexistentes o ajenos a la sucursal devuelven 404; la presentación inactiva, la falta de precio, el lote incoherente, la suma de lotes diferente de la cantidad base y el stock o saldo insuficiente devuelven 409.

### Importes y redondeo

Los importes se calculan con `BigInt` en centavos y los precios en unidades base con escala 4:

- Importe bruto del renglón: `redondear((cantidadBase * precioUnitarioBase) / 1 000 000)` en centavos, con redondeo comercial hacia arriba en el medio.
- Subtotal: suma de los importes brutos redondeados de todos los renglones.
- Descuento o recargo porcentual: `redondear((subtotal * valorPorcentaje) / 1 000 000)` en centavos; `valorPorcentaje` usa escala 4, de modo que `10.0000` representa `10 %`.
- Descuento o recargo fijo: el importe enviado, convertido exactamente a centavos.
- Total: `subtotal - descuento + recargo`.

El descuento no puede superar el subtotal. Un ajuste con valor positivo cuyo importe redondeado sea cero devuelve 409, al igual que un ajuste sobre un subtotal cero. Los desbordes de los topes de importes devuelven 409.

Cuando hay ajustes, el importe total de cada uno se distribuye entre los renglones en proporción a sus importes brutos, usando cuotas enteras y asignando los centavos restantes por mayor resto. Los empates se resuelven por el orden ascendente del renglón. El total de cada renglón es `importeBruto - descuentoAsignado + recargoAsignado`. La suma de los totales de los renglones coincide siempre con el total informado.

### Respuesta

La respuesta incluye `sucursalId`, `cantidadLineas`, `lineas`, `subtotal`, `descuento`, `recargo` y `total`. Los importes monetarios se presentan como texto con 2 decimales; cantidades, factores y precios, con 4 decimales. Cada renglón informa `presentacionId`, códigos y nombres de presentación, variante y producto, `escala`, `factor`, `cantidadPresentacion`, `cantidadBase`, `precioUnitarioBase`, `precioOrigen`, `importeBruto`, `descuento`, `recargo`, `total` y `lotes`. Cada lote devuelve `id`, `codigo`, `ubicacion` y `cantidad`.

Los ajustes de la respuesta son `null` o `{ tipo, valor, importe }`; `valor` se normaliza a 4 decimales e `importe` a 2. Con `costos.consultar`, cada lote agrega `costoUnitarioBase` (4 decimales) tomado del detalle de compra; sin ese permiso el campo no se incluye. Los costos son una instantánea para el cálculo y no reemplazan el costo que se registre al confirmar.

El cálculo es determinista y no genera identificadores, reservas, movimientos, auditoría ni solicitudes idempotentes. Repetir la misma solicitud con los mismos datos devuelve el mismo resultado.

## Confirmación de venta

`POST /api/v1/ventas` confirma una venta en una sola transacción. Revalida la sesión de caja, el stock, los lotes, los precios y los permisos, y escribe la venta, sus detalles, salidas de lotes, pagos, movimientos de stock, movimientos de caja y auditoría. Si falla cualquier paso, incluida la auditoría o el pago, se revierte todo, también la reserva idempotente.

### Solicitud

```json
{
  "sesionCajaId": "7",
  "lineas": [
    {
      "presentacionId": "12",
      "cantidad": "0.5000",
      "lotes": [
        { "loteId": "31", "cantidad": "2.0000" },
        { "loteId": "32", "cantidad": "4.0000" }
      ]
    }
  ],
  "descuento": { "tipo": "porcentaje", "valor": "10.0000" },
  "recargo": { "tipo": "fijo", "valor": "10.00" },
  "pagos": [
    { "medio": "efectivo", "importe": "200.00" },
    { "medio": "transferencia", "importe": "150.00" },
    { "medio": "tarjeta", "importe": "200.00" }
  ],
  "claveIdempotencia": "venta-2027-01-01-001"
}
```

- `sesionCajaId` debe identificar una sesión de caja abierta de la sucursal activa.
- `lineas`, `descuento` y `recargo` usan las mismas reglas, límites y errores que el cálculo previo.
- `pagos` es obligatorio. Cada pago tiene `medio` (`efectivo`, `transferencia` o `tarjeta`) e `importe` positivo con hasta dos decimales; no se admite el mismo medio dos veces. La suma debe ser exactamente el total de la venta. Si el total es cero, `pagos` debe ser `[]` y no se genera movimiento de caja.
- La clave idempotente puede enviarse en `claveIdempotencia` o en `Idempotency-Key`; si se envían ambas deben coincidir. Se recorta y admite ASCII imprimible de hasta 96 caracteres.
- Los campos desconocidos y los tipos, decimales o combinaciones inválidas devuelven 400. La falta de `caja.cobrar`, de `ventas.registrar` o, cuando hay ajustes, de `ventas.ajustar_total` devuelve 403.

### Transacción, idempotencia y concurrencia

La operación reserva `operacion = 'venta'` en `solicitudes_idempotentes` con huella SHA-256 normalizada de sesión, líneas, ajustes y pagos. Un reintento con la misma clave y huella devuelve la venta original con 201 sin duplicar efectos. La misma clave con otra huella devuelve 409. Si la reserva previa no tiene venta asociada, se devuelve 409.

Después bloquea la sesión abierta de la sucursal (`bloquearSesionCajaAbierta`), recalcula la venta con bloqueo de existencias por variante y de lotes por ID, y verifica los pagos antes de escribir. Un lote o una presentación inexistente o ajeno a la sucursal devuelve 404; una sesión ajena también devuelve 404 y una sesión cerrada devuelve 409. La falta de stock o de saldo de lote devuelve 409.

La escritura inserta la venta, los detalles y `salida_lotes` con el costo unitario del lote; actualiza existencias y saldos de lotes y registra un movimiento de stock `salida` por lote con la suma de sus cantidades en la venta. Comprueba que la existencia resultante concilie con la suma de saldos de los lotes. Por cada pago inserta la fila de `pagos`, que identifica caja, sucursal y responsable, y llama a `registrarMovimientoCajaVinculado` para crear el ingreso de caja y su auditoría `caja.cobrar` en la misma transacción. Finalmente registra `ventas.registrar` con entidad `venta`, guarda `{ ventaId }` como resultado idempotente y consulta la venta confirmada.

La respuesta 201 incluye la venta completa: `id`, `sucursalId`, `sesionCajaId`, `vendedor`, `cantidadLineas`, `subtotal`, `descuento`, `recargo`, `total`, `confirmadaEn`, `lineas` con sus lotes y `pagos` con el cobrador y el movimiento de caja vinculado. La cabecera `Location` apunta a `/api/v1/ventas/:id`. Los costos de lote solo se incluyen con `costos.consultar`.

`GET /api/v1/ventas/:id` devuelve la misma representación de una venta de la sucursal activa sin modificar datos; una venta de otra sucursal o inexistente devuelve 404. No existen todavía devoluciones, anulaciones ni comprobantes internos.

## Errores y pruebas

La implementación aprobó `npm.cmd run compilar:servidor` y diez pruebas de integración en `ventas.test.ts` con MariaDB aislada, ejecutadas con `FERRETERIA_PRUEBAS_MARIADB_BIN` apuntando a los binarios locales. Las cuatro primeras cubren consulta y cálculo:

- Consulta con búsqueda, paginación, precio local o general, existencia, lotes por sucursal, artículo sin precio, exclusión de presentaciones y variantes inactivas, omisión de costos sin permiso y rechazo sin `ventas.registrar`.
- Cálculo con caja de 12 unidades, rollo de 2,5 kg, varios lotes, conversión exacta, importes `573.00`, `37.04` y total `610.04`; repetición determinista y comprobación de que no cambian ventas, movimientos de stock, solicitudes idempotentes, lotes ni existencias.
- Rechazos por presentación o lote inexistente, lote de otra sucursal o de otra variante, presentación o variante inactiva, falta de precio, cantidad no convertible, suma distinta, duplicados, saldo insuficiente individual y agregado entre renglones, y campos inválidos.
- Ajustes con y sin `ventas.ajustar_total`, combinación de descuento fijo `1.00` y recargo porcentual `7.5000` con distribución `[0.34, 0.33, 0.33]` y `[7.17, 7.16, 7.16]` y total `306.99`, descuento porcentual y recargo fijo, descuento del 100 % y rechazo de porcentajes, importes fijos y valores cero fuera de contrato.

Las seis pruebas de confirmación verifican:

- Venta con descuento y recargo, dos lotes, tres medios de pago, total `550.00`, stock y saldos actualizados, una salida de stock por lote, tres movimientos de caja vinculados, auditoría `ventas.registrar` y `caja.cobrar`, resultado idempotente, consulta individual con y sin costos y aislamiento por sucursal.
- Reintento secuencial con la misma clave y huella, devolución de la misma venta con 201, conflicto 409 con otra huella y conteo de efectos sin duplicados.
- Rechazos por falta de `caja.cobrar`, `ventas.ajustar_total` o `ventas.registrar`, clave ausente o distinta entre cuerpo y cabecera, campos desconocidos, pagos vacíos o con importe incorrecto, medio duplicado, importe no positivo o con exceso de decimales, sesión inexistente, de otra sucursal o cerrada, y stock insuficiente; los contadores y saldos permanecen sin cambios.
- Reversión completa ante un fallo en el alta del pago mediante el disparador `trg_fallo_pago_venta_prueba`: stock, pagos, movimientos, solicitudes y auditoría quedan como antes, y el reintento con la misma clave confirma la venta.
- Venta con total cero, `pagos: []`, sin movimientos de caja.
- Concurrencia de dos ventas por la última unidad en dos sesiones: resultados `[201, 409]`, una sola venta y stock final cero.

El 01/01/2027 se ejecutó la suite completa con MariaDB 10.4.32 aislada: `npm.cmd run pruebas:servidor` aprobó 151 pruebas, incluidas las diez de `ventas.test.ts`; `npm.cmd run compilar` compiló servidor e interfaz. También se corrigió la prueba de vigencia de precios para no depender del año calendario y se fijó `hookTimeout` de Vitest en 30 segundos. No se aplicaron migraciones ni se modificó la base compartida.

La verificación HTTP de la URL publicada encontró que `/api/v1/salud` y `/api/v1/salud/base-datos` responden 200 con versión `0.0.03` y commit `afa7548`, pero `/api/v1/cajas`, `/api/v1/ventas/articulos` y `/api/v1/ventas/calculo-previo` devuelven 404 con `Ruta no encontrada`: el backend desplegado no incluye los módulos de ventas y cajas. La validación pública de la confirmación queda bloqueada por ese despliegue y por la ausencia de una sesión autenticada; no se forjaron sesiones ni se modificó la base compartida.
