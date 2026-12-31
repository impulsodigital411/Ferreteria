# Ventas: consulta operativa y cálculo previo

`aplicacion/servidor/src/modulos/ventas/` implementa la consulta de artículos aptos para vender y el cálculo previo de una venta en la sucursal activa. Usa las tablas de catálogo, precios y stock de la [migración 006](base_datos.md#actualización-incremental) y las claves de permisos de ventas de la [migración 007](base_datos.md#actualización-incremental). No crea ventas ni reserva stock: permite armar y validar el contenido de una venta antes de confirmarla. La confirmación, los pagos, las devoluciones, los comprobantes y la interfaz de ventas quedan pendientes.

## Ubicación y responsabilidades

| Archivo | Responsabilidad |
|---|---|
| `modulos/ventas/comunes.ts` | Lectura de descuentos y recargos, constantes, redondeo en centavos, presentación de ajustes y paginación positiva. |
| `modulos/ventas/articulos.ts` | Consulta paginada de presentaciones vendibles con precio efectivo, existencia y lotes con saldo de la sucursal activa. |
| `modulos/ventas/calculo.ts` | Contrato reutilizable de cálculo: `leerSolicitudCalculoVenta`, `calcularVenta` y `presentarCalculoVenta`; conversiones, precios, lotes, disponibilidad, redondeo y prorrateo. |
| `modulos/ventas/rutas-ventas.ts` | Rutas `/api/v1/ventas/articulos` y `/api/v1/ventas/calculo-previo`, autorización y respuestas HTTP. |
| `modulos/ventas/ventas.test.ts` | Cuatro pruebas de integración con MariaDB aislada. |

`servidor.ts` registra las rutas con prefijo `/api/v1/ventas`. El módulo reutiliza la sesión, la sucursal activa, el motor de permisos, `infraestructura/decimales.ts`, `infraestructura/validaciones.ts` y el pool configurado. No agrega dependencias, migraciones, variables de entorno ni secretos.

## Rutas y permisos

Las rutas requieren sesión vigente, sucursal activa, `ventas.registrar` y `X-Proteccion-CSRF: 1`. No escriben en la base. La lectura de costos exige además `costos.consultar`; los descuentos y recargos exigen `ventas.ajustar_total`.

| Ruta | Permiso adicional | Entrada | Respuesta |
|---|---|---|---|
| `GET /api/v1/ventas/articulos` | `costos.consultar` solo para incluir costos | `busqueda`, `pagina` y `limite` opcionales por consulta | 200 con `sucursalId`, `articulos`, `pagina`, `limite` y `total`. |
| `POST /api/v1/ventas/calculo-previo` | `ventas.ajustar_total` solo si hay `descuento` o `recargo` | Renglones con presentación, cantidad y lotes; ajustes opcionales | 200 con el cálculo valorizado. |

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

El cálculo es determinista y no genera identificadores, reservas, movimientos, auditoría ni solicitudes idempotentes. Repetir la misma solicitud con los mismos datos devuelve el mismo resultado. La futura confirmación de venta deberá revalidar stock, precios y permisos, y escribir ventas, lotes, pagos y movimientos de forma transaccional y con idempotencia.

## Errores y pruebas

La implementación aprobó `npm.cmd run compilar:servidor` y cuatro pruebas de integración en `ventas.test.ts` con MariaDB aislada, ejecutadas con `FERRETERIA_PRUEBAS_MARIADB_BIN` apuntando a los binarios locales. Las pruebas verifican:

- Consulta con búsqueda, paginación, precio local o general, existencia, lotes por sucursal, artículo sin precio, exclusión de presentaciones y variantes inactivas, omisión de costos sin permiso y rechazo sin `ventas.registrar`.
- Cálculo con caja de 12 unidades, rollo de 2,5 kg, varios lotes, conversión exacta, importes `573.00`, `37.04` y total `610.04`; repetición determinista y comprobación de que no cambian ventas, movimientos de stock, solicitudes idempotentes, lotes ni existencias.
- Rechazos por presentación o lote inexistente, lote de otra sucursal o de otra variante, presentación o variante inactiva, falta de precio, cantidad no convertible, suma distinta, duplicados, saldo insuficiente individual y agregado entre renglones, y campos inválidos.
- Ajustes con y sin `ventas.ajustar_total`, combinación de descuento fijo `1.00` y recargo porcentual `7.5000` con distribución `[0.34, 0.33, 0.33]` y `[7.17, 7.16, 7.16]` y total `306.99`, descuento porcentual y recargo fijo, descuento del 100 % y rechazo de porcentajes, importes fijos y valores cero fuera de contrato.

No se aplicaron migraciones ni se modificó la base compartida. La suite completa del servidor y la interfaz no se volvieron a ejecutar para este incremento.
