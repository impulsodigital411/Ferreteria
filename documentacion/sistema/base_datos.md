# Base de datos

Esquema para MariaDB 10.4 e InnoDB. La fotografía incluye `_migraciones`, diez tablas de la base segura, veinte tablas de inventario interno y doce tablas de ventas y caja con sus datos iniciales. La migración 003 crea la base segura, la 004 carga la matriz inicial de permisos, la 005 habilita la administración, la 006 incorpora inventario y la 007 incorpora ventas, pagos, cajas, arqueos y devoluciones. [Esquema consolidado](../../database/schema.sql) · [Actualización incremental](#actualización-incremental).

Cada usuario tiene un único perfil obligatorio. Un perfil puede estar asignado a varios usuarios. Los permisos o restricciones de `usuario_permisos` tienen precedencia sobre las reglas del perfil. El motor aplica primero las restricciones del Administrador de sistema y deniega por defecto cuando no existe regla efectiva. [Matriz inicial aprobada](permisos.md#matriz-inicial-aprobada).

## Diccionario de datos

Los IDs nuevos son `BIGINT UNSIGNED`. Las fechas nuevas de creación, asignación y auditoría usan `DATETIME(6)` en UTC. El esquema usa `utf8mb4_spanish_ci` para textos generales. Los códigos técnicos marcados con `ascii_bin` distinguen mayúsculas y minúsculas.

### Registro de migraciones

| Tabla y columna | Tipo y nulabilidad | Propósito |
|---|---|---|
| `_migraciones.id` | `INT`, PK autoincremental | Identificador interno del registro, independiente del prefijo del archivo. |
| `_migraciones.nombre` | `VARCHAR(190)`, obligatorio y único | Nombre exacto del archivo incorporado. |
| `_migraciones.aplicada_en` | `DATETIME`, obligatorio, `CURRENT_TIMESTAMP` | Fecha registrada por la definición histórica. |

### Sucursales, usuarios y permisos

| Tabla y columna | Tipo y nulabilidad | Propósito |
|---|---|---|
| `sucursales.id` | `BIGINT UNSIGNED`, PK autoincremental | Identidad estable de la sede para módulos presentes y futuros. |
| `sucursales.codigo` | `VARCHAR(32)` ASCII binario, obligatorio y único | Código no vacío de sucursal. |
| `sucursales.nombre` | `VARCHAR(120)`, obligatorio | Nombre visible no vacío. |
| `sucursales.activa` | `TINYINT UNSIGNED`, obligatorio, inicial `1` | Estado de la sede. Admite `0` o `1`. |
| `sucursales.creada_en` | `DATETIME(6)`, obligatorio, UTC por defecto | Alta de la sede. |
| `perfiles.id` | `BIGINT UNSIGNED`, PK autoincremental | Identidad estable del perfil. |
| `perfiles.codigo` | `VARCHAR(48)` ASCII binario, obligatorio y único | Código no vacío del perfil. |
| `perfiles.nombre` | `VARCHAR(120)`, obligatorio | Nombre visible no vacío. |
| `perfiles.descripcion` | `VARCHAR(255)`, opcional | Descripción del perfil. |
| `perfiles.activo` | `TINYINT UNSIGNED`, obligatorio, inicial `1` | Estado del perfil. Admite `0` o `1`. |
| `permisos.id` | `BIGINT UNSIGNED`, PK autoincremental | Identidad de la acción autorizable. |
| `permisos.modulo` | `VARCHAR(64)` ASCII binario, obligatorio | Módulo no vacío del catálogo. |
| `permisos.accion` | `VARCHAR(64)` ASCII binario, obligatorio | Acción no vacía. El par módulo y acción es único. |
| `permisos.descripcion` | `VARCHAR(255)`, opcional | Descripción del permiso. |
| `usuarios.id` | `BIGINT UNSIGNED`, PK autoincremental | Identidad individual y referencia histórica del actor. |
| `usuarios.perfil_id` | `BIGINT UNSIGNED`, FK obligatoria | Perfil existente del usuario. Varios usuarios pueden referenciar el mismo perfil. |
| `usuarios.nombre_usuario` | `VARCHAR(100)`, obligatorio y único | Identificador no vacío de ingreso. La colación de la tabla compara sin distinguir mayúsculas. |
| `usuarios.nombre` | `VARCHAR(120)`, obligatorio | Nombre visible no vacío. |
| `usuarios.contrasena_hash` | `VARCHAR(255)` ASCII binario, obligatorio | Huella `scrypt` codificada con versión y sal aleatoria. |
| `usuarios.activo` | `TINYINT UNSIGNED`, obligatorio, inicial `1` | Baja lógica o usuario habilitado. Admite `0` o `1`. |
| `usuarios.creado_en` | `DATETIME(6)`, obligatorio, UTC por defecto | Alta del usuario. |
| `perfil_permisos.perfil_id` | `BIGINT UNSIGNED`, parte de PK y FK | Perfil destinatario. |
| `perfil_permisos.permiso_id` | `BIGINT UNSIGNED`, parte de PK y FK | Acción del catálogo. |
| `perfil_permisos.efecto` | `VARCHAR(8)` ASCII binario, obligatorio | Valor `conceder` o `denegar`. |
| `usuario_permisos.usuario_id` | `BIGINT UNSIGNED`, parte de PK y FK | Usuario destinatario de la excepción. |
| `usuario_permisos.permiso_id` | `BIGINT UNSIGNED`, parte de PK y FK | Acción del catálogo. |
| `usuario_permisos.efecto` | `VARCHAR(8)` ASCII binario, obligatorio | Valor `conceder` o `denegar`. |

### Asignaciones y sesiones

| Tabla y columna | Tipo y nulabilidad | Propósito |
|---|---|---|
| `usuario_sucursales.usuario_id` | `BIGINT UNSIGNED`, parte de PK y FK | Empleado asignado. |
| `usuario_sucursales.sucursal_id` | `BIGINT UNSIGNED`, parte de PK y FK | Sede asignada. |
| `usuario_sucursales.asignada_en` | `DATETIME(6)`, obligatorio, UTC por defecto | Inicio de la asignación registrada. |
| `usuario_sucursales.revocada_en` | `DATETIME(6)`, opcional | Fin de la asignación. Cuando existe, es igual o posterior al inicio. |
| `sesiones.id` | `BIGINT UNSIGNED`, PK autoincremental | Identidad de cada sesión individual. |
| `sesiones.usuario_id` | `BIGINT UNSIGNED`, obligatorio, parte de FK | Titular de la sesión. |
| `sesiones.sucursal_activa_id` | `BIGINT UNSIGNED`, obligatorio, parte de FK | Única sede activa de la sesión. Junto al usuario referencia la asignación. |
| `sesiones.sucursal_activa_desde` | `DATETIME(6)`, opcional | Instante UTC del último cambio de sede. Si falta, se usa `creada_en` para validar la antigüedad de la asignación. |
| `sesiones.token_hash` | `VARBINARY(64)`, obligatorio y único | Huella binaria de 32 a 64 bytes. El token original permanece fuera de la base. |
| `sesiones.creada_en` | `DATETIME(6)`, obligatorio, UTC por defecto | Inicio de sesión y referencia del límite absoluto. |
| `sesiones.expira_en` | `DATETIME(6)`, obligatorio | Vencimiento por actividad, renovable hasta el límite absoluto y posterior al inicio. |
| `sesiones.revocada_en` | `DATETIME(6)`, opcional | Cierre o reemplazo de la sesión, en una fecha igual o posterior al inicio. |

### Configuraciones y auditoría

| Tabla y columna | Tipo y nulabilidad | Propósito |
|---|---|---|
| `configuraciones.id` | `BIGINT UNSIGNED`, PK autoincremental | Identificador para auditoría y lectura. |
| `configuraciones.sucursal_id` | `BIGINT UNSIGNED`, FK opcional | Sede del valor. `NULL` representa el ámbito general. |
| `configuraciones.clave` | `VARCHAR(100)` ASCII binario, obligatorio | Clave no vacía. Debe ser única en su ámbito. |
| `configuraciones.ambito_unico` | `VARCHAR(21)` ASCII binario y generado persistente | `g` para general y `s` seguido del ID para sucursal. La combinación con la clave controla la unicidad incluso con sede nula. |
| `configuraciones.valor` | `JSON`, obligatorio | Valor con sintaxis JSON válida. El consumidor valida el tipo y dominio admitidos por cada clave. Reservado para configuración funcional. |
| `configuraciones.version` | `BIGINT UNSIGNED`, obligatorio, inicial `1` | Versión positiva para actualizaciones controladas. El consumidor verifica e incrementa la versión. |
| `configuraciones.actualizada_en` | `DATETIME(6)`, obligatorio, UTC por defecto | Última modificación. El consumidor debe informarla en las actualizaciones. |
| `eventos_auditoria.id` | `BIGINT UNSIGNED`, PK autoincremental | Identificador del evento. |
| `eventos_auditoria.usuario_id` | `BIGINT UNSIGNED`, FK obligatoria | Actor identificado de la operación. |
| `eventos_auditoria.sucursal_id` | `BIGINT UNSIGNED`, FK opcional | Sede histórica. `NULL` sirve para eventos generales. |
| `eventos_auditoria.tipo` | `VARCHAR(96)` ASCII binario, obligatorio | Código no vacío del tipo de operación. |
| `eventos_auditoria.entidad` | `VARCHAR(64)` ASCII binario, obligatorio | Tipo no vacío de recurso referenciado. |
| `eventos_auditoria.referencia` | `VARCHAR(128)` con colación binaria, obligatorio | Identificador no vacío del recurso. Se vincula con `entidad` para consultas transversales. |
| `eventos_auditoria.ocurrido_en` | `DATETIME(6)`, obligatorio, UTC por defecto | Momento del evento. |
| `eventos_auditoria.motivo` | `VARCHAR(255)`, opcional | Motivo cuando corresponde a la operación. |
| `eventos_auditoria.detalle` | `JSON`, opcional | Cambios permitidos y datos de contexto. Excluir contraseñas, tokens y secretos. |

## Relaciones y restricciones

```mermaid
erDiagram
    _migraciones {
        int id PK
        varchar nombre UK
    }
    sesiones {
        bigint id PK
        bigint usuario_id FK
        bigint sucursal_activa_id FK
        datetime sucursal_activa_desde
    }
    perfiles ||--o{ usuarios : asigna
    perfiles ||--o{ perfil_permisos : tiene
    permisos ||--o{ perfil_permisos : identifica
    usuarios ||--o{ usuario_permisos : tiene
    permisos ||--o{ usuario_permisos : identifica
    usuarios ||--o{ usuario_sucursales : recibe
    sucursales ||--o{ usuario_sucursales : autoriza
    usuario_sucursales ||--o{ sesiones : contextualiza
    sucursales |o--o{ configuraciones : delimita
    usuarios ||--o{ eventos_auditoria : origina
    sucursales |o--o{ eventos_auditoria : contextualiza
```

- Las FK usan `RESTRICT` para proteger referencias existentes. Las tablas asociativas tienen PK compuestas por sus dos referencias.
- Registrar el perfil antes de dar de alta al usuario. `fk_usuarios_perfil` exige un perfil existente e impide eliminarlo mientras haya usuarios asignados. La asignación admite cambios a otro perfil existente.
- Una sesión apunta a un par usuario y sucursal registrado. El servicio comprueba vigencia, usuario activo, perfil activo, sede activa y asignación vigente antes de renovar la sesión. El cierre conserva la fila histórica y registra la revocación. [Vigencia de las sesiones](autenticacion.md#persistencia-y-vigencia).
- La unicidad de configuraciones admite un valor general y uno por sede para la misma clave. El servicio de configuración resuelve el valor efectivo y actualiza la versión de manera atómica. La tabla se reserva para configuración funcional. [Configuración del negocio](configuracion.md#precedencia-y-concurrencia).
- Los disparadores `impedir_edicion_evento` e `impedir_borrado_evento` bloquean `UPDATE` y `DELETE` en auditoría. Registrar el evento junto con la operación de negocio. Los permisos DDL quedan reservados a la cuenta de mantenimiento autorizada.
- El disparador `impedir_cambio_sucursal_con_caja_abierta` impide modificar `sesiones.sucursal_activa_id` cuando el usuario es `abierta_por_id` de una sesión de caja sin cierre. `modulos/acceso/sesiones.ts` traduce ese rechazo a HTTP 409; las operaciones pendientes de venta se comprobarán en la misma transacción cuando ese módulo exista.
- El motor consulta las concesiones vigentes en cada operación y aplica la precedencia individual aprobada. Los cambios autorizados y sus eventos se confirman juntos. [Permisos](permisos.md) y [auditoría](auditoria.md).

## Índices

| Tabla | Índices | Uso |
|---|---|---|
| `_migraciones` | PK `id`, `uq_migraciones_nombre` | Orden interno y detección de un archivo ya registrado. |
| `sucursales`, `perfiles` | PK `id`, `uq_sucursales_codigo`, `uq_perfiles_codigo` | Identidad referenciable y búsqueda por código. |
| `permisos`, `usuarios` | PK `id`, `uq_permisos_modulo_accion`, `uq_usuarios_nombre_usuario`, `ix_usuarios_perfil` | Resolver una acción del catálogo, buscar una identidad de ingreso y localizar los usuarios asignados a un perfil. |
| `perfil_permisos` | PK `(perfil_id, permiso_id)`, `ix_perfil_permisos_permiso` | Consultar reglas por perfil, evitar pares duplicados y localizar un permiso referenciado. |
| `usuario_permisos` | PK `(usuario_id, permiso_id)`, `ix_usuario_permisos_permiso` | Consultar excepciones por usuario y localizar un permiso referenciado. |
| `usuario_sucursales` | PK `(usuario_id, sucursal_id)`, `ix_usuario_sucursales_sucursal` | Consultar sedes del empleado, respaldar la FK compuesta y consultar empleados por sede. |
| `sesiones` | PK `id`, `uq_sesiones_token_hash`, `ix_sesiones_asignacion`, `ix_sesiones_usuario_vigencia`, `ix_sesiones_expiracion` | Buscar por hash, validar el vínculo compuesto, consultar o revocar por usuario y consultar vencimientos. |
| `configuraciones` | PK `id`, `uq_configuraciones_ambito_clave`, `ix_configuraciones_sucursal_clave` | Unicidad por ámbito, FK de sede y búsqueda por sede y clave, incluidos valores generales con sede nula. |
| `eventos_auditoria` | PK `id`, `ix_eventos_auditoria_sucursal_fecha`, `ix_eventos_auditoria_usuario_fecha`, `ix_eventos_auditoria_referencia` | Consultas por sede o actor y fecha, y reconstrucción de eventos de una entidad y su referencia. |

## Diccionario de inventario

Los IDs y versiones de inventario son `BIGINT UNSIGNED`. Las fechas de operación usan UTC con precisión de microsegundos. Las cantidades, factores, saldos, costos y precios unitarios usan `DECIMAL(18,4)`. Los importes de ingreso usan `DECIMAL(18,2)` y los porcentajes de margen `DECIMAL(7,4)`. Las FK usan el comportamiento restrictivo de InnoDB. [Restricciones en MariaDB](https://mariadb.com/docs/server/reference/sql-statements/data-definition/constraint).

| Tabla | Columnas y propósito | Claves e índices principales |
|---|---|---|
| `categorias`, `marcas` | `id`, `nombre` y `activa` permiten búsqueda y baja lógica. | Nombre único por tabla. |
| `unidades` | `id`, `codigo`, `nombre`, `dimension` y `escala` definen la unidad base y sus decimales. | Código único. El par ID/escala valida la precisión de la variante. Iniciales `u`, `kg`, `m`. |
| `productos` | `id`, `categoria_id`, `marca_id` opcional, `nombre`, `clave_identidad` normalizada y `activo`. `marca_ambito` incluye también productos sin marca en la unicidad. | Identidad única por categoría y marca. Búsqueda por nombre y marca. |
| `variantes` | `id`, `producto_id`, `unidad_id`, `escala`, `codigo_interno`, `nombre`, `clave_variante`, `atributos` opcionales como objeto JSON y `activa`. | Código estable global y clave única por producto. Índice por nombre e ID. |
| `presentaciones` | `id`, `variante_id`, `unidad_id`, `escala`, `codigo`, `nombre`, `factor` y `activa`. `base` tiene factor 1. | Un código por variante. Clave compuesta para verificar unidad, escala y factor de ingresos históricos. |
| `proveedores` | `id`, `nombre`, `identificador_comercial` opcional, `contacto` opcional y `activo`. | Identificador único cuando se informa. Búsqueda por nombre e ID. |
| `claves_escaneo` | `valor_normalizado` y `ambito` distinguen un código global de uno que requiere proveedor. | Una fila por valor normalizado. La FK de alias exige el mismo ámbito. |
| `codigos_producto` | `id`, `presentacion_id`, `proveedor_id` opcional, `ambito`, `tipo`, `valor_original`, `valor_normalizado` y `activo`. `proveedor_ambito` distingue el caso global. | Un destino por valor en su ámbito. Los códigos de proveedor admiten el mismo valor con proveedores distintos. |
| `solicitudes_idempotentes` | `id`, `usuario_id`, `sucursal_id` opcional, `operacion`, `clave`, `huella` de 32 bytes, `resultado` JSON opcional y `creada_en`. `sucursal_ambito` hace único el caso general. | Una clave por actor, ámbito y operación. El contexto de sede y actor se verifica al referenciar desde compras y movimientos. |
| `compras` | `id`, `sucursal_id`, `proveedor_id`, `usuario_id`, `solicitud_id`, `origen`, `referencia` opcional, `recibida_en` y `registrada_en`. | Una compra confirmada por solicitud. Historial por proveedor, sede y fecha. |
| `detalle_compra` | `id`, `compra_id`, `sucursal_id`, `variante_id`, `presentacion_id`, `escala`, `factor`, `cantidad_presentacion`, `cantidad_base`, `importe` y `costo_unitario_base`. | FK de compra y sede, y de presentación y factor. Índice variante, sede y compra para consultar costos históricos. |
| `conteos_iniciales` | `id`, `sucursal_id`, `usuario_id`, `variante_id`, `presentacion_id`, `escala`, `factor`, ambas cantidades y `contado_en`. `proveedor_id` e `importe` pueden estar pendientes. `detalle_compra_id` y `conciliado_en` se informan juntos. | Una conciliación por detalle. Índice por sede y conciliación. |
| `existencias` | `sucursal_id`, `variante_id`, `unidad_id`, `escala`, `saldo` y `minimo` opcional en unidad base. | Un saldo y mínimo por sede y variante. Índice inverso para consulta autorizada de sedes. |
| `lotes` | `id`, `detalle_compra_id`, `sucursal_id`, `variante_id`, `escala`, `codigo` estable, `referencia_proveedor` y `ubicacion` opcionales, `cantidad_inicial` y `saldo`. El costo se toma del detalle confirmado. | Código único. Índice por sede, variante y saldo. FK de recepción y existencia del mismo ámbito. |
| `movimientos_stock` | `id`, `lote_id`, `sucursal_id`, `variante_id`, `escala`, `usuario_id`, `solicitud_id`, `devolucion_lote_id`, `tipo`, `cantidad` con signo, `saldo_anterior`, `saldo_posterior`, `motivo` y `ocurrido_en`. `tipo` admite `entrada`, `ajuste`, `salida` y `reingreso`; la migración 007 agregó los dos últimos. `lote_entrada_id` identifica únicamente entradas; `devolucion_lote_id` vincula un reingreso con su lote devuelto. | Una entrada por lote, un movimiento por solicitud y lote y un único reingreso por lote devuelto. El disparador `validar_reingreso_devolucion_lote` exige destino `reingreso` y el mismo contexto de sede, variante y escala. Búsqueda por sede, variante y fecha. |
| `precios`, `precios_sucursal` | `variante_id`, ámbito, `precio` y `margen_objetivo` opcionales, `version` y `actualizado_en`. Precio local nulo hereda el general. | Una fila por variante general o variante y sucursal. |
| `historial_precios` | `id`, `variante_id`, `sucursal_id` y `solicitud_id` opcionales, `usuario_id`, `version`, precio y margen anterior/nuevo, y `ocurrido_en`. `sucursal_ambito` incluye el ámbito general en la unicidad. | Una versión por variante y ámbito. Índice por variante, sede y fecha. |
| `adjuntos_compra` | `id`, `compra_id`, `usuario_id`, `clave_almacenamiento` opaca, `formato`, `bytes`, `huella` y `creado_en`. | Clave única. Índice por compra. JPEG, PNG o WebP entre 1 byte y 10 MiB. |

### Relaciones de inventario

```mermaid
erDiagram
    categorias ||--o{ productos : clasifica
    marcas |o--o{ productos : identifica
    productos ||--o{ variantes : agrupa
    unidades ||--o{ variantes : mide
    variantes ||--o{ presentaciones : convierte
    presentaciones ||--o{ codigos_producto : identifica
    claves_escaneo ||--o{ codigos_producto : delimita
    proveedores |o--o{ codigos_producto : contextualiza
    proveedores ||--o{ compras : provee
    sucursales ||--o{ compras : recibe
    solicitudes_idempotentes ||--o| compras : identifica
    compras ||--o{ detalle_compra : detalla
    compras ||--o{ adjuntos_compra : documenta
    presentaciones ||--o{ detalle_compra : conserva
    presentaciones ||--o{ conteos_iniciales : mide
    detalle_compra |o--o| conteos_iniciales : concilia
    detalle_compra ||--o{ lotes : origina
    sucursales ||--o{ existencias : separa
    variantes ||--o{ existencias : inventaria
    existencias ||--o{ lotes : agrega
    lotes ||--o{ movimientos_stock : registra
    solicitudes_idempotentes ||--o{ movimientos_stock : identifica
    variantes ||--o| precios : valoriza
    variantes ||--o{ precios_sucursal : valoriza
    sucursales ||--o{ precios_sucursal : contextualiza
    variantes ||--o{ historial_precios : conserva
```

### Integridad de inventario

- Las claves de escaneo reservan un ámbito antes de asociar la presentación. Los prefijos internos `MYA-` y `LOTE-` se reservan para sus identificadores. El backend debe validar dígitos GTIN, normalizar los códigos y validar las escalas sobre el texto de entrada antes de la conversión SQL. Los disparadores conservan la identidad de la variante, la asociación del código y el origen y cantidad inicial del lote.
- El conteo inicial separa la cantidad física de la recepción confirmada. El servicio deberá conciliar con un detalle de origen `carga_inicial`, cantidad correspondiente, proveedor y costo confirmado, y crear el stock en la misma transacción. El etiquetado puede usar la [configuración general y de sede](configuracion.md). La configuración de impresión o ubicación no cambia el código estable.
- La recepción y los ajustes necesitan transacciones que bloqueen existencia y lotes, comprueben que suman lo mismo y registren movimiento y auditoría. El servicio valida que los lotes iniciales sumen la cantidad del detalle, y compara la huella ante un reintento. SQL impide saldos negativos, movimientos incoherentes y referencias a otra sede o variante. La selección física y el flujo de ajustes quedan a cargo del servicio que usará este esquema.
- `importe` conserva el valor real documentado. La restricción de costo verifica su cociente por cantidad base redondeado a cuatro decimales. El costo por lote se consulta por el detalle de compra inmutable. Los disparadores protegen compras, detalles, movimientos e historial de precios contra cambios y borrado.
- La escritura de precio y su historial se confirman juntos en la [API de precios](precios.md). El servicio compara la versión y la huella de la vista previa, y aplica las autorizaciones de ámbito antes de un ajuste masivo. La resolución del precio usa primero el valor local, cuando existe, y luego el general.
- La tabla `adjuntos_compra` guarda los metadatos de la imagen. El [módulo de compras](compras.md#adjuntos-privados-de-compra) valida, reorienta, recomprime y despoja de metadatos la imagen, guarda el archivo con nombre aleatorio en un volumen privado fuera de la interfaz y verifica tamaño y SHA-256 al descargar. La base y el directorio privado deben respaldarse y restaurarse de forma coordinada; una fila sin archivo o un archivo alterado no se sirve.

## Diccionario de ventas y caja

La migración 007 incorpora la estructura de ventas, pagos, cajas, arqueos y devoluciones según las [reglas ratificadas de ventas y caja](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja). Los importes usan `DECIMAL(18,2)`; cantidades, factores, precios y costos unitarios usan `DECIMAL(18,4)`. Las tablas históricas son inmutables y el estado de una venta o devolución se deriva de sus registros. El comprobante interno no fiscal se deriva de la venta inmutable y no tiene tabla propia.

| Tabla | Columnas y propósito | Claves y restricciones |
|---|---|---|
| `cajas` | `id`, `sucursal_id`, `codigo`, `nombre`, `activa` y `creada_en`. | Código único por sede y contexto `(id, sucursal_id)` para las FK. |
| `sesiones_caja` | `id`, caja y sede, `abierta_por_id`, `solicitud_id`, `fondo_inicial`, `abierta_en`, cierre con `cerrada_por_id`, `monto_declarado` y `cerrada_en`. Varios puestos autorizados operan la misma sesión y cada movimiento conserva su actor. | `abierta_unica` generada admite una sola sesión abierta por caja. Solicitud única. Los campos de cierre se informan juntos y no se reabre una sesión cerrada. |
| `ventas` | `id`, `sucursal_id`, `sesion_caja_id`, `vendedor_id`, `solicitud_id`, `subtotal`, `descuento`, `descuento_tipo`, `descuento_valor`, `recargo`, `recargo_tipo`, `recargo_valor`, `total` y `confirmada_en`. | Una venta por solicitud. Descuento y recargo simples sobre el total, porcentuales o fijos, sin acumulación; `ck_ventas_totales` verifica fórmula, tipo, valor y total. Contexto de sede y sesión por FK compuesta. Sin estado almacenado y protegida contra edición y borrado. |
| `detalle_venta` | `id`, venta y sede, variante, presentación, escala, factor, cantidades original y base, precio unitario base, `importe_bruto`, descuento, recargo y total. | Conversión exacta y `importe_bruto = ROUND(cantidad_base * precio_unitario_base, 2)`. FK a presentación y factor. Contexto para salidas y devoluciones. |
| `salida_lotes` | `id`, `detalle_venta_id`, `lote_id`, sede, variante, escala, cantidad y `costo_unitario_base`. | Un lote por detalle. Contexto de lote, variante y escala verificado por FK. Cantidad positiva. |
| `pagos` | `id`, venta, sede, sesión de caja, `cobrador_id`, medio, importe y `pagado_en`. | Medio `efectivo`, `transferencia` o `tarjeta`; importe positivo. Clave compuesta que vincula el movimiento de caja con sesión, actor, medio e importe y clave de contexto para reintegros por el pago original. |
| `devoluciones` | `id`, venta y sede, tipo, solicitante, autorizador, `autorizada_en`, ejecutor, `solicitud_id`, motivo, total y `registrada_en`. | Tipo `anulacion`, `devolucion_total` o `devolucion_parcial`. Autorización previa (`autorizada_en <= registrada_en`). Una anulación por venta mediante `anulacion_unica`; clave de contexto para reintegros. Solicitud única y contexto del ejecutor. Sin estado almacenado. |
| `detalle_devolucion` | `id`, devolución, renglón de venta, sede, variante, escala, `cantidad_base` e importe. | Un renglón por detalle de venta y devolución. FK a detalle de venta con su contexto de sede, variante y escala. |
| `devolucion_lotes` | `id`, detalle de devolución, salida de lote, sede, variante, escala, cantidad, costo unitario, destino y `motivo`. | Un registro por renglón y salida. Destino `reingreso`, `cuarentena` o `descarte`; fuera de `reingreso` el motivo es obligatorio. Conserva el costo histórico y es el origen único de un movimiento de reingreso. |
| `reintegros` | `id`, devolución, venta, pago original y sede, sesión de caja, `usuario_id`, medio, importe y `reintegrado_en`. | Importe positivo. Un reintegro por devolución y pago original. FK compuestas exigen la misma venta, sede y medio del pago original; clave compuesta para el movimiento de caja. |
| `movimientos_caja` | `id`, sede, sesión, actor, `solicitud_id`, `pago_id`, `reintegro_id`, tipo, medio, importe, origen, motivo y `ocurrido_en`. | Un movimiento por pago, reintegro o solicitud. Origen `venta` exige pago e ingreso; `devolucion` exige reintegro y egreso; `manual` exige solicitud, motivo y no tiene vínculo automático. FK compuestas verifican sesión, actor, medio e importe. |
| `arqueos_caja` | `id`, sesión y sede, medio, `monto_esperado`, `monto_declarado`, `diferencia`, `motivo`, `registrado_por_id` y `registrado_en`. | Único por sesión y medio. `ck_arqueos_caja_datos` calcula la diferencia y exige motivo cuando no es cero. Inmutable. |

`movimientos_stock` amplía su dominio a `salida` con cantidad negativa y `reingreso` con cantidad positiva y `devolucion_lote_id` obligatorio. La restricción conserva las reglas de `entrada` y `ajuste`, el índice único permite un solo reingreso por lote devuelto y la FK compuesta verifica sede, variante y escala.

Los veinticuatro disparadores nuevos protegen la sesión de caja, la inmutabilidad de `ventas`, `detalle_venta`, `salida_lotes`, `pagos`, `devoluciones`, `detalle_devolucion`, `devolucion_lotes`, `reintegros`, `movimientos_caja` y `arqueos_caja`, la validación del lote reingresado y el bloqueo del cambio de sucursal con caja abierta. La protección de edición de `sesiones_caja` conserva los campos de apertura y solo permite el cierre; ninguna de estas tablas admite borrado. La API de [cajas](cajas.md) valida permisos, sesión abierta, cierre irreversible, arqueo por medio e idempotencia sobre estas tablas. Los futuros servicios de venta y devolución deberán validar además límites acumulados, existencias, el permiso `ventas.ajustar_total`, la autorización previa de devoluciones, los medios originales del reintegro y las operaciones pendientes al cambiar de sucursal antes de confirmar las transacciones.

## Instalación y actualización

### Instalación limpia

1. Identificar la instancia aislada autorizada y verificar que la base seleccionada está vacía. Usar MariaDB 10.4 con comprobaciones FK y CHECK activas.
2. Ejecutar `database/schema.sql` de principio a fin con el cliente MariaDB configurado en `utf8mb4` y sin `--force`. La fotografía instala el DDL y confirma los datos iniciales junto con los registros de `003`, `004`, `005`, `006` y `007`.
3. Verificar 43 tablas InnoDB, 37 disparadores, cinco filas de `_migraciones`, cuatro perfiles, 33 permisos, 15 concesiones de perfil y las tres unidades base.

Ejemplo para un entorno aislado con un archivo de opciones privado y un nombre de base previamente verificados:

```sh
mariadb --defaults-file="$CONFIG_AISLADA" --default-character-set=utf8mb4 "$BASE_AISLADA" < database/schema.sql
```

### Actualización incremental

1. Usar una base existente autorizada y respaldada. Verificar destino, inventario e historial. `003` requiere el registro existente y las tablas operativas ausentes. Para `004` a `007`, comprobar que el incremento anterior figure aplicado y que el estado instalado coincida con lo esperado.
2. Usar un solo ejecutor y ejecutar el incremento pendiente con el cliente en `utf8mb4` y sin `--force`. Cuando el nombre ya figura en `_migraciones`, verificar el estado instalado y omitir la ejecución.
3. Verificar la estructura y los datos afectados antes de registrar el nombre exacto del archivo una sola vez. En una ejecución manual autorizada, el operador registra el incremento tras la verificación.
4. Ante un error, detener el cliente, conservar el historial y revisar el estado antes de reintentar. El DDL de `003`, `005`, `006` y `007` puede quedar aplicado si falla una sentencia posterior. Cada carga de datos se ejecuta en una transacción por incremento. Verificar que cualquier objeto creado parcialmente coincida con el DDL antes de reintentar. [Confirmaciones implícitas de MariaDB](https://mariadb.com/docs/server/reference/sql-statements/transactions/sql-statements-that-cause-an-implicit-commit).

| Incremento | Verificación específica |
|---|---|
| [003_crear_base_operativa.sql](../../database/migraciones/003_crear_base_operativa.sql) | Diez tablas operativas y dos disparadores de auditoría. |
| [004_cargar_perfiles_y_permisos.sql](../../database/migraciones/004_cargar_perfiles_y_permisos.sql) | Perfiles, catálogo y reglas ausentes de la matriz inicial. Conserva las reglas preexistentes. |
| [005_habilitar_administracion.sql](../../database/migraciones/005_habilitar_administracion.sql) | Columna de sesión opcional y claves `usuarios.administrar`, `perfiles.administrar` y `configuraciones.editar_general`. Conserva sesiones anteriores, perfiles, concesiones y excepciones. |
| [006_crear_inventario.sql](../../database/migraciones/006_crear_inventario.sql) | Veinte tablas y once disparadores de inventario, tres unidades y ocho claves nuevas, sin concesiones iniciales adicionales. |
| [007_crear_ventas_y_caja.sql](../../database/migraciones/007_crear_ventas_y_caja.sql) | Doce tablas y veinticuatro disparadores nuevos; amplía `movimientos_stock` a `salida` y `reingreso` vinculado y agrega seis claves sin concesiones iniciales adicionales. |

Ejemplo para aplicar `007` en una base aislada que ya tiene `006` registrada.

```sh
mariadb --defaults-file="$CONFIG_AISLADA" --default-character-set=utf8mb4 "$BASE_AISLADA" < database/migraciones/007_crear_ventas_y_caja.sql
```

Comprobaciones de estructura y registro en el destino aislado:

```sql
SELECT DATABASE(), VERSION(), @@foreign_key_checks, @@check_constraint_checks;
SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;
SHOW TRIGGERS;
SELECT id, nombre, aplicada_en FROM _migraciones ORDER BY id;
SHOW COLUMNS FROM sesiones LIKE 'sucursal_activa_desde';
SELECT codigo, dimension, escala FROM unidades ORDER BY codigo;
SELECT modulo, accion FROM permisos ORDER BY modulo, accion;
SELECT p.codigo, c.modulo, c.accion, pp.efecto
FROM perfil_permisos AS pp
JOIN perfiles AS p ON p.id = pp.perfil_id
JOIN permisos AS c ON c.id = pp.permiso_id
ORDER BY p.codigo, c.modulo, c.accion;
```

En una actualización manual autorizada de `007`, registrar `INSERT INTO _migraciones (nombre) VALUES ('007_crear_ventas_y_caja.sql');` después de verificar el resultado y comprobar que el ejecutor aún no registró el archivo.

Una instalación limpia registra los incrementos que incorpora la fotografía. La última verificación documentada de la base compartida figura a continuación.

### Instalación en dogoantix

El 15/12/2026 se aplicó `003_crear_base_operativa.sql` de `2c17fc5` a `ferreteria_mya` en MariaDB 10.4.32. La administración usó SSH como `dogo` y `sudo` con la cuenta MariaDB `root` por socket. Antes de aplicar el SQL, se comprobó que la base solo contenía `_migraciones`. [Acceso y respaldo privado](infraestructura.md#respaldos-y-recuperación).

| Comprobación | Resultado observado |
|---|---|
| Restauración del respaldo anterior al incremento | Completada en 0,58 s en una instancia temporal con directorio de datos y socket propios y TCP desactivado. Coincidieron la definición y la fila histórica de `_migraciones`. `CHECK TABLE` devolvió `OK`. |
| Ensayo y aplicación de `003` | Las definiciones de las diez tablas InnoDB vacías coincidieron con las del ensayo. Se verificaron 27 índices en las tablas nuevas, 11 claves foráneas, 25 restricciones `CHECK` y 2 disparadores de auditoría. Con `_migraciones` quedaron 11 tablas. |
| Historial | Se conservó el ID `2`, `002_crear_base_erp_ferreteria.sql`, con fecha `2026-12-03 15:08:30`. Se registró el ID `3`, `003_crear_base_operativa.sql`, con fecha `2026-12-15 15:05:27`, tras verificar la estructura. |
| Conexión de la aplicación | `/api/health.php` devolvió HTTP 200 y confirmó `ferreteria_mya`. |

El 17/12/2026 se aplicaron `004_cargar_perfiles_y_permisos.sql` y `005_habilitar_administracion.sql` sobre `ferreteria_mya` en MariaDB 10.4.32. El historial quedó con `002` (`2026-12-03 15:08:30`), `003` (`2026-12-15 15:05:27`), `004` (`2026-12-17 17:33:59`) y `005` (`2026-12-17 17:34:25`); conservó además la columna opcional `sesiones.sucursal_activa_desde`.

El 21/12/2026 se aplicó y verificó `006_crear_inventario.sql` en `ferreteria_mya` sobre `dogoantix`. La verificación registró 31 tablas InnoDB, 13 disparadores, 27 permisos, 15 concesiones de perfil y las tres unidades base (`u`, `kg`, `m`). El historial de migraciones conserva los incrementos anteriores e incorpora `006_crear_inventario.sql`. Al 28/12/2026, `007_crear_ventas_y_caja.sql` no estaba aplicada en la base compartida; solo se ensayó en una instancia aislada. El 31/12/2026 se aplicó y registró `007_crear_ventas_y_caja.sql` en la base compartida; se verificaron 43 tablas, 37 disparadores y 33 permisos.

## Pruebas ejecutadas

### Integración con la base compartida

El 21/12/2026 se reutilizó el túnel SSH existente en `127.0.0.1:3307`, la instancia local de Fastify y `ferreteria_mya` en `dogoantix` (versión `0.0.03`, commit `d252622`) sobre el estado previo a la aplicación de `006`. No se modificó la aplicación. Se usó una cuenta administrativa temporal de prueba creada con anterioridad en la base compartida y una sede asignada para cada extremo del cambio.

| Caso | Resultado observado |
|---|---|
| Salud de la API y conexión | `GET /api/v1/salud/base-datos` devolvió HTTP 200 con `dependencia: "base-datos"` y `Cache-Control: no-store`. La consulta directa confirmó MariaDB 10.4.32, base `ferreteria_mya`, 11 tablas InnoDB, 11 claves foráneas, 25 restricciones `CHECK`, cuatro perfiles, 19 permisos y 15 concesiones. |
| Ingreso de preparación | `POST /api/v1/acceso/login` con la sede `PRUEBA_NORTE` devolvió HTTP 200, cookie `HttpOnly` y sesión nueva en `sesiones` sin cambio de sede registrado. |
| Cambio de sucursal | `PATCH /api/v1/sucursales/activa` hacia `PRUEBA_SUR` devolvió HTTP 200. El contexto posterior reflejó la sede destino. La misma fila de `sesiones` conservó `creada_en`, registró `sucursal_activa_desde` igual o posterior al inicio, mantuvo el límite absoluto, renovó la vigencia por actividad y no quedó revocada. Se registró el evento `sesiones.cambiar_sucursal` con actor, sede destino y `sucursalAnteriorId` de la sede previa. |
| Cierre de sesión | `POST /api/v1/acceso/logout` devolvió HTTP 204 y borró la cookie con `Max-Age=0`. La fila de `sesiones` registró `revocada_en` igual o posterior a `creada_en`; `GET /api/v1/acceso/contexto` con el token cerrado devolvió HTTP 401. Un segundo cierre devolvió HTTP 204 sin modificar `revocada_en`. |

### Instalación y actualización de inventario

En MariaDB 10.4.32 aislada, la instalación limpia y la actualización desde `005` coincidieron en 31 tablas InnoDB, 13 disparadores, 27 permisos, 15 concesiones y tres unidades. La actualización conservó sesiones, excepciones e historial. Se ejecutó dos veces el SQL de `006` antes de registrar el archivo y se verificó el mismo resultado. [Pruebas de migraciones](../../aplicacion/servidor/src/infraestructura/migraciones.test.ts).

Las pruebas SQL comprobaron el alta concurrente de un código, el rechazo de asociaciones ambiguas, fracciones y referencias cruzadas, los conteos fuera del stock operativo, costo unitario e históricos, saldos por sede, reversión tras un fallo, versiones de precios y límites de adjuntos. [Pruebas de inventario](../../aplicacion/servidor/src/infraestructura/inventario.test.ts).

La API de compras y lotes verificó sobre la misma migración la recepción transaccional, la conciliación entre existencias, lotes y movimientos, el bloqueo de existencias concurrentes, la idempotencia y la reversión completa cuando falla la auditoría. La API de inventario verificó existencias por sucursal, stock mínimo, ajustes trazables, concurrencia, conteos iniciales conciliables con `carga_inicial`, ocultamiento de costos y reversión ante fallo de auditoría usando el mínimo ya previsto en `existencias` y las tablas de `006`, sin migración estructural nueva. La API de precios verificó sobre las mismas tablas la versión e historial de precios generales y locales, las sugerencias con costo confirmado y margen efectivo, la vista previa y confirmación de ajustes masivos, la idempotencia, la concurrencia y la reversión ante huella vencida. El 21/12/2026 la suite completa del servidor aprobó 92 pruebas en MariaDB 10.4.32 aislada. [Evidencia de compras](compras.md#errores-y-pruebas), [evidencia de inventario](inventario.md#errores-y-pruebas) y [evidencia de precios](precios.md#pruebas).

Ese mismo día, los adjuntos privados reutilizaron `adjuntos_compra` sin cambios de esquema y aprobaron cinco pruebas adicionales: tres de integración con MariaDB aislada y dos de procesamiento de imágenes. La suite completa del servidor alcanzó 98 pruebas y el archivo se almacenó fuera de la carpeta pública, con reversión de fila y auditoría cuando falla la escritura. [Evidencia de adjuntos](compras.md#adjuntos-privados-de-compra).

### Instalación y actualización de ventas y caja

El 28/12/2026, en MariaDB 10.4.32 aislada, la instalación limpia con `schema.sql` y la actualización desde `006` coincidieron en 43 tablas InnoDB, 37 disparadores, 33 permisos, 15 concesiones de perfil y las tres unidades base. La actualización ejecutó `007` dos veces antes de registrar el archivo y conservó el historial, las sesiones, las excepciones de permisos y los datos iniciales. [Pruebas de migraciones](../../aplicacion/servidor/src/infraestructura/migraciones.test.ts).

Las siete pruebas de integridad SQL aprobaron la sesión abierta única, el cierre irreversible, los totales con descuentos y recargos simples —incluido el rechazo de fórmulas y tipos inválidos—, los vínculos de pagos y movimientos de caja, la autorización previa de devoluciones, la unicidad de anulaciones y reintegros por el pago original, el motivo obligatorio fuera de reingreso, el vínculo único de movimientos de stock `salida` y `reingreso`, los arqueos por medio con diferencia justificada, el bloqueo de cambio de sucursal con caja abierta y la inmutabilidad de las diez tablas históricas. La suite completa del servidor aprobó 136 pruebas. [Pruebas de ventas y caja](../../aplicacion/servidor/src/infraestructura/ventas-caja.test.ts). No se aplicó `007` a la base compartida.

Ese mismo día, las cinco pruebas de la API de [cajas](cajas.md) verificaron sobre la migración 007, en MariaDB aislada, la administración de cajas, la apertura única con idempotencia y concurrencia, los movimientos manuales, el resumen por medio, los arqueos con diferencia justificada, el cierre inmutable, la nueva sesión en la misma caja, el bloqueo de cambio de sucursal y los movimientos vinculados de venta y devolución con auditoría. La suite completa del servidor aprobó 141 pruebas. [Evidencia de cajas](cajas.md#errores-y-pruebas).

### Instalación y actualización de administración

En MariaDB 10.4.32, la instalación limpia con `schema.sql` y la actualización incremental con `004` y `005` coincidieron en estructura, cuatro perfiles, 19 permisos y 15 concesiones. El ensayo verificó que las sesiones previas conservan sus datos y el registro histórico permanece intacto. Repetir el SQL de `005` conservó el resultado. [Evidencia en migraciones.test.ts](../../aplicacion/servidor/src/infraestructura/migraciones.test.ts).

### Carga inicial de permisos

En la validación de `004` en MariaDB 10.4.32 se comparó su fotografía de instalación con una base que partía de `003`. Coincidieron las once tablas InnoDB, los dos disparadores, los cuatro perfiles, los 16 permisos y las 15 concesiones. La actualización conservó los registros anteriores. También se verificó la repetición del incremento con reglas preexistentes y la reversión de la carga al fallar una concesión. [Ejecución de las pruebas con MariaDB aislada](permisos.md#pruebas-locales).

### Esquema de la migración 003

Se verificaron **11 grupos de pruebas** en MariaDB **10.4.32** de XAMPP en Windows. Se usó una instancia efímera con directorio de datos temporal, canal nombrado propio, TCP desactivado y datos ficticios. La actualización usó una fila simulada de `002_crear_base_erp_ferreteria.sql`. La verificación con el historial real está registrada en [Instalación en dogoantix](#instalación-en-dogoantix).

| Caso | Resultado observado |
|---|---|
| Instalación limpia | Once tablas InnoDB y registro de `003` al completar la fotografía. |
| Actualización | Conservación exacta de la fila simulada y de la definición de `_migraciones`. Igualdad del `SHOW CREATE TABLE` en las diez tablas nuevas de ambas rutas. |
| Repetición y fallo parcial | Se rechazó ejecutar nuevamente el DDL. Se simuló una colisión después de la primera tabla y el registro histórico quedó sin una marca de éxito adicional. |
| Usuario y perfil | Dos usuarios pudieron compartir un perfil. Se rechazaron el alta sin `perfil_id`, el alta con `NULL`, la asignación a un perfil inexistente y la eliminación de un perfil asignado. Se pudo eliminar un perfil sin referencias. |
| Altas válidas | Se insertaron sucursales, perfiles, usuarios, permisos, sesiones, configuraciones y eventos de prueba. Dos usuarios del mismo perfil conservaron efectos individuales distintos. |
| Duplicados | Se rechazaron diez inserciones repetidas. La misma clave de configuración se admitió en el ámbito general y en dos sedes distintas. |
| Claves foráneas | Se rechazaron huérfanos, una sesión con sede no asignada, un cambio a sede ajena y la eliminación de filas referenciadas. |
| Restricciones de dominio | Se rechazaron estados y efectos inválidos, fechas incoherentes, hash demasiado corto, JSON inválido y versión cero. |
| Sesiones | El cambio a una sede asignada funcionó. Se revocaron una asignación y sus sesiones en una transacción con las filas históricas conservadas. |
| Auditoría | Los dos disparadores rechazaron la edición y el borrado de un evento existente. |
| UTC | La fecha de alta en UTC fue correcta con la sesión SQL en otra zona horaria. |

La recuperación integral desde otro servidor sigue pendiente en el [plan de pruebas](plan_pruebas.md).

## Crecimiento del esquema

- Reutilizar IDs de sucursal y usuario como referencias en catálogo e inventario, ventas, cajas y devoluciones. Las filas históricas deben conservar sede y actor aunque se desactive el catálogo.
- La venta confirma lote físico, costo de referencia, conversiones y precio aplicado sobre las tablas de inventario y ventas existentes. La API de [cajas](cajas.md) bloquea la sesión y concilia por medio; la confirmación de [ventas](ventas.md) reutiliza su contrato transaccional para registrar cada cobro como movimiento vinculado.
- La API de [ventas](ventas.md) implementa la consulta operativa de artículos y el cálculo previo valorizado sin escribir en estas tablas, además de la confirmación transaccional y la consulta individual. Faltan los servicios y rutas de devoluciones y anulaciones, y las pantallas de ventas y comprobantes sobre la migración 007, conforme a las [reglas ratificadas de ventas y caja](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja); la interfaz de cajas ya está integrada. Quedan pendientes la impresión configurable de 58 u 80 mm con validación en hardware real, la configuración de interfaz y el procedimiento manual de contingencia.
- Cada cambio aprobado incorpora una migración incremental nueva y actualiza la fotografía. Comparar instalación limpia y actualización en una base aislada, conservar el historial y justificar nuevos índices con consultas reales. El recorrido completo se mantiene en el [modelo conceptual](modelo_datos.md).
