-- Carga el catálogo y las concesiones iniciales aprobadas sobre una base con 003.
-- El ejecutor registra este archivo después de aplicar y verificar los datos.
-- Ejecutar con el cliente en utf8mb4.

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

COMMIT;
