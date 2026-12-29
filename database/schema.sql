-- Instalación limpia de MyA – La Ferretera en MariaDB 10.4 / InnoDB.
-- Ejecutar con una base autorizada y vacía ya seleccionada.
-- Ejecutar con el cliente en utf8mb4.
-- El registro histórico mantiene su definición. Las migraciones aplicadas son inmutables.
-- Procedimiento: documentacion/sistema/base_datos.md.

CREATE TABLE IF NOT EXISTS _migraciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(190) NOT NULL,
    aplicada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_migraciones_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE sucursales (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    codigo VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    activa TINYINT UNSIGNED NOT NULL DEFAULT 1,
    creada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_sucursales_codigo (codigo),
    CONSTRAINT ck_sucursales_codigo CHECK (CHAR_LENGTH(TRIM(codigo)) > 0),
    CONSTRAINT ck_sucursales_nombre CHECK (CHAR_LENGTH(TRIM(nombre)) > 0),
    CONSTRAINT ck_sucursales_activa CHECK (activa IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE perfiles (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    codigo VARCHAR(48) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    descripcion VARCHAR(255) NULL,
    activo TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_perfiles_codigo (codigo),
    CONSTRAINT ck_perfiles_codigo CHECK (CHAR_LENGTH(TRIM(codigo)) > 0),
    CONSTRAINT ck_perfiles_nombre CHECK (CHAR_LENGTH(TRIM(nombre)) > 0),
    CONSTRAINT ck_perfiles_activo CHECK (activo IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE permisos (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    modulo VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    accion VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    descripcion VARCHAR(255) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_permisos_modulo_accion (modulo, accion),
    CONSTRAINT ck_permisos_modulo CHECK (CHAR_LENGTH(TRIM(modulo)) > 0),
    CONSTRAINT ck_permisos_accion CHECK (CHAR_LENGTH(TRIM(accion)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE usuarios (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    perfil_id BIGINT UNSIGNED NOT NULL,
    nombre_usuario VARCHAR(100) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    contrasena_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    activo TINYINT UNSIGNED NOT NULL DEFAULT 1,
    creado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_usuarios_nombre_usuario (nombre_usuario),
    KEY ix_usuarios_perfil (perfil_id),
    CONSTRAINT fk_usuarios_perfil
        FOREIGN KEY (perfil_id) REFERENCES perfiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_usuarios_nombre_usuario CHECK (CHAR_LENGTH(TRIM(nombre_usuario)) > 0),
    CONSTRAINT ck_usuarios_nombre CHECK (CHAR_LENGTH(TRIM(nombre)) > 0),
    CONSTRAINT ck_usuarios_hash CHECK (CHAR_LENGTH(TRIM(contrasena_hash)) > 0),
    CONSTRAINT ck_usuarios_activo CHECK (activo IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE perfil_permisos (
    perfil_id BIGINT UNSIGNED NOT NULL,
    permiso_id BIGINT UNSIGNED NOT NULL,
    efecto VARCHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (perfil_id, permiso_id),
    KEY ix_perfil_permisos_permiso (permiso_id),
    CONSTRAINT ck_perfil_permisos_efecto CHECK (efecto IN ('conceder', 'denegar')),
    CONSTRAINT fk_perfil_permisos_perfil
        FOREIGN KEY (perfil_id) REFERENCES perfiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_perfil_permisos_permiso
        FOREIGN KEY (permiso_id) REFERENCES permisos (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE usuario_permisos (
    usuario_id BIGINT UNSIGNED NOT NULL,
    permiso_id BIGINT UNSIGNED NOT NULL,
    efecto VARCHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (usuario_id, permiso_id),
    KEY ix_usuario_permisos_permiso (permiso_id),
    CONSTRAINT ck_usuario_permisos_efecto CHECK (efecto IN ('conceder', 'denegar')),
    CONSTRAINT fk_usuario_permisos_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_usuario_permisos_permiso
        FOREIGN KEY (permiso_id) REFERENCES permisos (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE usuario_sucursales (
    usuario_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    asignada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    revocada_en DATETIME(6) NULL,
    PRIMARY KEY (usuario_id, sucursal_id),
    KEY ix_usuario_sucursales_sucursal (sucursal_id),
    CONSTRAINT ck_usuario_sucursales_fechas
        CHECK (revocada_en IS NULL OR revocada_en >= asignada_en),
    CONSTRAINT fk_usuario_sucursales_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_usuario_sucursales_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE sesiones (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id BIGINT UNSIGNED NOT NULL,
    sucursal_activa_id BIGINT UNSIGNED NOT NULL,
    sucursal_activa_desde DATETIME(6) NULL,
    token_hash VARBINARY(64) NOT NULL,
    creada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    expira_en DATETIME(6) NOT NULL,
    revocada_en DATETIME(6) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sesiones_token_hash (token_hash),
    KEY ix_sesiones_asignacion (usuario_id, sucursal_activa_id),
    KEY ix_sesiones_usuario_vigencia (usuario_id, revocada_en, expira_en),
    KEY ix_sesiones_expiracion (expira_en),
    CONSTRAINT ck_sesiones_hash CHECK (OCTET_LENGTH(token_hash) >= 32),
    CONSTRAINT ck_sesiones_expiracion CHECK (expira_en > creada_en),
    CONSTRAINT ck_sesiones_revocacion CHECK (revocada_en IS NULL OR revocada_en >= creada_en),
    CONSTRAINT fk_sesiones_asignacion
        FOREIGN KEY (usuario_id, sucursal_activa_id) REFERENCES usuario_sucursales (usuario_id, sucursal_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE configuraciones (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sucursal_id BIGINT UNSIGNED NULL,
    clave VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    ambito_unico VARCHAR(21) CHARACTER SET ascii COLLATE ascii_bin
        GENERATED ALWAYS AS (CASE WHEN sucursal_id IS NULL THEN 'g' ELSE CONCAT('s', sucursal_id) END) PERSISTENT,
    valor JSON NOT NULL,
    version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    actualizada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_configuraciones_ambito_clave (ambito_unico, clave),
    KEY ix_configuraciones_sucursal_clave (sucursal_id, clave),
    CONSTRAINT ck_configuraciones_clave CHECK (CHAR_LENGTH(TRIM(clave)) > 0),
    CONSTRAINT ck_configuraciones_version CHECK (version > 0),
    CONSTRAINT fk_configuraciones_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE eventos_auditoria (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NULL,
    tipo VARCHAR(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    entidad VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    referencia VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
    ocurrido_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    motivo VARCHAR(255) NULL,
    detalle JSON NULL,
    PRIMARY KEY (id),
    KEY ix_eventos_auditoria_sucursal_fecha (sucursal_id, ocurrido_en, id),
    KEY ix_eventos_auditoria_usuario_fecha (usuario_id, ocurrido_en, id),
    KEY ix_eventos_auditoria_referencia (entidad, referencia),
    CONSTRAINT ck_eventos_auditoria_tipo CHECK (CHAR_LENGTH(TRIM(tipo)) > 0),
    CONSTRAINT ck_eventos_auditoria_entidad CHECK (CHAR_LENGTH(TRIM(entidad)) > 0),
    CONSTRAINT ck_eventos_auditoria_referencia CHECK (CHAR_LENGTH(TRIM(referencia)) > 0),
    CONSTRAINT fk_eventos_auditoria_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_eventos_auditoria_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TRIGGER impedir_edicion_evento
BEFORE UPDATE ON eventos_auditoria
FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Los eventos de auditoria son inmutables';

CREATE TRIGGER impedir_borrado_evento
BEFORE DELETE ON eventos_auditoria
FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Los eventos de auditoria se conservan';

-- Estructura incorporada por 006_crear_inventario.sql.
CREATE TABLE IF NOT EXISTS categorias (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(120) NOT NULL,
    activa TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_categorias_nombre (nombre),
    CONSTRAINT ck_categorias_datos CHECK (CHAR_LENGTH(TRIM(nombre)) > 0 AND activa IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS marcas (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(120) NOT NULL,
    activa TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_marcas_nombre (nombre),
    CONSTRAINT ck_marcas_datos CHECK (CHAR_LENGTH(TRIM(nombre)) > 0 AND activa IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS unidades (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    codigo VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nombre VARCHAR(60) NOT NULL,
    dimension ENUM('conteo', 'masa', 'longitud') NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_unidades_codigo (codigo),
    UNIQUE KEY uq_unidades_escala (id, escala),
    CONSTRAINT ck_unidades_datos CHECK (CHAR_LENGTH(TRIM(codigo)) > 0 AND CHAR_LENGTH(TRIM(nombre)) > 0),
    CONSTRAINT ck_unidades_escala CHECK (
        (dimension = 'conteo' AND escala = 0) OR (dimension IN ('masa', 'longitud') AND escala = 4)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS productos (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    categoria_id BIGINT UNSIGNED NOT NULL,
    marca_id BIGINT UNSIGNED NULL,
    marca_ambito BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(marca_id, 0)) PERSISTENT,
    nombre VARCHAR(160) NOT NULL,
    clave_identidad VARCHAR(160) NOT NULL,
    activo TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_productos_identidad (categoria_id, marca_ambito, clave_identidad),
    KEY ix_productos_nombre (nombre, id),
    KEY ix_productos_marca (marca_id, nombre, id),
    CONSTRAINT ck_productos_datos CHECK (
        CHAR_LENGTH(TRIM(nombre)) > 0 AND CHAR_LENGTH(TRIM(clave_identidad)) > 0 AND activo IN (0, 1)
    ),
    CONSTRAINT fk_productos_categoria FOREIGN KEY (categoria_id) REFERENCES categorias (id),
    CONSTRAINT fk_productos_marca FOREIGN KEY (marca_id) REFERENCES marcas (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS variantes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    producto_id BIGINT UNSIGNED NOT NULL,
    unidad_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    codigo_interno VARCHAR(48) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nombre VARCHAR(160) NOT NULL,
    clave_variante VARCHAR(160) NOT NULL,
    atributos JSON NULL,
    activa TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_variantes_codigo (codigo_interno),
    UNIQUE KEY uq_variantes_identidad (producto_id, clave_variante),
    UNIQUE KEY uq_variantes_unidad (id, unidad_id, escala),
    KEY ix_variantes_nombre (nombre, id),
    CONSTRAINT ck_variantes_codigo CHECK (codigo_interno REGEXP '^MYA-[A-Z0-9]+$'),
    CONSTRAINT ck_variantes_datos CHECK (
        CHAR_LENGTH(TRIM(nombre)) > 0 AND CHAR_LENGTH(TRIM(clave_variante)) > 0 AND activa IN (0, 1)
        AND (atributos IS NULL OR JSON_TYPE(atributos) = 'OBJECT')
    ),
    CONSTRAINT fk_variantes_producto FOREIGN KEY (producto_id) REFERENCES productos (id),
    CONSTRAINT fk_variantes_unidad FOREIGN KEY (unidad_id, escala) REFERENCES unidades (id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS presentaciones (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    variante_id BIGINT UNSIGNED NOT NULL,
    unidad_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    codigo VARCHAR(48) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    factor DECIMAL(18,4) NOT NULL,
    activa TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_presentaciones_codigo (variante_id, codigo),
    UNIQUE KEY uq_presentaciones_conversion (id, variante_id, escala, factor),
    CONSTRAINT ck_presentaciones_datos CHECK (
        CHAR_LENGTH(TRIM(codigo)) > 0 AND CHAR_LENGTH(TRIM(nombre)) > 0 AND activa IN (0, 1)
    ),
    CONSTRAINT ck_presentaciones_factor CHECK (
        factor > 0 AND (escala <> 0 OR factor = TRUNCATE(factor, 0)) AND (codigo <> 'base' OR factor = 1)
    ),
    CONSTRAINT fk_presentaciones_variante FOREIGN KEY (variante_id, unidad_id, escala)
        REFERENCES variantes (id, unidad_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS proveedores (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(160) NOT NULL,
    identificador_comercial VARCHAR(64) COLLATE utf8mb4_bin NULL,
    contacto VARCHAR(190) NULL,
    activo TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_proveedores_identificador (identificador_comercial),
    KEY ix_proveedores_nombre (nombre, id),
    CONSTRAINT ck_proveedores_datos CHECK (
        CHAR_LENGTH(TRIM(nombre)) > 0 AND activo IN (0, 1)
        AND (identificador_comercial IS NULL OR CHAR_LENGTH(TRIM(identificador_comercial)) > 0)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS claves_escaneo (
    valor_normalizado VARCHAR(190) COLLATE utf8mb4_bin NOT NULL,
    ambito ENUM('global', 'proveedor') NOT NULL,
    PRIMARY KEY (valor_normalizado),
    UNIQUE KEY uq_claves_escaneo_ambito (valor_normalizado, ambito),
    CONSTRAINT ck_claves_escaneo_valor CHECK (
        CHAR_LENGTH(TRIM(valor_normalizado)) > 0 AND UPPER(valor_normalizado) NOT REGEXP '^(MYA-|LOTE-)'
    ),
    CONSTRAINT ck_claves_escaneo_ambito CHECK (ambito IN ('global', 'proveedor'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS codigos_producto (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    presentacion_id BIGINT UNSIGNED NOT NULL,
    proveedor_id BIGINT UNSIGNED NULL,
    proveedor_ambito BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(proveedor_id, 0)) PERSISTENT,
    ambito ENUM('global', 'proveedor') NOT NULL,
    tipo ENUM('gtin', 'fabricante', 'proveedor', 'propio') NOT NULL,
    valor_original VARCHAR(190) COLLATE utf8mb4_bin NOT NULL,
    valor_normalizado VARCHAR(190) COLLATE utf8mb4_bin NOT NULL,
    activo TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_codigos_producto_resolucion (valor_normalizado, proveedor_ambito),
    CONSTRAINT ck_codigos_producto_datos CHECK (CHAR_LENGTH(TRIM(valor_original)) > 0 AND activo IN (0, 1)),
    CONSTRAINT ck_codigos_producto_ambito CHECK (
        (tipo = 'proveedor' AND ambito = 'proveedor' AND proveedor_id IS NOT NULL)
        OR (tipo IN ('gtin', 'fabricante', 'propio') AND ambito = 'global' AND proveedor_id IS NULL)
    ),
    CONSTRAINT ck_codigos_producto_gtin CHECK (tipo <> 'gtin' OR valor_normalizado REGEXP '^[0-9]{14}$'),
    CONSTRAINT fk_codigos_producto_clave FOREIGN KEY (valor_normalizado, ambito)
        REFERENCES claves_escaneo (valor_normalizado, ambito),
    CONSTRAINT fk_codigos_producto_presentacion FOREIGN KEY (presentacion_id) REFERENCES presentaciones (id),
    CONSTRAINT fk_codigos_producto_proveedor FOREIGN KEY (proveedor_id) REFERENCES proveedores (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS solicitudes_idempotentes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NULL,
    sucursal_ambito BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(sucursal_id, 0)) PERSISTENT,
    operacion VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    clave VARCHAR(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    huella VARBINARY(32) NOT NULL,
    resultado JSON NULL,
    creada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_solicitudes_idempotentes_clave (usuario_id, sucursal_ambito, operacion, clave),
    UNIQUE KEY uq_solicitudes_idempotentes_contexto (id, sucursal_id, usuario_id),
    CONSTRAINT ck_solicitudes_idempotentes_datos CHECK (
        CHAR_LENGTH(TRIM(operacion)) > 0 AND CHAR_LENGTH(TRIM(clave)) > 0 AND OCTET_LENGTH(huella) = 32
    ),
    CONSTRAINT fk_solicitudes_idempotentes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT fk_solicitudes_idempotentes_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS compras (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    proveedor_id BIGINT UNSIGNED NOT NULL,
    usuario_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NOT NULL,
    origen ENUM('compra', 'carga_inicial') NOT NULL,
    referencia VARCHAR(160) NULL,
    recibida_en DATETIME(6) NOT NULL,
    registrada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_compras_sucursal (id, sucursal_id),
    UNIQUE KEY uq_compras_solicitud (solicitud_id),
    KEY ix_compras_proveedor_sucursal_fecha (proveedor_id, sucursal_id, recibida_en, id),
    KEY ix_compras_sucursal_fecha (sucursal_id, recibida_en, id),
    CONSTRAINT ck_compras_origen CHECK (origen IN ('compra', 'carga_inicial')),
    CONSTRAINT fk_compras_proveedor FOREIGN KEY (proveedor_id) REFERENCES proveedores (id),
    CONSTRAINT fk_compras_solicitud FOREIGN KEY (solicitud_id, sucursal_id, usuario_id)
        REFERENCES solicitudes_idempotentes (id, sucursal_id, usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS detalle_compra (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    compra_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    presentacion_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    factor DECIMAL(18,4) NOT NULL,
    cantidad_presentacion DECIMAL(18,4) NOT NULL,
    cantidad_base DECIMAL(18,4) NOT NULL,
    importe DECIMAL(18,2) NOT NULL,
    costo_unitario_base DECIMAL(18,4) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_detalle_compra_contexto (id, sucursal_id, variante_id, escala),
    KEY ix_detalle_compra_variante_sucursal (variante_id, sucursal_id, compra_id),
    CONSTRAINT ck_detalle_compra_conversion CHECK (
        cantidad_presentacion > 0 AND cantidad_base = cantidad_presentacion * factor
        AND (escala <> 0 OR cantidad_base = TRUNCATE(cantidad_base, 0))
    ),
    CONSTRAINT ck_detalle_compra_costo CHECK (
        importe >= 0 AND costo_unitario_base >= 0
        AND importe >= cantidad_base * (costo_unitario_base - 0.00005)
        AND importe < cantidad_base * (costo_unitario_base + 0.00005)
    ),
    CONSTRAINT fk_detalle_compra_compra FOREIGN KEY (compra_id, sucursal_id) REFERENCES compras (id, sucursal_id),
    CONSTRAINT fk_detalle_compra_presentacion FOREIGN KEY (presentacion_id, variante_id, escala, factor)
        REFERENCES presentaciones (id, variante_id, escala, factor)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS conteos_iniciales (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    usuario_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    presentacion_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    factor DECIMAL(18,4) NOT NULL,
    cantidad_presentacion DECIMAL(18,4) NOT NULL,
    cantidad_base DECIMAL(18,4) NOT NULL,
    proveedor_id BIGINT UNSIGNED NULL,
    importe DECIMAL(18,2) NULL,
    detalle_compra_id BIGINT UNSIGNED NULL,
    contado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    conciliado_en DATETIME(6) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_conteos_iniciales_detalle (detalle_compra_id),
    KEY ix_conteos_iniciales_sede_conciliacion (sucursal_id, conciliado_en, id),
    CONSTRAINT ck_conteos_iniciales_conversion CHECK (
        cantidad_presentacion > 0 AND cantidad_base = cantidad_presentacion * factor
        AND (escala <> 0 OR cantidad_base = TRUNCATE(cantidad_base, 0))
    ),
    CONSTRAINT ck_conteos_iniciales_conciliacion CHECK (
        (importe IS NULL OR importe >= 0) AND (
            (detalle_compra_id IS NULL AND conciliado_en IS NULL)
            OR (detalle_compra_id IS NOT NULL AND conciliado_en IS NOT NULL AND conciliado_en >= contado_en)
        )
    ),
    CONSTRAINT fk_conteos_iniciales_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales (id),
    CONSTRAINT fk_conteos_iniciales_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT fk_conteos_iniciales_proveedor FOREIGN KEY (proveedor_id) REFERENCES proveedores (id),
    CONSTRAINT fk_conteos_iniciales_presentacion FOREIGN KEY (presentacion_id, variante_id, escala, factor)
        REFERENCES presentaciones (id, variante_id, escala, factor),
    CONSTRAINT fk_conteos_iniciales_detalle FOREIGN KEY (detalle_compra_id, sucursal_id, variante_id, escala)
        REFERENCES detalle_compra (id, sucursal_id, variante_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS existencias (
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    unidad_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    saldo DECIMAL(18,4) NOT NULL DEFAULT 0,
    minimo DECIMAL(18,4) NULL,
    PRIMARY KEY (sucursal_id, variante_id),
    UNIQUE KEY uq_existencias_contexto (sucursal_id, variante_id, escala),
    KEY ix_existencias_variante_sede (variante_id, sucursal_id),
    CONSTRAINT ck_existencias_cantidad CHECK (
        saldo >= 0 AND (minimo IS NULL OR minimo >= 0)
        AND (escala <> 0 OR (saldo = TRUNCATE(saldo, 0) AND (minimo IS NULL OR minimo = TRUNCATE(minimo, 0))))
    ),
    CONSTRAINT fk_existencias_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales (id),
    CONSTRAINT fk_existencias_variante FOREIGN KEY (variante_id, unidad_id, escala)
        REFERENCES variantes (id, unidad_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS lotes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    detalle_compra_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    codigo VARCHAR(48) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    referencia_proveedor VARCHAR(120) NULL,
    ubicacion VARCHAR(120) NULL,
    cantidad_inicial DECIMAL(18,4) NOT NULL,
    saldo DECIMAL(18,4) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_lotes_codigo (codigo),
    UNIQUE KEY uq_lotes_contexto (id, sucursal_id, variante_id, escala),
    KEY ix_lotes_sucursal_variante (sucursal_id, variante_id, saldo, id),
    CONSTRAINT ck_lotes_codigo CHECK (codigo REGEXP '^LOTE-[A-Z0-9]+$'),
    CONSTRAINT ck_lotes_cantidad CHECK (
        cantidad_inicial > 0 AND saldo >= 0
        AND (escala <> 0 OR (cantidad_inicial = TRUNCATE(cantidad_inicial, 0) AND saldo = TRUNCATE(saldo, 0)))
    ),
    CONSTRAINT fk_lotes_detalle FOREIGN KEY (detalle_compra_id, sucursal_id, variante_id, escala)
        REFERENCES detalle_compra (id, sucursal_id, variante_id, escala),
    CONSTRAINT fk_lotes_existencia FOREIGN KEY (sucursal_id, variante_id, escala)
        REFERENCES existencias (sucursal_id, variante_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS movimientos_stock (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    lote_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    usuario_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NOT NULL,
    tipo ENUM('entrada', 'ajuste') NOT NULL,
    lote_entrada_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN tipo = 'entrada' THEN lote_id END) PERSISTENT,
    cantidad DECIMAL(18,4) NOT NULL,
    saldo_anterior DECIMAL(18,4) NOT NULL,
    saldo_posterior DECIMAL(18,4) NOT NULL,
    motivo VARCHAR(255) NULL,
    ocurrido_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_movimientos_stock_entrada (lote_entrada_id),
    UNIQUE KEY uq_movimientos_stock_solicitud_lote (solicitud_id, lote_id),
    KEY ix_movimientos_stock_sede_variante_fecha (sucursal_id, variante_id, ocurrido_en, id),
    CONSTRAINT ck_movimientos_stock_cantidad CHECK (
        cantidad <> 0 AND saldo_anterior >= 0 AND saldo_posterior >= 0 AND saldo_anterior + cantidad = saldo_posterior
        AND (escala <> 0 OR (cantidad = TRUNCATE(cantidad, 0) AND saldo_anterior = TRUNCATE(saldo_anterior, 0)))
    ),
    CONSTRAINT ck_movimientos_stock_tipo CHECK (
        (tipo = 'entrada' AND saldo_anterior = 0 AND cantidad > 0)
        OR (tipo = 'ajuste' AND motivo IS NOT NULL AND CHAR_LENGTH(TRIM(motivo)) > 0)
    ),
    CONSTRAINT fk_movimientos_stock_lote FOREIGN KEY (lote_id, sucursal_id, variante_id, escala)
        REFERENCES lotes (id, sucursal_id, variante_id, escala),
    CONSTRAINT fk_movimientos_stock_solicitud FOREIGN KEY (solicitud_id, sucursal_id, usuario_id)
        REFERENCES solicitudes_idempotentes (id, sucursal_id, usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS precios (
    variante_id BIGINT UNSIGNED NOT NULL,
    precio DECIMAL(18,4) NULL,
    margen_objetivo DECIMAL(7,4) NULL,
    version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    actualizado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (variante_id),
    CONSTRAINT ck_precios_valores CHECK (
        (precio IS NULL OR precio > 0) AND (margen_objetivo IS NULL OR (margen_objetivo >= 0 AND margen_objetivo < 100))
        AND version > 0
    ),
    CONSTRAINT fk_precios_variante FOREIGN KEY (variante_id) REFERENCES variantes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS precios_sucursal (
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    precio DECIMAL(18,4) NULL,
    margen_objetivo DECIMAL(7,4) NULL,
    version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    actualizado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (sucursal_id, variante_id),
    CONSTRAINT ck_precios_sucursal_valores CHECK (
        (precio IS NULL OR precio > 0) AND (margen_objetivo IS NULL OR (margen_objetivo >= 0 AND margen_objetivo < 100))
        AND version > 0
    ),
    CONSTRAINT fk_precios_sucursal_sede FOREIGN KEY (sucursal_id) REFERENCES sucursales (id),
    CONSTRAINT fk_precios_sucursal_variante FOREIGN KEY (variante_id) REFERENCES variantes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS historial_precios (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    variante_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NULL,
    sucursal_ambito BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(sucursal_id, 0)) PERSISTENT,
    usuario_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NULL,
    version BIGINT UNSIGNED NOT NULL,
    precio_anterior DECIMAL(18,4) NULL,
    precio_nuevo DECIMAL(18,4) NULL,
    margen_anterior DECIMAL(7,4) NULL,
    margen_nuevo DECIMAL(7,4) NULL,
    ocurrido_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_historial_precios_version (variante_id, sucursal_ambito, version),
    KEY ix_historial_precios_variante_sede_fecha (variante_id, sucursal_id, ocurrido_en, id),
    CONSTRAINT ck_historial_precios_valores CHECK (
        version > 0 AND (precio_anterior IS NULL OR precio_anterior > 0) AND (precio_nuevo IS NULL OR precio_nuevo > 0)
        AND (margen_anterior IS NULL OR (margen_anterior >= 0 AND margen_anterior < 100))
        AND (margen_nuevo IS NULL OR (margen_nuevo >= 0 AND margen_nuevo < 100))
        AND (NOT (precio_anterior <=> precio_nuevo) OR NOT (margen_anterior <=> margen_nuevo))
    ),
    CONSTRAINT fk_historial_precios_variante FOREIGN KEY (variante_id) REFERENCES variantes (id),
    CONSTRAINT fk_historial_precios_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales (id),
    CONSTRAINT fk_historial_precios_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT fk_historial_precios_solicitud FOREIGN KEY (solicitud_id) REFERENCES solicitudes_idempotentes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS adjuntos_compra (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    compra_id BIGINT UNSIGNED NOT NULL,
    usuario_id BIGINT UNSIGNED NOT NULL,
    clave_almacenamiento VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    formato ENUM('jpeg', 'png', 'webp') NOT NULL,
    bytes INT UNSIGNED NOT NULL,
    huella VARBINARY(32) NOT NULL,
    creado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_adjuntos_compra_clave (clave_almacenamiento),
    KEY ix_adjuntos_compra_compra (compra_id, id),
    CONSTRAINT ck_adjuntos_compra_datos CHECK (
        clave_almacenamiento REGEXP '^[A-Za-z0-9_-]+$' AND formato IN ('jpeg', 'png', 'webp')
        AND bytes BETWEEN 1 AND 10485760 AND OCTET_LENGTH(huella) = 32
    ),
    CONSTRAINT fk_adjuntos_compra_compra FOREIGN KEY (compra_id) REFERENCES compras (id),
    CONSTRAINT fk_adjuntos_compra_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Estructura incorporada por 007_crear_ventas_y_caja.sql.
ALTER TABLE movimientos_stock
    DROP CONSTRAINT IF EXISTS ck_movimientos_stock_tipo;

ALTER TABLE movimientos_stock
    ADD COLUMN IF NOT EXISTS devolucion_lote_id BIGINT UNSIGNED NULL AFTER solicitud_id,
    MODIFY COLUMN tipo ENUM('entrada', 'ajuste', 'salida', 'reingreso') NOT NULL;

ALTER TABLE movimientos_stock
    ADD CONSTRAINT ck_movimientos_stock_tipo CHECK (
        (tipo = 'entrada' AND saldo_anterior = 0 AND cantidad > 0 AND devolucion_lote_id IS NULL)
        OR (tipo = 'ajuste' AND motivo IS NOT NULL AND CHAR_LENGTH(TRIM(motivo)) > 0
            AND devolucion_lote_id IS NULL)
        OR (tipo = 'salida' AND cantidad < 0 AND devolucion_lote_id IS NULL)
        OR (tipo = 'reingreso' AND cantidad > 0 AND devolucion_lote_id IS NOT NULL)
    );

CREATE TABLE IF NOT EXISTS cajas (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    codigo VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    activa TINYINT UNSIGNED NOT NULL DEFAULT 1,
    creada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_cajas_sucursal_codigo (sucursal_id, codigo),
    UNIQUE KEY uq_cajas_contexto (id, sucursal_id),
    KEY ix_cajas_sucursal_nombre (sucursal_id, nombre, id),
    CONSTRAINT ck_cajas_datos CHECK (
        CHAR_LENGTH(TRIM(codigo)) > 0 AND CHAR_LENGTH(TRIM(nombre)) > 0 AND activa IN (0, 1)
    ),
    CONSTRAINT fk_cajas_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS sesiones_caja (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    caja_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    abierta_por_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NOT NULL,
    fondo_inicial DECIMAL(18,2) NOT NULL,
    abierta_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    cerrada_por_id BIGINT UNSIGNED NULL,
    monto_declarado DECIMAL(18,2) NULL,
    cerrada_en DATETIME(6) NULL,
    abierta_unica BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN cerrada_en IS NULL THEN caja_id END) PERSISTENT,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sesiones_caja_abierta (abierta_unica),
    UNIQUE KEY uq_sesiones_caja_solicitud (solicitud_id),
    UNIQUE KEY uq_sesiones_caja_contexto (id, sucursal_id),
    KEY ix_sesiones_caja_caja_fecha (caja_id, abierta_en, id),
    KEY ix_sesiones_caja_sucursal_fecha (sucursal_id, abierta_en, id),
    CONSTRAINT ck_sesiones_caja_datos CHECK (
        fondo_inicial >= 0
        AND (monto_declarado IS NULL OR monto_declarado >= 0)
        AND (
            (cerrada_en IS NULL AND cerrada_por_id IS NULL AND monto_declarado IS NULL)
            OR (cerrada_en IS NOT NULL AND cerrada_por_id IS NOT NULL AND monto_declarado IS NOT NULL
                AND cerrada_en >= abierta_en)
        )
    ),
    CONSTRAINT fk_sesiones_caja_caja FOREIGN KEY (caja_id, sucursal_id) REFERENCES cajas (id, sucursal_id),
    CONSTRAINT fk_sesiones_caja_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales (id),
    CONSTRAINT fk_sesiones_caja_apertura FOREIGN KEY (abierta_por_id) REFERENCES usuarios (id),
    CONSTRAINT fk_sesiones_caja_cierre FOREIGN KEY (cerrada_por_id) REFERENCES usuarios (id),
    CONSTRAINT fk_sesiones_caja_solicitud FOREIGN KEY (solicitud_id, sucursal_id, abierta_por_id)
        REFERENCES solicitudes_idempotentes (id, sucursal_id, usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS ventas (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    sesion_caja_id BIGINT UNSIGNED NOT NULL,
    vendedor_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NOT NULL,
    subtotal DECIMAL(18,2) NOT NULL,
    descuento DECIMAL(18,2) NOT NULL DEFAULT 0,
    descuento_tipo ENUM('porcentaje', 'fijo') NULL,
    descuento_valor DECIMAL(18,4) NULL,
    recargo DECIMAL(18,2) NOT NULL DEFAULT 0,
    recargo_tipo ENUM('porcentaje', 'fijo') NULL,
    recargo_valor DECIMAL(18,4) NULL,
    total DECIMAL(18,2) NOT NULL,
    confirmada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_ventas_solicitud (solicitud_id),
    UNIQUE KEY uq_ventas_contexto (id, sucursal_id),
    UNIQUE KEY uq_ventas_cobro_contexto (id, sucursal_id, sesion_caja_id),
    KEY ix_ventas_sucursal_fecha (sucursal_id, confirmada_en, id),
    KEY ix_ventas_sesion_fecha (sesion_caja_id, confirmada_en, id),
    KEY ix_ventas_vendedor_fecha (vendedor_id, confirmada_en, id),
    CONSTRAINT ck_ventas_totales CHECK (
        subtotal >= 0 AND descuento >= 0 AND descuento <= subtotal
        AND recargo >= 0
        AND (
            (descuento = 0 AND descuento_tipo IS NULL AND descuento_valor IS NULL)
            OR (descuento > 0 AND descuento_tipo IS NOT NULL AND descuento_valor IS NOT NULL AND (
                (descuento_tipo = 'porcentaje' AND descuento_valor > 0
                    AND descuento = ROUND(subtotal * descuento_valor / 100, 2))
                OR (descuento_tipo = 'fijo' AND descuento_valor > 0
                    AND descuento = descuento_valor)
            ))
        )
        AND (
            (recargo = 0 AND recargo_tipo IS NULL AND recargo_valor IS NULL)
            OR (recargo > 0 AND recargo_tipo IS NOT NULL AND recargo_valor IS NOT NULL AND (
                (recargo_tipo = 'porcentaje' AND recargo_valor > 0
                    AND recargo = ROUND(subtotal * recargo_valor / 100, 2))
                OR (recargo_tipo = 'fijo' AND recargo_valor > 0
                    AND recargo = recargo_valor)
            ))
        )
        AND total >= 0 AND total = subtotal - descuento + recargo
    ),
    CONSTRAINT fk_ventas_sesion FOREIGN KEY (sesion_caja_id, sucursal_id)
        REFERENCES sesiones_caja (id, sucursal_id),
    CONSTRAINT fk_ventas_vendedor FOREIGN KEY (vendedor_id) REFERENCES usuarios (id),
    CONSTRAINT fk_ventas_solicitud FOREIGN KEY (solicitud_id, sucursal_id, vendedor_id)
        REFERENCES solicitudes_idempotentes (id, sucursal_id, usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS detalle_venta (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    venta_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    presentacion_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    factor DECIMAL(18,4) NOT NULL,
    cantidad_presentacion DECIMAL(18,4) NOT NULL,
    cantidad_base DECIMAL(18,4) NOT NULL,
    precio_unitario_base DECIMAL(18,4) NOT NULL,
    importe_bruto DECIMAL(18,2) NOT NULL,
    descuento DECIMAL(18,2) NOT NULL DEFAULT 0,
    recargo DECIMAL(18,2) NOT NULL DEFAULT 0,
    total DECIMAL(18,2) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_detalle_venta_contexto (id, sucursal_id, variante_id, escala),
    KEY ix_detalle_venta_venta (venta_id, id),
    KEY ix_detalle_venta_variante_sucursal (variante_id, sucursal_id),
    CONSTRAINT ck_detalle_venta_conversion CHECK (
        factor > 0 AND cantidad_presentacion > 0 AND cantidad_base = cantidad_presentacion * factor
        AND (escala <> 0 OR cantidad_base = TRUNCATE(cantidad_base, 0))
    ),
    CONSTRAINT ck_detalle_venta_importes CHECK (
        precio_unitario_base > 0
        AND importe_bruto >= 0 AND importe_bruto = ROUND(cantidad_base * precio_unitario_base, 2)
        AND descuento >= 0 AND descuento <= importe_bruto
        AND recargo >= 0
        AND total >= 0 AND total = importe_bruto - descuento + recargo
    ),
    CONSTRAINT fk_detalle_venta_venta FOREIGN KEY (venta_id, sucursal_id)
        REFERENCES ventas (id, sucursal_id),
    CONSTRAINT fk_detalle_venta_presentacion FOREIGN KEY (presentacion_id, variante_id, escala, factor)
        REFERENCES presentaciones (id, variante_id, escala, factor)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS salida_lotes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    detalle_venta_id BIGINT UNSIGNED NOT NULL,
    lote_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    cantidad DECIMAL(18,4) NOT NULL,
    costo_unitario_base DECIMAL(18,4) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_salida_lotes_detalle_lote (detalle_venta_id, lote_id),
    UNIQUE KEY uq_salida_lotes_contexto (id, sucursal_id, variante_id, escala),
    KEY ix_salida_lotes_lote (lote_id, sucursal_id, id),
    CONSTRAINT ck_salida_lotes_datos CHECK (
        cantidad > 0 AND costo_unitario_base >= 0
        AND (escala <> 0 OR cantidad = TRUNCATE(cantidad, 0))
    ),
    CONSTRAINT fk_salida_lotes_detalle FOREIGN KEY (detalle_venta_id, sucursal_id, variante_id, escala)
        REFERENCES detalle_venta (id, sucursal_id, variante_id, escala),
    CONSTRAINT fk_salida_lotes_lote FOREIGN KEY (lote_id, sucursal_id, variante_id, escala)
        REFERENCES lotes (id, sucursal_id, variante_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS pagos (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    venta_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    sesion_caja_id BIGINT UNSIGNED NOT NULL,
    cobrador_id BIGINT UNSIGNED NOT NULL,
    medio ENUM('efectivo', 'transferencia', 'tarjeta') NOT NULL,
    importe DECIMAL(18,2) NOT NULL,
    pagado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_pagos_movimiento (id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe),
    UNIQUE KEY uq_pagos_reintegro (id, venta_id, sucursal_id, medio),
    KEY ix_pagos_venta (venta_id, id),
    KEY ix_pagos_sesion_fecha (sesion_caja_id, pagado_en, id),
    CONSTRAINT ck_pagos_importe CHECK (importe > 0),
    CONSTRAINT fk_pagos_venta FOREIGN KEY (venta_id, sucursal_id, sesion_caja_id)
        REFERENCES ventas (id, sucursal_id, sesion_caja_id),
    CONSTRAINT fk_pagos_cobrador FOREIGN KEY (cobrador_id) REFERENCES usuarios (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS devoluciones (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    venta_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    tipo ENUM('anulacion', 'devolucion_total', 'devolucion_parcial') NOT NULL,
    solicitante_id BIGINT UNSIGNED NOT NULL,
    autorizador_id BIGINT UNSIGNED NOT NULL,
    autorizada_en DATETIME(6) NOT NULL,
    ejecutor_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    total DECIMAL(18,2) NOT NULL,
    registrada_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    anulacion_unica BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN tipo = 'anulacion' THEN venta_id END) PERSISTENT,
    PRIMARY KEY (id),
    UNIQUE KEY uq_devoluciones_anulacion (anulacion_unica),
    UNIQUE KEY uq_devoluciones_solicitud (solicitud_id),
    UNIQUE KEY uq_devoluciones_contexto (id, sucursal_id),
    UNIQUE KEY uq_devoluciones_venta_contexto (id, venta_id, sucursal_id),
    KEY ix_devoluciones_venta_fecha (venta_id, registrada_en, id),
    KEY ix_devoluciones_sucursal_fecha (sucursal_id, registrada_en, id),
    CONSTRAINT ck_devoluciones_datos CHECK (
        CHAR_LENGTH(TRIM(motivo)) > 0 AND total >= 0
        AND autorizada_en <= registrada_en
    ),
    CONSTRAINT fk_devoluciones_venta FOREIGN KEY (venta_id, sucursal_id)
        REFERENCES ventas (id, sucursal_id),
    CONSTRAINT fk_devoluciones_solicitante FOREIGN KEY (solicitante_id) REFERENCES usuarios (id),
    CONSTRAINT fk_devoluciones_autorizador FOREIGN KEY (autorizador_id) REFERENCES usuarios (id),
    CONSTRAINT fk_devoluciones_ejecutor FOREIGN KEY (ejecutor_id) REFERENCES usuarios (id),
    CONSTRAINT fk_devoluciones_solicitud FOREIGN KEY (solicitud_id, sucursal_id, ejecutor_id)
        REFERENCES solicitudes_idempotentes (id, sucursal_id, usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS detalle_devolucion (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    devolucion_id BIGINT UNSIGNED NOT NULL,
    detalle_venta_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    cantidad_base DECIMAL(18,4) NOT NULL,
    importe DECIMAL(18,2) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_detalle_devolucion_venta (devolucion_id, detalle_venta_id),
    UNIQUE KEY uq_detalle_devolucion_contexto (id, sucursal_id, variante_id, escala),
    KEY ix_detalle_devolucion_detalle_venta (detalle_venta_id, devolucion_id),
    CONSTRAINT ck_detalle_devolucion_datos CHECK (
        cantidad_base > 0 AND importe >= 0
        AND (escala <> 0 OR cantidad_base = TRUNCATE(cantidad_base, 0))
    ),
    CONSTRAINT fk_detalle_devolucion_devolucion FOREIGN KEY (devolucion_id, sucursal_id)
        REFERENCES devoluciones (id, sucursal_id),
    CONSTRAINT fk_detalle_devolucion_venta FOREIGN KEY (detalle_venta_id, sucursal_id, variante_id, escala)
        REFERENCES detalle_venta (id, sucursal_id, variante_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS devolucion_lotes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    detalle_devolucion_id BIGINT UNSIGNED NOT NULL,
    salida_lote_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    variante_id BIGINT UNSIGNED NOT NULL,
    escala TINYINT UNSIGNED NOT NULL,
    cantidad DECIMAL(18,4) NOT NULL,
    costo_unitario_base DECIMAL(18,4) NOT NULL,
    destino ENUM('reingreso', 'cuarentena', 'descarte') NOT NULL,
    motivo VARCHAR(255) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_devolucion_lotes_origen (detalle_devolucion_id, salida_lote_id),
    UNIQUE KEY uq_devolucion_lotes_contexto (id, sucursal_id, variante_id, escala),
    KEY ix_devolucion_lotes_salida (salida_lote_id, id),
    CONSTRAINT ck_devolucion_lotes_datos CHECK (
        cantidad > 0 AND costo_unitario_base >= 0
        AND (escala <> 0 OR cantidad = TRUNCATE(cantidad, 0))
        AND (destino = 'reingreso' OR (motivo IS NOT NULL AND CHAR_LENGTH(TRIM(motivo)) > 0))
    ),
    CONSTRAINT fk_devolucion_lotes_detalle FOREIGN KEY (detalle_devolucion_id, sucursal_id, variante_id, escala)
        REFERENCES detalle_devolucion (id, sucursal_id, variante_id, escala),
    CONSTRAINT fk_devolucion_lotes_salida FOREIGN KEY (salida_lote_id, sucursal_id, variante_id, escala)
        REFERENCES salida_lotes (id, sucursal_id, variante_id, escala)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

ALTER TABLE movimientos_stock
    ADD UNIQUE KEY IF NOT EXISTS uq_movimientos_stock_devolucion_lote (devolucion_lote_id);

ALTER TABLE movimientos_stock
    DROP FOREIGN KEY IF EXISTS fk_movimientos_stock_devolucion_lote;

ALTER TABLE movimientos_stock
    ADD CONSTRAINT fk_movimientos_stock_devolucion_lote
        FOREIGN KEY (devolucion_lote_id, sucursal_id, variante_id, escala)
        REFERENCES devolucion_lotes (id, sucursal_id, variante_id, escala);

CREATE TABLE IF NOT EXISTS reintegros (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    devolucion_id BIGINT UNSIGNED NOT NULL,
    venta_id BIGINT UNSIGNED NOT NULL,
    pago_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    sesion_caja_id BIGINT UNSIGNED NOT NULL,
    usuario_id BIGINT UNSIGNED NOT NULL,
    medio ENUM('efectivo', 'transferencia', 'tarjeta') NOT NULL,
    importe DECIMAL(18,2) NOT NULL,
    reintegrado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_reintegros_movimiento (id, sucursal_id, sesion_caja_id, usuario_id, medio, importe),
    UNIQUE KEY uq_reintegros_devolucion_pago (devolucion_id, pago_id),
    KEY ix_reintegros_devolucion (devolucion_id, id),
    KEY ix_reintegros_pago (pago_id, devolucion_id),
    KEY ix_reintegros_sesion_fecha (sesion_caja_id, reintegrado_en, id),
    CONSTRAINT ck_reintegros_importe CHECK (importe > 0),
    CONSTRAINT fk_reintegros_devolucion FOREIGN KEY (devolucion_id, venta_id, sucursal_id)
        REFERENCES devoluciones (id, venta_id, sucursal_id),
    CONSTRAINT fk_reintegros_pago FOREIGN KEY (pago_id, venta_id, sucursal_id, medio)
        REFERENCES pagos (id, venta_id, sucursal_id, medio),
    CONSTRAINT fk_reintegros_sesion FOREIGN KEY (sesion_caja_id, sucursal_id)
        REFERENCES sesiones_caja (id, sucursal_id),
    CONSTRAINT fk_reintegros_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS movimientos_caja (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    sesion_caja_id BIGINT UNSIGNED NOT NULL,
    usuario_id BIGINT UNSIGNED NOT NULL,
    solicitud_id BIGINT UNSIGNED NULL,
    pago_id BIGINT UNSIGNED NULL,
    reintegro_id BIGINT UNSIGNED NULL,
    tipo ENUM('ingreso', 'egreso') NOT NULL,
    medio ENUM('efectivo', 'transferencia', 'tarjeta') NOT NULL,
    importe DECIMAL(18,2) NOT NULL,
    origen ENUM('venta', 'devolucion', 'manual') NOT NULL,
    motivo VARCHAR(255) NULL,
    ocurrido_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_movimientos_caja_solicitud (solicitud_id),
    UNIQUE KEY uq_movimientos_caja_pago (pago_id),
    UNIQUE KEY uq_movimientos_caja_reintegro (reintegro_id),
    KEY ix_movimientos_caja_sesion_fecha (sesion_caja_id, ocurrido_en, id),
    KEY ix_movimientos_caja_sucursal_medio_fecha (sucursal_id, medio, ocurrido_en, id),
    KEY ix_movimientos_caja_usuario_fecha (usuario_id, ocurrido_en, id),
    CONSTRAINT ck_movimientos_caja_datos CHECK (
        importe > 0
        AND (
            (origen = 'venta' AND tipo = 'ingreso' AND pago_id IS NOT NULL
                AND reintegro_id IS NULL AND solicitud_id IS NULL)
            OR (origen = 'devolucion' AND tipo = 'egreso' AND reintegro_id IS NOT NULL
                AND pago_id IS NULL AND solicitud_id IS NULL)
            OR (origen = 'manual' AND pago_id IS NULL AND reintegro_id IS NULL
                AND solicitud_id IS NOT NULL AND motivo IS NOT NULL AND CHAR_LENGTH(TRIM(motivo)) > 0)
        )
    ),
    CONSTRAINT fk_movimientos_caja_sesion FOREIGN KEY (sesion_caja_id, sucursal_id)
        REFERENCES sesiones_caja (id, sucursal_id),
    CONSTRAINT fk_movimientos_caja_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT fk_movimientos_caja_solicitud FOREIGN KEY (solicitud_id, sucursal_id, usuario_id)
        REFERENCES solicitudes_idempotentes (id, sucursal_id, usuario_id),
    CONSTRAINT fk_movimientos_caja_pago FOREIGN KEY (pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
        REFERENCES pagos (id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe),
    CONSTRAINT fk_movimientos_caja_reintegro FOREIGN KEY (reintegro_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
        REFERENCES reintegros (id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

CREATE TABLE IF NOT EXISTS arqueos_caja (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    sesion_caja_id BIGINT UNSIGNED NOT NULL,
    sucursal_id BIGINT UNSIGNED NOT NULL,
    medio ENUM('efectivo', 'transferencia', 'tarjeta') NOT NULL,
    monto_esperado DECIMAL(18,2) NOT NULL,
    monto_declarado DECIMAL(18,2) NOT NULL,
    diferencia DECIMAL(18,2) NOT NULL,
    motivo VARCHAR(255) NULL,
    registrado_por_id BIGINT UNSIGNED NOT NULL,
    registrado_en DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    PRIMARY KEY (id),
    UNIQUE KEY uq_arqueos_caja_sesion_medio (sesion_caja_id, medio),
    KEY ix_arqueos_caja_sucursal_fecha (sucursal_id, registrado_en, id),
    CONSTRAINT ck_arqueos_caja_datos CHECK (
        monto_esperado >= 0 AND monto_declarado >= 0
        AND diferencia = monto_declarado - monto_esperado
        AND (diferencia = 0 OR (motivo IS NOT NULL AND CHAR_LENGTH(TRIM(motivo)) > 0))
    ),
    CONSTRAINT fk_arqueos_caja_sesion FOREIGN KEY (sesion_caja_id, sucursal_id)
        REFERENCES sesiones_caja (id, sucursal_id),
    CONSTRAINT fk_arqueos_caja_usuario FOREIGN KEY (registrado_por_id) REFERENCES usuarios (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Un cambio del identificador se rechaza por la nulabilidad del campo protegido.
CREATE TRIGGER IF NOT EXISTS conservar_identificador_variante
BEFORE UPDATE ON variantes
FOR EACH ROW SET NEW.codigo_interno = IF(NEW.codigo_interno = OLD.codigo_interno, OLD.codigo_interno, NULL);

CREATE TRIGGER IF NOT EXISTS conservar_asociacion_codigo_producto
BEFORE UPDATE ON codigos_producto
FOR EACH ROW SET NEW.valor_normalizado = IF(
    (NEW.proveedor_id <=> OLD.proveedor_id) AND NEW.ambito = OLD.ambito AND NEW.tipo = OLD.tipo
    AND NEW.presentacion_id = OLD.presentacion_id AND NEW.valor_original = OLD.valor_original
    AND NEW.valor_normalizado = OLD.valor_normalizado, OLD.valor_normalizado, NULL
);

CREATE TRIGGER IF NOT EXISTS conservar_origen_lote
BEFORE UPDATE ON lotes
FOR EACH ROW SET NEW.detalle_compra_id = IF(
    NEW.detalle_compra_id = OLD.detalle_compra_id AND NEW.sucursal_id = OLD.sucursal_id
    AND NEW.variante_id = OLD.variante_id AND NEW.escala = OLD.escala AND NEW.codigo = OLD.codigo
    AND NEW.cantidad_inicial = OLD.cantidad_inicial, OLD.detalle_compra_id, NULL
);

CREATE TRIGGER IF NOT EXISTS impedir_edicion_compra
BEFORE UPDATE ON compras
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El ingreso confirmado es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_compra
BEFORE DELETE ON compras
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El ingreso confirmado se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_detalle_compra
BEFORE UPDATE ON detalle_compra
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El costo y la cantidad confirmados se conservan';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_detalle_compra
BEFORE DELETE ON detalle_compra
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El detalle confirmado se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_movimiento_stock
BEFORE UPDATE ON movimientos_stock
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Los movimientos de stock son inmutables';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_movimiento_stock
BEFORE DELETE ON movimientos_stock
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Los movimientos de stock se conservan';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_historial_precios
BEFORE UPDATE ON historial_precios
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El historial de precios es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_historial_precios
BEFORE DELETE ON historial_precios
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El historial de precios se conserva';

-- Disparadores incorporados por 007_crear_ventas_y_caja.sql.
CREATE TRIGGER IF NOT EXISTS conservar_apertura_sesion_caja
BEFORE UPDATE ON sesiones_caja
FOR EACH ROW
    SET NEW.caja_id = IF(
        OLD.cerrada_en IS NULL
        AND NEW.caja_id = OLD.caja_id
        AND NEW.sucursal_id = OLD.sucursal_id
        AND NEW.abierta_por_id = OLD.abierta_por_id
        AND NEW.solicitud_id = OLD.solicitud_id
        AND NEW.fondo_inicial = OLD.fondo_inicial
        AND NEW.abierta_en = OLD.abierta_en,
        NEW.caja_id, NULL);

CREATE TRIGGER IF NOT EXISTS impedir_borrado_sesion_caja
BEFORE DELETE ON sesiones_caja
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La sesión de caja se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_venta
BEFORE UPDATE ON ventas
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La venta confirmada es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_venta
BEFORE DELETE ON ventas
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La venta confirmada se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_detalle_venta
BEFORE UPDATE ON detalle_venta
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El detalle de venta es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_detalle_venta
BEFORE DELETE ON detalle_venta
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El detalle de venta se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_salida_lote
BEFORE UPDATE ON salida_lotes
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La salida de lote es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_salida_lote
BEFORE DELETE ON salida_lotes
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La salida de lote se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_pago
BEFORE UPDATE ON pagos
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El pago confirmado es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_pago
BEFORE DELETE ON pagos
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El pago confirmado se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_devolucion
BEFORE UPDATE ON devoluciones
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La devolución registrada es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_devolucion
BEFORE DELETE ON devoluciones
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La devolución registrada se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_detalle_devolucion
BEFORE UPDATE ON detalle_devolucion
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El detalle de devolución es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_detalle_devolucion
BEFORE DELETE ON detalle_devolucion
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El detalle de devolución se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_devolucion_lote
BEFORE UPDATE ON devolucion_lotes
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El lote devuelto es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_devolucion_lote
BEFORE DELETE ON devolucion_lotes
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El lote devuelto se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_reintegro
BEFORE UPDATE ON reintegros
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El reintegro registrado es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_reintegro
BEFORE DELETE ON reintegros
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El reintegro registrado se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_movimiento_caja
BEFORE UPDATE ON movimientos_caja
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El movimiento de caja es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_movimiento_caja
BEFORE DELETE ON movimientos_caja
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El movimiento de caja se conserva';

CREATE TRIGGER IF NOT EXISTS impedir_edicion_arqueo_caja
BEFORE UPDATE ON arqueos_caja
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El arqueo de caja es inmutable';

CREATE TRIGGER IF NOT EXISTS impedir_borrado_arqueo_caja
BEFORE DELETE ON arqueos_caja
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El arqueo de caja se conserva';

CREATE TRIGGER IF NOT EXISTS validar_reingreso_devolucion_lote
BEFORE INSERT ON movimientos_stock
FOR EACH ROW
    SET NEW.devolucion_lote_id = IF(
        NEW.tipo = 'reingreso',
        (SELECT id FROM devolucion_lotes
         WHERE id = NEW.devolucion_lote_id
           AND destino = 'reingreso'
           AND sucursal_id = NEW.sucursal_id
           AND variante_id = NEW.variante_id
           AND escala = NEW.escala
         LIMIT 1),
        NEW.devolucion_lote_id);

CREATE TRIGGER IF NOT EXISTS impedir_cambio_sucursal_con_caja_abierta
BEFORE UPDATE ON sesiones
FOR EACH ROW
    SET NEW.sucursal_activa_id = IF(
        NEW.sucursal_activa_id = OLD.sucursal_activa_id
        OR NOT EXISTS (
            SELECT 1 FROM sesiones_caja
            WHERE abierta_por_id = OLD.usuario_id AND cerrada_en IS NULL
        ),
        NEW.sucursal_activa_id, NULL);

-- Datos iniciales incorporados por 004_cargar_perfiles_y_permisos.sql.
START TRANSACTION;

INSERT INTO perfiles (codigo, nombre) VALUES
    ('administrador', 'Administrador'),
    ('vendedor', 'Vendedor'),
    ('encargado', 'Encargado'),
    ('deposito', 'Depósito')
ON DUPLICATE KEY UPDATE id = perfiles.id;

INSERT INTO permisos (modulo, accion, descripcion) VALUES
    ('permisos', 'administrar', 'Administrar concesiones y restricciones'),
    ('perfiles', 'consultar', 'Consultar perfiles'),
    ('sucursales', 'administrar', 'Administrar sucursales'),
    ('sucursales', 'reasignar', 'Reasignar usuarios a sucursales'),
    ('configuraciones', 'editar', 'Editar configuración de la sucursal activa'),
    ('catalogo', 'consultar', 'Consultar el catálogo operativo'),
    ('inventario', 'consultar', 'Consultar existencias de la sucursal activa'),
    ('inventario', 'consultar_otras_sucursales', 'Consultar existencias de otra sucursal autorizada'),
    ('inventario', 'ajustar', 'Ajustar inventario de la sucursal activa'),
    ('ventas', 'registrar', 'Registrar ventas en la sucursal activa'),
    ('caja', 'cobrar', 'Cobrar en la sucursal activa'),
    ('costos', 'consultar', 'Consultar costos de la sucursal activa'),
    ('ganancias', 'consultar', 'Consultar ganancias de la sucursal activa'),
    ('auditoria', 'consultar_simple', 'Consultar información operativa de auditoría'),
    ('auditoria', 'consultar_avanzada', 'Consultar movimientos y detalles de auditoría'),
    ('auditoria', 'consultar_global', 'Consultar auditoría de alcance global junto con el permiso de la vista')
ON DUPLICATE KEY UPDATE id = permisos.id;

-- El Administrador de sistema obtiene su alcance del motor de permisos.
INSERT INTO perfil_permisos (perfil_id, permiso_id, efecto)
SELECT perfil.id, permiso.id, 'conceder'
FROM (
    SELECT 'vendedor' AS perfil, 'catalogo' AS modulo, 'consultar' AS accion
    UNION ALL SELECT 'vendedor', 'inventario', 'consultar'
    UNION ALL SELECT 'vendedor', 'inventario', 'consultar_otras_sucursales'
    UNION ALL SELECT 'vendedor', 'ventas', 'registrar'
    UNION ALL SELECT 'vendedor', 'caja', 'cobrar'
    UNION ALL SELECT 'encargado', 'catalogo', 'consultar'
    UNION ALL SELECT 'encargado', 'inventario', 'consultar'
    UNION ALL SELECT 'encargado', 'inventario', 'consultar_otras_sucursales'
    UNION ALL SELECT 'encargado', 'inventario', 'ajustar'
    UNION ALL SELECT 'encargado', 'ventas', 'registrar'
    UNION ALL SELECT 'encargado', 'caja', 'cobrar'
    UNION ALL SELECT 'encargado', 'auditoria', 'consultar_simple'
    UNION ALL SELECT 'deposito', 'catalogo', 'consultar'
    UNION ALL SELECT 'deposito', 'inventario', 'consultar'
    UNION ALL SELECT 'deposito', 'inventario', 'consultar_otras_sucursales'
) AS plantilla
INNER JOIN perfiles AS perfil ON perfil.codigo = plantilla.perfil
INNER JOIN permisos AS permiso ON permiso.modulo = plantilla.modulo AND permiso.accion = plantilla.accion
ON DUPLICATE KEY UPDATE efecto = perfil_permisos.efecto;

-- Claves reservadas incorporadas por 005_habilitar_administracion.sql.
INSERT INTO permisos (modulo, accion, descripcion) VALUES
    ('perfiles', 'administrar', 'Administrar perfiles de acceso'),
    ('usuarios', 'administrar', 'Administrar cuentas de usuarios'),
    ('configuraciones', 'editar_general', 'Administrar configuración general')
ON DUPLICATE KEY UPDATE id = permisos.id;

-- Datos incorporados por 006_crear_inventario.sql.
INSERT INTO unidades (codigo, nombre, dimension, escala) VALUES
    ('u', 'Unidad', 'conteo', 0),
    ('kg', 'Kilogramo', 'masa', 4),
    ('m', 'Metro', 'longitud', 4)
ON DUPLICATE KEY UPDATE codigo = unidades.codigo;

INSERT INTO permisos (modulo, accion, descripcion) VALUES
    ('catalogo', 'editar', 'Editar el catálogo interno'),
    ('proveedores', 'editar', 'Editar proveedores'),
    ('compras', 'consultar', 'Consultar ingresos de mercadería'),
    ('compras', 'registrar', 'Registrar ingresos de mercadería'),
    ('compras', 'consultar_adjuntos', 'Consultar imágenes privadas de compras'),
    ('precios', 'editar_general', 'Editar precios generales'),
    ('precios', 'editar_sucursal', 'Editar precios de la sucursal activa'),
    ('precios', 'ajustar_masivo', 'Confirmar ajustes masivos de precios')
ON DUPLICATE KEY UPDATE id = permisos.id;

-- Datos incorporados por 007_crear_ventas_y_caja.sql.
INSERT INTO permisos (modulo, accion, descripcion) VALUES
    ('ventas', 'anular', 'Anular ventas de la sucursal activa'),
    ('ventas', 'devolver', 'Registrar devoluciones de ventas'),
    ('ventas', 'ajustar_total', 'Aplicar descuentos y recargos en ventas de la sucursal activa'),
    ('caja', 'abrir', 'Abrir cajas en la sucursal activa'),
    ('caja', 'cerrar', 'Cerrar cajas en la sucursal activa'),
    ('caja', 'registrar_movimiento', 'Registrar ingresos y egresos manuales de caja')
ON DUPLICATE KEY UPDATE id = permisos.id;

INSERT INTO _migraciones (nombre) VALUES
    ('003_crear_base_operativa.sql'),
    ('004_cargar_perfiles_y_permisos.sql'),
    ('005_habilitar_administracion.sql'),
    ('006_crear_inventario.sql'),
    ('007_crear_ventas_y_caja.sql');

COMMIT;
