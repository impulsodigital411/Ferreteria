import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { booleano, campos, filtrosListado, identificador, propagarDuplicado, texto } from '../../infraestructura/validaciones.js';
import { exigirAdministradorOperativo } from '../../servicios/administrador-operativo.js';
import { registrarEventoAuditoria, type CampoAuditable, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { crearHashContrasena } from '../acceso/contrasenas.js';
import { revocarSesionesAfectadas } from '../acceso/sesiones.js';
import { PERFIL_ADMINISTRADOR } from '../permisos/catalogo.js';

type Usuario = {
  id: string; nombreUsuario: string; nombre: string; perfilId: string; perfilCodigo: string;
  perfilNombre: string; activo: number; creadoEn: string;
};

const seleccion = `SELECT CAST(u.id AS CHAR) AS id, u.nombre_usuario AS nombreUsuario, u.nombre,
  CAST(p.id AS CHAR) AS perfilId, p.codigo AS perfilCodigo, p.nombre AS perfilNombre, u.activo,
  DATE_FORMAT(u.creado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS creadoEn
  FROM usuarios AS u JOIN perfiles AS p ON p.id = u.perfil_id`;

function presentar({ perfilId, perfilCodigo, perfilNombre, activo, ...usuario }: Usuario) {
  return { ...usuario, activo: activo === 1, perfil: { id: perfilId, codigo: perfilCodigo, nombre: perfilNombre } };
}

async function buscarUsuario(consultar: Consultar, id: string, bloquear = false) {
  const [usuario] = await consultar<Usuario[]>(`${seleccion} WHERE u.id = CAST(? AS UNSIGNED)${bloquear ? ' FOR UPDATE' : ''}`, [id]);
  if (!usuario) throw new ErrorHttp(404);
  return usuario;
}

async function exigirPerfilActivo(consultar: Consultar, id: string) {
  const [perfil] = await consultar<{ activo: number }[]>('SELECT activo FROM perfiles WHERE id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE', [id]);
  if (!perfil) throw new ErrorHttp(404);
  if (!perfil.activo) throw new ErrorHttp(409);
}

function validarNombreUsuario(valor: unknown) {
  const nombre = texto(valor, 100);
  if (/[\u0000-\u001f\u007f]/.test(nombre)) throw new ErrorHttp(400);
  return nombre;
}

async function generarHuella(valor: unknown) {
  const contrasena = texto(valor, 1024, true);
  if (Buffer.byteLength(contrasena, 'utf8') > 1024) throw new ErrorHttp(400);
  return crearHashContrasena(contrasena);
}

export async function listarUsuarios(consultar: Consultar, consulta: unknown) {
  const { parametros, pagina, limite, desde, busqueda, activo } = filtrosListado(consulta, ['perfilId']);
  const perfilId = parametros.perfilId === undefined ? null : identificador(parametros.perfilId);
  const filtro = `WHERE (? IS NULL OR LOCATE(?, u.nombre_usuario) > 0 OR LOCATE(?, u.nombre) > 0)
    AND (? IS NULL OR u.activo = ?) AND (? IS NULL OR u.perfil_id = CAST(? AS UNSIGNED))`;
  const valores = [busqueda, busqueda, busqueda, activo, activo, perfilId, perfilId];
  const filas = await consultar<Usuario[]>(`${seleccion} ${filtro} ORDER BY u.id LIMIT ? OFFSET ?`, [...valores, limite, desde]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM usuarios AS u ${filtro}`, valores);
  return { usuarios: filas.map(presentar), pagina, limite, total: Number(conteo.total) };
}

export async function consultarUsuario(consultar: Consultar, id: string) {
  return presentar(await buscarUsuario(consultar, id));
}

export async function crearUsuario(consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown) {
  const datos = campos(cuerpo, ['nombreUsuario', 'nombre', 'perfilId', 'contrasena']);
  const nombreUsuario = validarNombreUsuario(datos.nombreUsuario);
  const nombre = texto(datos.nombre, 120);
  const perfilId = identificador(datos.perfilId);
  await exigirPerfilActivo(consultar, perfilId);
  const huella = await generarHuella(datos.contrasena);
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO usuarios (nombre_usuario, nombre, perfil_id, contrasena_hash)
    VALUES (?, ?, CAST(? AS UNSIGNED), ?)`, [nombreUsuario, nombre, perfilId, huella]).catch(propagarDuplicado);
  const id = String(insertId);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'usuarios.administrar', entidad: 'usuario', referencia: id, cambioDatos: { operacion: 'alta' },
  });
  return consultarUsuario(consultar, id);
}

export async function editarUsuario(consultar: Consultar, contexto: ContextoAuditoria, id: string, cuerpo: unknown) {
  const datos = campos(cuerpo, ['nombreUsuario', 'nombre', 'perfilId', 'contrasena', 'activo']);
  if (Object.keys(datos).length === 0) throw new ErrorHttp(400);
  const anterior = await buscarUsuario(consultar, id, true);
  const nombreUsuario = datos.nombreUsuario === undefined ? anterior.nombreUsuario : validarNombreUsuario(datos.nombreUsuario);
  const nombre = datos.nombre === undefined ? anterior.nombre : texto(datos.nombre, 120);
  const perfilId = datos.perfilId === undefined ? anterior.perfilId : identificador(datos.perfilId);
  const activo = datos.activo === undefined ? anterior.activo : Number(booleano(datos.activo));
  if (perfilId !== anterior.perfilId || (activo && !anterior.activo)) await exigirPerfilActivo(consultar, perfilId);

  const cambios: CampoAuditable[] = [];
  if (nombreUsuario !== anterior.nombreUsuario) cambios.push('nombreUsuario');
  if (nombre !== anterior.nombre) cambios.push('nombre');
  if (perfilId !== anterior.perfilId) cambios.push('perfilId');
  if (activo !== anterior.activo) cambios.push('activo');
  if (datos.contrasena !== undefined) cambios.push('credencial');
  if (cambios.length === 0) return presentar(anterior);

  const huella = datos.contrasena === undefined ? null : await generarHuella(datos.contrasena);
  await consultar(`UPDATE usuarios SET nombre_usuario = ?, nombre = ?, perfil_id = CAST(? AS UNSIGNED),
    activo = ?, contrasena_hash = COALESCE(?, contrasena_hash) WHERE id = CAST(? AS UNSIGNED)`,
  [nombreUsuario, nombre, perfilId, activo, huella, id]).catch(propagarDuplicado);
  if (anterior.perfilCodigo === PERFIL_ADMINISTRADOR && (perfilId !== anterior.perfilId || !activo)) {
    await exigirAdministradorOperativo(consultar);
  }
  if (!activo || perfilId !== anterior.perfilId || nombreUsuario !== anterior.nombreUsuario || huella !== null) {
    await revocarSesionesAfectadas(consultar, { usuarioId: id });
  }
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'usuarios.administrar', entidad: 'usuario', referencia: id,
    cambioDatos: { operacion: activo ? 'edicion' : 'desactivacion', campos: cambios },
  });
  return consultarUsuario(consultar, id);
}
