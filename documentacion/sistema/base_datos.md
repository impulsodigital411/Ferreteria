# Base de datos

Esquema inicial para MariaDB 10.4 e InnoDB. La [fotografía de instalación](../../database/schema.sql) incluye el registro `_migraciones`, diez tablas de la base segura y los datos iniciales de permisos. La migración 003 incorpora las tablas. La 004 carga el catálogo y la matriz inicial aprobada. La 005 habilita el cambio de sede en la misma sesión y añade permisos administrativos reservados. [Actualización incremental](#actualización-incremental).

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

## Instalación y actualización

### Instalación limpia

1. Identificar la instancia aislada autorizada y verificar que la base seleccionada está vacía. Usar MariaDB 10.4 con comprobaciones FK y CHECK activas.
2. Ejecutar `database/schema.sql` de principio a fin con el cliente MariaDB configurado en `utf8mb4` y sin `--force`. La fotografía instala el DDL y confirma los datos iniciales junto con los registros de `003`, `004` y `005`.
3. Verificar las once tablas InnoDB, los dos disparadores, la columna `sesiones.sucursal_activa_desde` y las tres filas de `_migraciones`. La base limpia contiene cuatro perfiles, 19 permisos y 15 concesiones de perfil.

Ejemplo para un entorno aislado con un archivo de opciones privado y un nombre de base previamente verificados:

```sh
mariadb --defaults-file="$CONFIG_AISLADA" --default-character-set=utf8mb4 "$BASE_AISLADA" < database/schema.sql
```

### Actualización incremental

1. Usar una base existente autorizada y respaldada. Verificar destino, inventario e historial. `003` requiere el registro existente y las tablas operativas ausentes. Para `004` y `005`, comprobar que el incremento anterior figure aplicado y que el estado instalado coincida con lo esperado.
2. Usar un solo ejecutor y ejecutar el incremento pendiente con el cliente en `utf8mb4` y sin `--force`. Cuando el nombre ya figura en `_migraciones`, verificar el estado instalado y omitir la ejecución.
3. Verificar la estructura y los datos afectados antes de registrar el nombre exacto del archivo una sola vez. En una ejecución manual autorizada, el operador registra el incremento tras la verificación.
4. Ante un error, detener el cliente, conservar el historial y revisar el estado antes de reintentar. El DDL de `003` y `005` puede quedar aplicado si falla una sentencia posterior. `004` y la carga de permisos de `005` ejecutan sus cambios de datos en una transacción por incremento. [Confirmaciones implícitas de MariaDB](https://mariadb.com/docs/server/reference/sql-statements/transactions/sql-statements-that-cause-an-implicit-commit).

| Incremento | Verificación específica |
|---|---|
| [003_crear_base_operativa.sql](../../database/migraciones/003_crear_base_operativa.sql) | Diez tablas operativas y dos disparadores de auditoría. |
| [004_cargar_perfiles_y_permisos.sql](../../database/migraciones/004_cargar_perfiles_y_permisos.sql) | Perfiles, catálogo y reglas ausentes de la matriz inicial. Conserva las reglas preexistentes. |
| [005_habilitar_administracion.sql](../../database/migraciones/005_habilitar_administracion.sql) | Columna de sesión opcional y claves `usuarios.administrar`, `perfiles.administrar` y `configuraciones.editar_general`. Conserva sesiones anteriores, perfiles, concesiones y excepciones. |

Ejemplo para aplicar `005` en una base aislada que ya tiene `004` registrada:

```sh
mariadb --defaults-file="$CONFIG_AISLADA" --default-character-set=utf8mb4 "$BASE_AISLADA" < database/migraciones/005_habilitar_administracion.sql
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
SELECT modulo, accion FROM permisos ORDER BY modulo, accion;
SELECT p.codigo, c.modulo, c.accion, pp.efecto
FROM perfil_permisos AS pp
JOIN perfiles AS p ON p.id = pp.perfil_id
JOIN permisos AS c ON c.id = pp.permiso_id
ORDER BY p.codigo, c.modulo, c.accion;
```

En una actualización manual autorizada de `005`, registrar `INSERT INTO _migraciones (nombre) VALUES ('005_habilitar_administracion.sql');` después de verificar el resultado y comprobar que el ejecutor aún no registró el archivo.

Una instalación limpia registra los incrementos que incorpora la fotografía. El último estado comprobado de la base compartida conserva `002_crear_base_erp_ferreteria.sql` y registra `003_crear_base_operativa.sql`. La aplicación de `004` y `005` está pendiente en la base compartida. Ambos incrementos se verificaron en una instancia aislada.

### Instalación en dogoantix

El 15/12/2026 se aplicó `003_crear_base_operativa.sql` de `2c17fc5` a `ferreteria_mya` en MariaDB 10.4.32. La administración usó SSH como `dogo` y `sudo` con la cuenta MariaDB `root` por socket. Antes de aplicar el SQL, se comprobó que la base solo contenía `_migraciones`. [Acceso y respaldo privado](infraestructura.md#respaldos-y-recuperación).

| Comprobación | Resultado observado |
|---|---|
| Restauración del respaldo anterior al incremento | Completada en 0,58 s en una instancia temporal con directorio de datos y socket propios y TCP desactivado. Coincidieron la definición y la fila histórica de `_migraciones`. `CHECK TABLE` devolvió `OK`. |
| Ensayo y aplicación de `003` | Las definiciones de las diez tablas InnoDB vacías coincidieron con las del ensayo. Se verificaron 27 índices en las tablas nuevas, 11 claves foráneas, 25 restricciones `CHECK` y 2 disparadores de auditoría. Con `_migraciones` quedaron 11 tablas. |
| Historial | Se conservó el ID `2`, `002_crear_base_erp_ferreteria.sql`, con fecha `2026-12-03 15:08:30`. Se registró el ID `3`, `003_crear_base_operativa.sql`, con fecha `2026-12-15 15:05:27`, tras verificar la estructura. |
| Conexión de la aplicación | `/api/health.php` devolvió HTTP 200 y confirmó `ferreteria_mya`. |

## Pruebas ejecutadas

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
- Incorporar variantes, proveedores, compras, lotes, saldos y precios antes de depender de su disponibilidad en venta. Resolver lote físico, costo de referencia y conversiones cuando se diseñen esos módulos.
- Añadir ventas, asignaciones, cajas, pagos y devoluciones con integridad transaccional, idempotencia y referencias al evento original. La representación del comprobante interno se definirá con el flujo de ventas.
- Cada cambio aprobado incorpora una migración incremental nueva y actualiza la fotografía. Comparar instalación limpia y actualización en una base aislada, conservar el historial y justificar nuevos índices con consultas reales. El recorrido completo se mantiene en el [modelo conceptual](modelo_datos.md).
