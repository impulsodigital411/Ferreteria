import { createHash, randomBytes } from 'node:crypto';
import type { ConfiguracionAcceso } from '../../configuracion/configuracion.js';
import type { ConexionBaseDatos, Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { consultarCapacidades } from '../permisos/capacidades.js';
import { verificarContrasena } from './contrasenas.js';

export type Credenciales = {
  nombreUsuario: string;
  contrasena: string;
  sucursalId?: string;
};

type UsuarioParaIngreso = { id: string; contrasena_hash: string; usuario_activo: number; perfil_activo: number };
type FilaSesion = {
  usuario_id: string;
  nombre_usuario: string;
  usuario_nombre: string;
  perfil_id: string;
  perfil_codigo: string;
  perfil_nombre: string;
  sucursal_id: string;
  sucursal_codigo: string;
  sucursal_nombre: string;
};

function huellaToken(token: string): Buffer {
  return createHash('sha256').update(token, 'ascii').digest();
}

function contextoPublico(fila: FilaSesion) {
  return {
    usuario: { id: fila.usuario_id, nombreUsuario: fila.nombre_usuario, nombre: fila.usuario_nombre },
    perfil: { id: fila.perfil_id, codigo: fila.perfil_codigo, nombre: fila.perfil_nombre },
    sucursalActiva: { id: fila.sucursal_id, codigo: fila.sucursal_codigo, nombre: fila.sucursal_nombre },
  };
}

export type ContextoSesion = ReturnType<typeof contextoPublico>;

async function leerSesionActiva(consultar: Consultar, huella: Buffer, duracionMaximaMinutos: number) {
  const [fila] = await consultar<FilaSesion[]>(`
    SELECT CAST(u.id AS CHAR) AS usuario_id, u.nombre_usuario, u.nombre AS usuario_nombre,
      CAST(p.id AS CHAR) AS perfil_id, p.codigo AS perfil_codigo, p.nombre AS perfil_nombre,
      CAST(b.id AS CHAR) AS sucursal_id, b.codigo AS sucursal_codigo, b.nombre AS sucursal_nombre
    FROM sesiones AS s
    INNER JOIN usuarios AS u ON u.id = s.usuario_id AND u.activo = 1
    INNER JOIN perfiles AS p ON p.id = u.perfil_id AND p.activo = 1
    INNER JOIN sucursales AS b ON b.id = s.sucursal_activa_id AND b.activa = 1
    INNER JOIN usuario_sucursales AS a ON a.usuario_id = s.usuario_id AND a.sucursal_id = s.sucursal_activa_id
    WHERE s.token_hash = ? AND s.revocada_en IS NULL AND s.expira_en > UTC_TIMESTAMP(6)
      AND TIMESTAMPADD(MINUTE, ?, s.creada_en) > UTC_TIMESTAMP(6)
      AND a.revocada_en IS NULL AND a.asignada_en <= COALESCE(s.sucursal_activa_desde, s.creada_en)
    FOR UPDATE`, [huella, duracionMaximaMinutos]);
  return fila;
}

function revocar(consultar: Consultar, token: string) {
  return consultar(`UPDATE sesiones SET revocada_en = GREATEST(creada_en, UTC_TIMESTAMP(6))
    WHERE token_hash = ? AND revocada_en IS NULL`, [huellaToken(token)]);
}

export function crearServicioSesiones(conexion: ConexionBaseDatos, configuracion: ConfiguracionAcceso) {
  const { duracionMaximaMinutos, inactividadMinutos } = configuracion;

  async function iniciar(credenciales: Credenciales, tokenAnterior?: string) {
    const [usuario] = await conexion.consultar<UsuarioParaIngreso[]>(`
      SELECT CAST(u.id AS CHAR) AS id, u.contrasena_hash, u.activo AS usuario_activo, p.activo AS perfil_activo
      FROM usuarios AS u INNER JOIN perfiles AS p ON p.id = u.perfil_id
      WHERE u.nombre_usuario = ?`, [credenciales.nombreUsuario]);

    const contrasenaValida = await verificarContrasena(credenciales.contrasena, usuario?.contrasena_hash);
    if (!contrasenaValida || usuario?.usuario_activo !== 1 || usuario.perfil_activo !== 1) throw new ErrorHttp(401);

    const sucursalId = credenciales.sucursalId ?? null;
    const sucursales = await conexion.consultar<{ id: string; codigo: string; nombre: string }[]>(`
      SELECT CAST(b.id AS CHAR) AS id, b.codigo, b.nombre
      FROM usuario_sucursales AS a INNER JOIN sucursales AS b ON b.id = a.sucursal_id AND b.activa = 1
      WHERE a.usuario_id = ? AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6)
        AND (? IS NULL OR a.sucursal_id = CAST(? AS UNSIGNED))
      ORDER BY b.nombre, b.id`, [usuario.id, sucursalId, sucursalId]);
    if (sucursales.length === 0) throw new ErrorHttp(403);
    if (sucursales.length > 1) return { requiereSucursal: true, sucursales } as const;

    const token = randomBytes(32).toString('base64url');
    const huella = huellaToken(token);
    const sesion = await conexion.enTransaccion(async (consultar) => {
      if (tokenAnterior) await revocar(consultar, tokenAnterior);

      const { affectedRows } = await consultar<{ affectedRows: number }>(`
        INSERT INTO sesiones (usuario_id, sucursal_activa_id, token_hash, creada_en, expira_en)
        SELECT u.id, b.id, ?, UTC_TIMESTAMP(6), TIMESTAMPADD(MINUTE, ?, UTC_TIMESTAMP(6))
        FROM usuarios AS u
        INNER JOIN perfiles AS p ON p.id = u.perfil_id AND p.activo = 1
        INNER JOIN usuario_sucursales AS a ON a.usuario_id = u.id
        INNER JOIN sucursales AS b ON b.id = a.sucursal_id AND b.activa = 1
        WHERE u.id = CAST(? AS UNSIGNED) AND u.activo = 1 AND u.contrasena_hash = ?
          AND b.id = CAST(? AS UNSIGNED) AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6)`,
      [huella, Math.min(duracionMaximaMinutos, inactividadMinutos), usuario.id, usuario.contrasena_hash, sucursales[0].id]);
      if (affectedRows !== 1) throw new ErrorHttp(403);

      const fila = await leerSesionActiva(consultar, huella, duracionMaximaMinutos);
      if (!fila) throw new ErrorHttp(403);
      return contextoPublico(fila);
    });

    return { requiereSucursal: false, token, sesion } as const;
  }

  async function obtenerEnTransaccion(consultar: Consultar, token: string) {
    const huella = huellaToken(token);
    const fila = await leerSesionActiva(consultar, huella, duracionMaximaMinutos);
    if (!fila) return null;

    const { affectedRows } = await consultar<{ affectedRows: number }>(`
      UPDATE sesiones
      SET expira_en = LEAST(TIMESTAMPADD(MINUTE, ?, creada_en), TIMESTAMPADD(MINUTE, ?, UTC_TIMESTAMP(6)))
      WHERE token_hash = ? AND expira_en > UTC_TIMESTAMP(6)
        AND TIMESTAMPADD(MINUTE, ?, creada_en) > UTC_TIMESTAMP(6)`,
    [duracionMaximaMinutos, inactividadMinutos, huella, duracionMaximaMinutos]);
    return affectedRows === 1 ? contextoPublico(fila) : null;
  }

  async function cambiarSucursal(consultar: Consultar, token: string, usuarioId: string, sucursalId: string) {
    const huella = huellaToken(token);
    const [asignacion] = await consultar<{ valida: number }[]>(`
      SELECT 1 AS valida FROM usuario_sucursales AS a
      JOIN sucursales AS s ON s.id = a.sucursal_id AND s.activa = 1
      WHERE a.usuario_id = CAST(? AS UNSIGNED) AND a.sucursal_id = CAST(? AS UNSIGNED)
        AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6)
      LOCK IN SHARE MODE`, [usuarioId, sucursalId]);
    if (!asignacion) throw new ErrorHttp(403);

    let affectedRows: number;
    try {
      ({ affectedRows } = await consultar<{ affectedRows: number }>(`
        UPDATE sesiones SET sucursal_activa_id = CAST(? AS UNSIGNED), sucursal_activa_desde = UTC_TIMESTAMP(6)
        WHERE token_hash = ? AND usuario_id = CAST(? AS UNSIGNED) AND revocada_en IS NULL
          AND expira_en > UTC_TIMESTAMP(6) AND TIMESTAMPADD(MINUTE, ?, creada_en) > UTC_TIMESTAMP(6)`,
      [sucursalId, huella, usuarioId, duracionMaximaMinutos]));
    } catch (error) {
      if (error && typeof error === 'object'
        && (('errno' in error && error.errno === 1048) || ('code' in error && error.code === 'ER_BAD_NULL_ERROR'))) {
        throw new ErrorHttp(409);
      }
      throw error;
    }
    if (affectedRows !== 1) throw new ErrorHttp(401);

    const fila = await leerSesionActiva(consultar, huella, duracionMaximaMinutos);
    if (!fila) throw new ErrorHttp(401);
    return contextoPublico(fila);
  }

  return {
    iniciar,
    obtener: (token: string) => conexion.enTransaccion((consultar) => obtenerEnTransaccion(consultar, token)),
    contextoAdministrativo: (token: string) => conexion.enTransaccion(async consultar => {
      const sesion = await obtenerEnTransaccion(consultar, token);
      return sesion ? { ...sesion, capacidades: await consultarCapacidades(consultar, sesion) } : null;
    }),
    obtenerEnTransaccion,
    cambiarSucursal,
    cerrar: (token: string) => revocar(conexion.consultar, token),
  };
}

export type ServicioSesiones = ReturnType<typeof crearServicioSesiones>;

export async function revocarSesionesAfectadas(
  consultar: Consultar, alcance: { usuarioId?: string; sucursalId?: string; perfilId?: string },
) {
  const { usuarioId, sucursalId, perfilId } = alcance;
  if (!usuarioId && !sucursalId && !perfilId) throw new Error('Alcance de revocación requerido');
  const filtros = ['revocada_en IS NULL'];
  const parametros: string[] = [];
  if (usuarioId) {
    filtros.push('usuario_id = CAST(? AS UNSIGNED)');
    parametros.push(usuarioId);
  }
  if (sucursalId) {
    filtros.push('sucursal_activa_id = CAST(? AS UNSIGNED)');
    parametros.push(sucursalId);
  }
  if (perfilId) {
    filtros.push('usuario_id IN (SELECT id FROM usuarios WHERE perfil_id = CAST(? AS UNSIGNED))');
    parametros.push(perfilId);
  }
  await consultar(`UPDATE sesiones SET revocada_en = GREATEST(creada_en, UTC_TIMESTAMP(6)) WHERE ${filtros.join(' AND ')}`, parametros);
}
