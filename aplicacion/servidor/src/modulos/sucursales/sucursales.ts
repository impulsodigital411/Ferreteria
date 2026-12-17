import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { booleano, campos, codigo, filtrosListado, propagarDuplicado, texto } from '../../infraestructura/validaciones.js';
import { exigirAdministradorOperativo } from '../../servicios/administrador-operativo.js';
import { registrarEventoAuditoria, type CampoAuditable, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { revocarSesionesAfectadas } from '../acceso/sesiones.js';

type Sucursal = { id: string; codigo: string; nombre: string; activa: number; creadaEn: string };
const seleccion = `SELECT CAST(s.id AS CHAR) AS id, s.codigo, s.nombre, s.activa,
  DATE_FORMAT(s.creada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS creadaEn FROM sucursales AS s`;
const presentar = (sucursal: Sucursal) => ({ ...sucursal, activa: sucursal.activa === 1 });

async function buscarSucursal(consultar: Consultar, id: string, bloquear = false) {
  const [sucursal] = await consultar<Sucursal[]>(`${seleccion} WHERE s.id = CAST(? AS UNSIGNED)${bloquear ? ' FOR UPDATE' : ''}`, [id]);
  if (!sucursal) throw new ErrorHttp(404);
  return sucursal;
}

export async function listarSucursales(consultar: Consultar, consulta: unknown) {
  const { pagina, limite, desde, busqueda, activo } = filtrosListado(consulta);
  const filtro = 'WHERE (? IS NULL OR LOCATE(?, s.codigo) > 0 OR LOCATE(?, s.nombre) > 0) AND (? IS NULL OR s.activa = ?)';
  const valores = [busqueda, busqueda, busqueda, activo, activo];
  const filas = await consultar<Sucursal[]>(`${seleccion} ${filtro} ORDER BY s.id LIMIT ? OFFSET ?`, [...valores, limite, desde]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM sucursales AS s ${filtro}`, valores);
  return { sucursales: filas.map(presentar), pagina, limite, total: Number(conteo.total) };
}

export async function consultarSucursal(consultar: Consultar, id: string) {
  return presentar(await buscarSucursal(consultar, id));
}

export async function listarSucursalesAutorizadas(consultar: Consultar, contexto: ContextoAuditoria) {
  const filas = await consultar<Sucursal[]>(`${seleccion}
    JOIN usuario_sucursales AS a ON a.sucursal_id = s.id
    WHERE a.usuario_id = CAST(? AS UNSIGNED) AND s.activa = 1
      AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6) ORDER BY s.id`, [contexto.usuarioId]);
  return { sucursalActivaId: contexto.sucursalId, sucursales: filas.map(presentar) };
}

export async function crearSucursal(consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown) {
  const datos = campos(cuerpo, ['codigo', 'nombre']);
  const clave = codigo(datos.codigo, 32).toUpperCase();
  const nombre = texto(datos.nombre, 120);
  const { insertId } = await consultar<{ insertId: bigint }>('INSERT INTO sucursales (codigo, nombre) VALUES (?, ?)',
    [clave, nombre]).catch(propagarDuplicado);
  const id = String(insertId);
  await registrarEventoAuditoria(consultar, { ...contexto, sucursalId: id }, {
    tipo: 'sucursales.administrar', entidad: 'sucursal', referencia: id, cambioDatos: { operacion: 'alta' },
  });
  return consultarSucursal(consultar, id);
}

export async function editarSucursal(consultar: Consultar, contexto: ContextoAuditoria, id: string, cuerpo: unknown) {
  const datos = campos(cuerpo, ['codigo', 'nombre', 'activa']);
  if (!Object.keys(datos).length) throw new ErrorHttp(400);
  const anterior = await buscarSucursal(consultar, id, true);
  const clave = datos.codigo === undefined ? anterior.codigo : codigo(datos.codigo, 32).toUpperCase();
  const nombre = datos.nombre === undefined ? anterior.nombre : texto(datos.nombre, 120);
  const activa = datos.activa === undefined ? anterior.activa : Number(booleano(datos.activa));
  const cambios: CampoAuditable[] = [];
  if (clave !== anterior.codigo) cambios.push('codigo');
  if (nombre !== anterior.nombre) cambios.push('nombre');
  if (activa !== anterior.activa) cambios.push('activa');
  if (!cambios.length) return presentar(anterior);

  await consultar('UPDATE sucursales SET codigo = ?, nombre = ?, activa = ? WHERE id = CAST(? AS UNSIGNED)',
    [clave, nombre, activa, id]).catch(propagarDuplicado);
  const desactivada = anterior.activa === 1 && activa === 0;
  if (desactivada) {
    await exigirAdministradorOperativo(consultar);
    await revocarSesionesAfectadas(consultar, { sucursalId: id });
  }
  await registrarEventoAuditoria(consultar, { ...contexto, sucursalId: id }, {
    tipo: 'sucursales.administrar', entidad: 'sucursal', referencia: id,
    cambioDatos: { operacion: desactivada ? 'desactivacion' : 'edicion', campos: cambios },
  });
  return consultarSucursal(consultar, id);
}

export async function cambiarAsignacionSucursal(
  consultar: Consultar, contexto: ContextoAuditoria, sucursalId: string, usuarioId: string, asignar: boolean,
) {
  const sucursal = await buscarSucursal(consultar, sucursalId, true);
  const [usuario] = await consultar<{ activo: number }[]>(
    'SELECT activo FROM usuarios WHERE id = CAST(? AS UNSIGNED) FOR UPDATE', [usuarioId]);
  if (!usuario) throw new ErrorHttp(404);
  if (asignar && (!sucursal.activa || !usuario.activo)) throw new ErrorHttp(409);
  const valores = [usuarioId, sucursalId];
  const [anterior] = await consultar<{ vigente: number; revocada: number }[]>(`
    SELECT revocada_en IS NULL AND asignada_en <= UTC_TIMESTAMP(6) AS vigente, revocada_en IS NOT NULL AS revocada
    FROM usuario_sucursales WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED) FOR UPDATE`, valores);
  if ((asignar && anterior?.vigente === 1) || (!asignar && (!anterior || anterior.revocada === 1))) return false;

  if (asignar) {
    if (anterior) await revocarSesionesAfectadas(consultar, { usuarioId, sucursalId });
    await consultar(`INSERT INTO usuario_sucursales (usuario_id, sucursal_id, asignada_en)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), UTC_TIMESTAMP(6))
      ON DUPLICATE KEY UPDATE asignada_en = VALUES(asignada_en), revocada_en = NULL`, valores);
  } else {
    await consultar(`UPDATE usuario_sucursales SET revocada_en = GREATEST(asignada_en, UTC_TIMESTAMP(6))
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)`, valores);
    await exigirAdministradorOperativo(consultar);
    await revocarSesionesAfectadas(consultar, { usuarioId, sucursalId });
  }
  await registrarEventoAuditoria(consultar, { ...contexto, sucursalId }, {
    tipo: 'sucursales.reasignar', entidad: 'usuario', referencia: usuarioId,
    cambioDatos: { operacion: asignar ? 'asignacion' : 'revocacion' },
  });
  return true;
}

export async function listarAsignacionesSucursal(consultar: Consultar, sucursalId: string) {
  await buscarSucursal(consultar, sucursalId);
  const filas = await consultar<{ usuarioId: string; nombreUsuario: string; vigente: number; asignadaEn: string; revocadaEn: string | null }[]>(`
    SELECT CAST(u.id AS CHAR) AS usuarioId, u.nombre_usuario AS nombreUsuario,
      a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6) AND s.activa = 1 AND u.activo = 1 AS vigente,
      DATE_FORMAT(a.asignada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS asignadaEn,
      DATE_FORMAT(a.revocada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS revocadaEn
    FROM usuario_sucursales AS a JOIN usuarios AS u ON u.id = a.usuario_id
    JOIN sucursales AS s ON s.id = a.sucursal_id WHERE a.sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY a.usuario_id`, [sucursalId]);
  return { asignaciones: filas.map(fila => ({ ...fila, vigente: fila.vigente === 1 })) };
}
