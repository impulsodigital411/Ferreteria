import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { leerConfiguracionStock } from '../configuraciones/valores.js';
import { CATALOGO_PERMISOS, esClavePermiso, PERFIL_ADMINISTRADOR, type ClavePermiso, type EfectoPermiso } from './catalogo.js';

type Efectos = { individual: EfectoPermiso | null; perfil: EfectoPermiso | null };

export type PermisoOrdinario = Exclude<ClavePermiso, 'auditoria.consultar_global'>;
type VistaAuditoria = 'auditoria.consultar_simple' | 'auditoria.consultar_avanzada';
export type SolicitudPermiso =
  | { permiso: PermisoOrdinario; sucursalId?: string }
  | { permiso: 'auditoria.consultar_global'; vistaAuditoria: VistaAuditoria; sucursalId?: never };

export function resolverEfecto(efectos: Efectos | undefined): EfectoPermiso {
  return efectos?.individual ?? efectos?.perfil ?? 'denegar';
}

async function obtenerEfecto(consultar: Consultar, sesion: ContextoSesion, clave: ClavePermiso) {
  const [modulo, accion] = clave.split('.');
  const [efectos] = await consultar<Efectos[]>(`
    SELECT up.efecto AS individual, pp.efecto AS perfil
    FROM permisos AS p
    LEFT JOIN usuario_permisos AS up ON up.permiso_id = p.id AND up.usuario_id = CAST(? AS UNSIGNED)
    LEFT JOIN perfil_permisos AS pp ON pp.permiso_id = p.id AND pp.perfil_id = CAST(? AS UNSIGNED)
    WHERE p.modulo = ? AND p.accion = ?
    LOCK IN SHARE MODE`, [sesion.usuario.id, sesion.perfil.id, modulo, accion]);
  return resolverEfecto(efectos);
}

async function permitirStockExterno(consultar: Consultar, sesion: ContextoSesion, sucursalId: string) {
  const [asignacion] = await consultar<{ autorizada: number }[]>(`
    SELECT 1 AS autorizada FROM usuario_sucursales AS a
    INNER JOIN sucursales AS s ON s.id = a.sucursal_id AND s.activa = 1
    WHERE a.usuario_id = CAST(? AS UNSIGNED) AND a.sucursal_id = CAST(? AS UNSIGNED)
      AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6)
    LOCK IN SHARE MODE`, [sesion.usuario.id, sucursalId]);
  if (!asignacion) return false;

  return (await leerConfiguracionStock(consultar, sesion.sucursalActiva.id, true)).valorEfectivo;
}

export async function tienePermiso(consultar: Consultar, sesion: ContextoSesion, permiso: ClavePermiso): Promise<boolean> {
  if (!esClavePermiso(permiso)) return false;
  if (sesion.perfil.codigo === PERFIL_ADMINISTRADOR) return true;
  return await obtenerEfecto(consultar, sesion, permiso) === 'conceder';
}

export async function autorizarPermiso(
  consultar: Consultar, sesion: ContextoSesion, solicitud: SolicitudPermiso,
): Promise<string | null> {
  if (!esClavePermiso(solicitud.permiso)) throw new ErrorHttp(403);
  const { permiso, sucursalId } = solicitud;
  const { alcance } = CATALOGO_PERMISOS[permiso];
  const administrador = sesion.perfil.codigo === PERFIL_ADMINISTRADOR;
  if (alcance === 'administrativo' && !administrador) throw new ErrorHttp(403);
  if (!administrador && await obtenerEfecto(consultar, sesion, permiso) !== 'conceder') throw new ErrorHttp(403);

  if (solicitud.permiso === 'auditoria.consultar_global') {
    const vista = solicitud.vistaAuditoria;
    if (vista !== 'auditoria.consultar_simple' && vista !== 'auditoria.consultar_avanzada') throw new ErrorHttp(403);
    if (!administrador && await obtenerEfecto(consultar, sesion, vista) !== 'conceder') throw new ErrorHttp(403);
  }

  if (alcance === 'administracion_sucursal') {
    if (sucursalId === undefined) {
      if (!administrador) throw new ErrorHttp(403);
      return null;
    }
    if (!esIdPersistente(sucursalId)) throw new ErrorHttp(400);
    if (!administrador && sucursalId !== sesion.sucursalActiva.id) throw new ErrorHttp(403);
    return sucursalId;
  }

  if (alcance === 'global' || alcance === 'administrativo') {
    if (sucursalId !== undefined) throw new ErrorHttp(403);
    return null;
  }

  const destino = sucursalId ?? sesion.sucursalActiva.id;
  if (!esIdPersistente(destino)) throw new ErrorHttp(400);
  if (alcance === 'stock_externo' && !administrador
    && await obtenerEfecto(consultar, sesion, 'inventario.consultar') !== 'conceder') throw new ErrorHttp(403);

  if (destino !== sesion.sucursalActiva.id) {
    if (alcance !== 'stock_externo' || !await permitirStockExterno(consultar, sesion, destino)) throw new ErrorHttp(403);
  }
  return destino;
}
