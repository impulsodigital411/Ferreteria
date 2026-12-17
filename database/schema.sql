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

INSERT INTO _migraciones (nombre) VALUES
    ('003_crear_base_operativa.sql'),
    ('004_cargar_perfiles_y_permisos.sql'),
    ('005_habilitar_administracion.sql');

COMMIT;
