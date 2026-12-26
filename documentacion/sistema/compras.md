# Compras, recepción y lotes

`aplicacion/servidor/src/modulos/compras/` implementa la recepción de mercadería mediante compras y adjuntos privados opcionales, y `aplicacion/servidor/src/modulos/inventario/` expone los lotes resultantes y el resto de las operaciones de [inventario](inventario.md). `aplicacion/interfaz/src/modulos/compras/Compras.tsx` provee la interfaz administrativa de historial, recepción, detalle y adjuntos. Usa las tablas de inventario creadas por la migración `006`, el motor de [permisos](permisos.md), la [auditoría transaccional](auditoria.md), la aritmética exacta de `infraestructura/decimales.ts` y un procesador de imágenes configurable (`sharp` o ImageMagick). No incluye ventas, administración de productos ni la gestión de [precios](precios.md).

## Rutas

Todas las rutas requieren sesión vigente, `X-Proteccion-CSRF: 1` y la sucursal activa de la sesión. Los IDs son cadenas decimales positivas.

| Ruta | Permiso | Entrada | Respuesta |
|---|---|---|---|
| `POST /api/v1/compras` | `compras.registrar` | Cuerpo de recepción y `claveIdempotencia` en el cuerpo o cabecera `Idempotency-Key` | 201 con la compra y cabecera `Location`. Un reintento idempotente devuelve 201 con la misma compra y `Location`. |
| `GET /api/v1/compras` | `compras.consultar` | `proveedorId`, `desde`, `hasta`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `compras`, `pagina`, `limite` y `total`. |
| `GET /api/v1/compras/:id` | `compras.consultar` | ID de compra | 200 con la compra y sus líneas y lotes. |
| `POST /api/v1/compras/:id/adjuntos` | `compras.registrar` | Cuerpo binario crudo con `Content-Type: image/jpeg`, `image/png` o `image/webp`, hasta 10 MiB | 201 con los metadatos del adjunto y `Location` hacia su contenido. Cada solicitud crea un adjunto nuevo. |
| `GET /api/v1/compras/:id/adjuntos` | `compras.consultar_adjuntos` y `auditoria.consultar_avanzada` | ID de compra | 200 con `compraId`, `sucursalId`, `adjuntos` y `total`. |
| `GET /api/v1/compras/:id/adjuntos/:adjuntoId/contenido` | `compras.consultar_adjuntos` y `auditoria.consultar_avanzada` | IDs de compra y adjunto | 200 con la imagen procesada y `Content-Disposition: inline`; 404 si no pertenece a la compra o sede activa. |
| `GET /api/v1/inventario/lotes` | `inventario.consultar` | `varianteId`, `pagina` y `limite` opcionales | 200 con `sucursalId`, `lotes`, `pagina`, `limite` y `total`. |

La configuración CORS admite la cabecera `Idempotency-Key` desde el origen de la interfaz y expone `Content-Disposition`. La carga de adjuntos no usa `multipart/form-data` ni conserva el nombre original. `FERRETERIA_ADJUNTOS_DIR` configura el directorio privado y se documenta en la [configuración de la API](api.md#conexión-y-configuración).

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

## Adjuntos privados de compra

`procesamiento-imagenes.ts` selecciona el procesador y valida, procesa y serializa la cola; `procesador-sharp.ts` y `procesador-imagemagick.ts` implementan cada motor; `reglas-imagenes.ts` define límites, formatos, errores y validaciones; y `muestras-imagenes.ts` contiene las muestras estáticas del preflight. `adjuntos-almacenamiento.ts` conserva la escritura y lectura privada, y `adjuntos.ts` coordina la transacción, `adjuntos_compra`, la auditoría y el acceso al archivo. `rutas-compras.ts` declara las rutas y registra un parser binario propio para los tres tipos admitidos, con límite de cuerpo de 10 MiB en la ruta.

- La compra debe existir en la sucursal activa. La carga, el listado y la descarga comparten ese filtro; una compra o un adjunto de otra sede devuelve 404 sin exponer su existencia. El listado y la descarga exigen además `auditoria.consultar_avanzada`.
- `FERRETERIA_PROCESADOR_IMAGENES` acepta `sharp` (predeterminado) o `imagemagick`; `FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS` limita cada imagen entre 100 y 60000 ms (predeterminado 20000). El preflight de [infraestructura](infraestructura.md#procesador-de-imágenes-en-antix) comprueba CPU, binarios y muestras antes de desplegar. En antiX se usa `imagemagick` porque el Celeron 430 no declara SSE4.1/SSE4.2/AVX y `sharp` provoca SIGILL.
- Se exige un MIME declarado admitido y que el formato real coincida con el declarado: JPEG, PNG o WebP. Se rechazan cuerpos vacíos, archivos corruptos o truncados, imágenes animadas o multipágina, lados mayores a 8192 píxeles y más de 40 000 000 píxeles. Un tamaño de entrada mayor a 10 MiB devuelve 413 y un tipo no admitido, 415.
- Se conserva el formato declarado. La imagen se auto-orienta según EXIF, se recomprime y se despoja de metadatos: JPEG se aplana sobre blanco y usa calidad 80, submuestreo 4:2:0 y salida progresiva en `sharp` (MozJPEG) o equivalente con `-interlace Plane` en ImageMagick; PNG usa compresión 9 con filtrado adaptativo y conserva alfa; WebP usa calidad 80, calidad de alfa 80 y esfuerzo 4. Si la salida supera 10 MiB se rechaza con 413.
- ImageMagick se ejecuta sin shell y con entorno sanitizado, límites de memoria 256 MiB, mapa 512 MiB, disco 256 MiB, área 40 000 000 píxeles, ancho/alto 8192 y tiempo en segundos; al vencer el límite total de la aplicación se mata el proceso y se responde 503. `magick` se usa si existe; en ImageMagick 6 se detectan `identify` y `convert`. `sharp` se importa dinámicamente solo cuando está seleccionado, con concurrencia 1 y caché desactivada. La cola de ambos motores atiende una imagen por vez.
- La clave de almacenamiento es un `base64url` de 32 caracteres generado con 24 bytes aleatorios, sin relación con el nombre original ni con los IDs. Ningún procesador conserva el nombre del archivo. El SHA-256 del contenido procesado se guarda en `huella` como 32 bytes y también se devuelve en hexadecimal.
- El directorio predeterminado es `aplicacion/servidor/almacenamiento-privado/adjuntos-compra`, queda fuera de `aplicacion/interfaz` y está ignorado por Git. `FERRETERIA_ADJUNTOS_DIR` permite cambiarlo; las rutas relativas se resuelven desde `aplicacion/servidor` y se rechaza cualquier destino dentro de la interfaz pública, superpuesto con la interfaz estática o con NUL. El despliegue versionado exige un directorio absoluto, existente y fuera de `releases`, con respaldo coordinado con la base: restaurar solo la base o solo el directorio deja adjuntos inconsistentes.
- Cada archivo se escribe primero como `.temporal-<uuid>` con permisos `0600`, se sincroniza y se renombra de forma atómica a su clave. El alta y su evento de auditoría se registran en la transacción antes de escribir el archivo; si la escritura o el renombrado fallan, se elimina el temporal y la transacción revierte fila y auditoría. Si el archivo se altera o falta, la descarga responde 500 sin devolver bytes ni registrar una descarga exitosa.
- La descarga compara tamaño y SHA-256 con `timingSafeEqual`, responde `Content-Type` del formato, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff` y `Cache-Control: private, no-store`. El listado y la descarga no incluyen costos, importes, clave de almacenamiento ni rutas.
- La auditoría registra el alta como `compras.registrar` con entidad `adjunto_compra` y detalle `{ operacion: 'alta', adjunto: { compraId, formato, bytes, huella } }`; el listado como `compras.consultar_adjuntos` con entidad `compra` y `{ operacion: 'consulta' }`; y la descarga con entidad `adjunto_compra` y `{ operacion: 'descarga', adjunto }`. No guarda claves, rutas, nombres originales ni contenido.

## Permisos y dependencias

`compras.registrar`, `compras.consultar` y `compras.consultar_adjuntos` son claves de sucursal activa; el Administrador de sistema las obtiene por su alcance y los demás perfiles requieren concesión expresa. La carga de adjuntos exige `compras.registrar`; el listado y la descarga exigen `compras.consultar_adjuntos` y `auditoria.consultar_avanzada`. `inventario.consultar` conserva la concesión inicial de Vendedor, Encargado y Depósito. `costos.consultar` sigue reservado a concesiones expresas o del Administrador.

La implementación usa las tablas `productos`, `variantes` y `presentaciones` de la migración `006` y sus claves foráneas, pero no crea ni modifica un módulo de productos. Los ajustes de stock y los conteos iniciales se documentan en [inventario](inventario.md); la gestión de precios, en [precios](precios.md). La interfaz de compras usa IDs numéricos manuales para proveedor, variante, presentación y lote porque la API de productos aún no está integrada; muestra avisos explícitos y no simula búsqueda asistida. `/api/v1/acceso/contexto` expone `compras`, `comprasRegistrar` y `comprasAdjuntos`, y la interfaz usa esas capacidades para mostrar el historial, el alta y los adjuntos. Queda pendiente de otro incremento la administración de productos.

## Errores y pruebas

Además de los errores comunes de la [API](api.md#rutas-de-salud), el módulo devuelve 400 por payload, fechas, campos, precisión, conversión, imagen inválida o paginación inválida; 403 sin permiso o sin sucursal activa; 404 por proveedor, variante, presentación, compra o adjunto inexistente; 409 por proveedor, variante, presentación o producto inactivo y por huella idempotente distinta; 413 por adjunto de entrada o procesado mayor a 10 MiB; 415 por tipo de adjunto no admitido; 503 cuando el procesador de imágenes no está disponible o vence el tiempo máximo; y 500 cuando falla una operación interna, incluida la auditoría o la lectura de un archivo alterado, con reversión completa de la escritura correspondiente.

En MariaDB 10.4.32 aislada aprobaron cinco pruebas del módulo en `aplicacion/servidor/src/modulos/compras/compras.test.ts`. Cubren permisos, validaciones, conversiones exactas, costos, creación de lotes y movimientos, conciliación de saldos, auditoría, ocultamiento de costos, idempotencia por cuerpo y cabecera, conflictos, concurrencia con la misma clave y con claves distintas, filtros por sucursal, proveedor y fechas, paginación de compras y lotes, aislamiento entre sedes y reversión completa ante fallo de auditoría.

## Interfaz de compras y adjuntos

`aplicacion/interfaz/src/modulos/compras/Compras.tsx` ofrece el historial paginado con filtros por proveedor y fechas, el alta de recepción con líneas dinámicas y clave idempotente, el detalle con costos condicionales y lotes, y el panel de adjuntos. La recepción acepta hasta 500 líneas y conserva la clave durante los reintentos del formulario. Los campos de importe y costo se muestran solo cuando la respuesta incluye esos datos. El detalle permite consultar adjuntos explícitamente, cargar imágenes JPEG, PNG o WebP validadas también en el cliente hasta 10 MiB y previsualizarlas mediante blobs revocados al desmontar. Los 413 y 415 tienen mensajes específicos. La sección se muestra con `compras` o `comprasRegistrar`; el historial y el detalle requieren `compras`, el alta `comprasRegistrar`, la carga de adjuntos `comprasRegistrar` y la consulta y descarga `comprasAdjuntos`. Una ruta directa sin capacidad queda restringida y la API revalida con 403.

En `aplicacion/servidor/src/modulos/compras/adjuntos.test.ts` se actualizaron las pruebas para usar muestras estáticas sin importar `sharp` al cargar el archivo; las pruebas de procesamiento se ejecutan con `sharp` (y también con ImageMagick cuando está instalado y el entorno no fuerza un único motor). Verifican JPEG, PNG y WebP; orientación y eliminación de metadatos; rechazo de MIME incoherente, daño, animación, dimensiones y tamaño excedidos; límite exacto de 10 MiB; tiempo máximo; validación de páginas y píxeles; preflight del procesador configurado; permisos y aislamiento entre sedes; listado sin claves ni costos; hash, archivo, auditoría y cabeceras de descarga; alteración del archivo; y reversión completa cuando falla el almacenamiento. El 25/12/2026 `npm run compilar:servidor` compiló sin errores, las pruebas focalizadas de configuración y adjuntos aprobaron 25 casos con 3 integraciones omitidas por no disponer de MariaDB aislada en esa ejecución y la suite completa del servidor aprobó 56 casos con 73 omitidos por la misma causa; el preflight con `sharp` respondió OK en Windows y el preflight con `imagemagick` sin binarios respondió con error explícito. La validación real de ImageMagick queda pendiente en antiX. El 21/12/2026 la suite completa del servidor había aprobado 98 pruebas, incluidas las cinco de compras, las cinco de adjuntos, las seis de inventario y las tres de precios. El 23/12/2026 Playwright aprobó el historial, la recepción, el detalle con lotes, la carga y previsualización de un adjunto y la consulta del historial del proveedor con importes visibles; la interfaz compiló sin errores y Vitest aprobó 4 pruebas, incluida la carga binaria y la descarga con cookie y CSRF. El 25/12/2026 la prueba E2E limitada de compras verificó que sin permisos se oculten historial, alta y adjuntos, que no se expongan costos y que `GET/POST /api/v1/compras/:id/adjuntos` responda 403; la suite completa aprobó 9 recorridos.
