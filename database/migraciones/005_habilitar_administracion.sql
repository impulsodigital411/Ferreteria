-- Requiere 004. Ejecutar con el cliente en utf8mb4.
-- Registrar el archivo después de verificar la estructura y las claves reservadas.

ALTER TABLE sesiones
    ADD COLUMN IF NOT EXISTS sucursal_activa_desde DATETIME(6) NULL AFTER sucursal_activa_id;

START TRANSACTION;

INSERT INTO permisos (modulo, accion, descripcion) VALUES
    ('perfiles', 'administrar', 'Administrar perfiles de acceso'),
    ('usuarios', 'administrar', 'Administrar cuentas de usuarios'),
    ('configuraciones', 'editar_general', 'Administrar configuración general')
ON DUPLICATE KEY UPDATE id = permisos.id;

COMMIT;
