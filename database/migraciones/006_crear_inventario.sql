-- Requiere 005. Ejecutar con el cliente en utf8mb4 y la base autorizada seleccionada.
-- Registrar el archivo después de verificar estructura, datos y permisos.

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

START TRANSACTION;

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

COMMIT;
