import type { Consultar } from '../infraestructura/conexion.js';
import { ErrorHttp } from '../infraestructura/errores-http.js';
import { PERFIL_ADMINISTRADOR } from '../modulos/permisos/catalogo.js';

export async function bloquearAdministracion(consultar: Consultar) {
  await consultar('SELECT id FROM perfiles WHERE codigo = ? FOR UPDATE', [PERFIL_ADMINISTRADOR]);
}

export async function exigirAdministradorOperativo(consultar: Consultar) {
  const [administrador] = await consultar<{ operativo: number }[]>(`
    SELECT 1 AS operativo FROM perfiles AS p
    JOIN usuarios AS u ON u.perfil_id = p.id AND u.activo = 1
    JOIN usuario_sucursales AS a ON a.usuario_id = u.id AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6)
    JOIN sucursales AS s ON s.id = a.sucursal_id AND s.activa = 1
    WHERE p.codigo = ? AND p.activo = 1
    LIMIT 1 FOR UPDATE`, [PERFIL_ADMINISTRADOR]);
  if (!administrador) throw new ErrorHttp(409);
}
