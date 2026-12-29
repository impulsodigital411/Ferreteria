-- Requiere 006. Ejecutar con el cliente en utf8mb4 y la base autorizada seleccionada.
-- Registrar el archivo después de verificar estructura, datos y permisos.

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

START TRANSACTION;

INSERT INTO permisos (modulo, accion, descripcion) VALUES
    ('ventas', 'anular', 'Anular ventas de la sucursal activa'),
    ('ventas', 'devolver', 'Registrar devoluciones de ventas'),
    ('ventas', 'ajustar_total', 'Aplicar descuentos y recargos en ventas de la sucursal activa'),
    ('caja', 'abrir', 'Abrir cajas en la sucursal activa'),
    ('caja', 'cerrar', 'Cerrar cajas en la sucursal activa'),
    ('caja', 'registrar_movimiento', 'Registrar ingresos y egresos manuales de caja')
ON DUPLICATE KEY UPDATE id = permisos.id;

COMMIT;
