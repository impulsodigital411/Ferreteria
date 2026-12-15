import { esTransaccionActiva, type Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { CATALOGO_PERMISOS, esClavePermiso, esEfectoPermiso, PERFIL_ADMINISTRADOR, type ClavePermiso, type EfectoPermiso } from './catalogo.js';

export type CambioPermiso = {
  destino: 'perfil' | 'usuario';
  id: string;
  permiso: ClavePermiso;
  efecto: EfectoPermiso | null;
};

async function verificarDestinoMutable(consultar: Consultar, cambio: CambioPermiso) {
  const [destino] = await consultar<{ codigo: string }[]>(cambio.destino === 'perfil'
    ? 'SELECT codigo FROM perfiles WHERE id = CAST(? AS UNSIGNED) FOR UPDATE'
    : `SELECT p.codigo FROM usuarios AS u INNER JOIN perfiles AS p ON p.id = u.perfil_id
       WHERE u.id = CAST(? AS UNSIGNED) FOR UPDATE`, [cambio.id]);

  if (!destino) throw new ErrorHttp(404);
  if (destino.codigo === PERFIL_ADMINISTRADOR) throw new ErrorHttp(403);
}

export async function guardarCambioPermiso(consultar: Consultar, contexto: ContextoAuditoria, cambio: CambioPermiso): Promise<boolean> {
  if (!esTransaccionActiva(consultar)) throw new Error('El cambio de permisos requiere una transacción activa');
  if (!cambio || (cambio.destino !== 'perfil' && cambio.destino !== 'usuario') || !esIdPersistente(cambio.id)
    || !esClavePermiso(cambio.permiso) || (cambio.efecto !== null && !esEfectoPermiso(cambio.efecto))) throw new ErrorHttp(400);
  if (CATALOGO_PERMISOS[cambio.permiso].alcance === 'administrativo') throw new ErrorHttp(403);

  const [actor] = await consultar<{ administrador: number }[]>(`
    SELECT 1 AS administrador FROM usuarios AS u
    INNER JOIN perfiles AS p ON p.id = u.perfil_id AND p.activo = 1
    WHERE u.id = CAST(? AS UNSIGNED) AND u.activo = 1 AND p.codigo = ?
    LOCK IN SHARE MODE`, [contexto.usuarioId, PERFIL_ADMINISTRADOR]);
  if (!actor || contexto.sucursalId !== null) throw new ErrorHttp(403);

  await verificarDestinoMutable(consultar, cambio);
  const [modulo, accion] = cambio.permiso.split('.');
  const [permiso] = await consultar<{ id: string }[]>(`
    SELECT CAST(id AS CHAR) AS id FROM permisos WHERE modulo = ? AND accion = ? LOCK IN SHARE MODE`, [modulo, accion]);
  if (!permiso) throw new ErrorHttp(404);

  const tabla = cambio.destino === 'perfil' ? 'perfil_permisos' : 'usuario_permisos';
  const columna = cambio.destino === 'perfil' ? 'perfil_id' : 'usuario_id';
  const filtro = `${columna} = CAST(? AS UNSIGNED) AND permiso_id = CAST(? AS UNSIGNED)`;
  const referencias = [cambio.id, permiso.id];
  const [previo] = await consultar<{ efecto: EfectoPermiso }[]>(`SELECT efecto FROM ${tabla} WHERE ${filtro} FOR UPDATE`, referencias);
  const anterior = previo?.efecto ?? null;
  if (anterior === cambio.efecto) return false;

  if (cambio.efecto === null) {
    await consultar(`DELETE FROM ${tabla} WHERE ${filtro}`, referencias);
  } else {
    await consultar(`INSERT INTO ${tabla} (${columna}, permiso_id, efecto)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?) ON DUPLICATE KEY UPDATE efecto = VALUES(efecto)`,
    [...referencias, cambio.efecto]);
  }

  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'permisos.administrar', entidad: cambio.destino, referencia: cambio.id,
    cambioPermiso: { permiso: cambio.permiso, anterior, nuevo: cambio.efecto },
  });
  return true;
}
