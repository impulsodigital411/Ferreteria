import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { booleano, campos, codigo, filtrosListado, propagarDuplicado, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type CampoAuditable, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { revocarSesionesAfectadas } from '../acceso/sesiones.js';
import { PERFIL_ADMINISTRADOR } from '../permisos/catalogo.js';

type Perfil = { id: string; codigo: string; nombre: string; descripcion: string | null; activo: number };
const seleccion = 'SELECT CAST(id AS CHAR) AS id, codigo, nombre, descripcion, activo FROM perfiles';
const presentar = (perfil: Perfil) => ({ ...perfil, activo: perfil.activo === 1 });

async function buscarPerfil(consultar: Consultar, id: string, bloquear = false) {
  const [perfil] = await consultar<Perfil[]>(`${seleccion} WHERE id = CAST(? AS UNSIGNED)${bloquear ? ' FOR UPDATE' : ''}`, [id]);
  if (!perfil) throw new ErrorHttp(404);
  return perfil;
}

export async function listarPerfiles(consultar: Consultar, consulta: unknown) {
  const { pagina, limite, desde, busqueda, activo } = filtrosListado(consulta);
  const filtro = 'WHERE (? IS NULL OR LOCATE(?, codigo) > 0 OR LOCATE(?, nombre) > 0) AND (? IS NULL OR activo = ?)';
  const valores = [busqueda, busqueda, busqueda, activo, activo];
  const filas = await consultar<Perfil[]>(`${seleccion} ${filtro} ORDER BY id LIMIT ? OFFSET ?`, [...valores, limite, desde]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM perfiles ${filtro}`, valores);
  return { perfiles: filas.map(presentar), pagina, limite, total: Number(conteo.total) };
}

export async function consultarPerfil(consultar: Consultar, id: string) {
  return presentar(await buscarPerfil(consultar, id));
}

export async function crearPerfil(consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown) {
  const datos = campos(cuerpo, ['codigo', 'nombre', 'descripcion']);
  const clave = codigo(datos.codigo, 48).toLowerCase();
  if (clave === PERFIL_ADMINISTRADOR) throw new ErrorHttp(403);
  const nombre = texto(datos.nombre, 120);
  const descripcion = datos.descripcion == null ? null : texto(datos.descripcion, 255);
  const { insertId } = await consultar<{ insertId: bigint }>(
    'INSERT INTO perfiles (codigo, nombre, descripcion) VALUES (?, ?, ?)',
    [clave, nombre, descripcion],
  ).catch(propagarDuplicado);
  const id = String(insertId);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'perfiles.administrar', entidad: 'perfil', referencia: id, cambioDatos: { operacion: 'alta' },
  });
  return consultarPerfil(consultar, id);
}

export async function editarPerfil(consultar: Consultar, contexto: ContextoAuditoria, id: string, cuerpo: unknown) {
  const datos = campos(cuerpo, ['nombre', 'descripcion', 'activo']);
  if (Object.keys(datos).length === 0) throw new ErrorHttp(400);
  const anterior = await buscarPerfil(consultar, id, true);
  if (anterior.codigo === PERFIL_ADMINISTRADOR) throw new ErrorHttp(403);

  const nombre = datos.nombre === undefined ? anterior.nombre : texto(datos.nombre, 120);
  const descripcion = datos.descripcion === undefined ? anterior.descripcion : datos.descripcion === null ? null : texto(datos.descripcion, 255);
  const activo = datos.activo === undefined ? anterior.activo : Number(booleano(datos.activo));
  const cambios: CampoAuditable[] = [];
  if (nombre !== anterior.nombre) cambios.push('nombre');
  if (descripcion !== anterior.descripcion) cambios.push('descripcion');
  if (activo !== anterior.activo) cambios.push('activo');
  if (cambios.length === 0) return presentar(anterior);

  await consultar('UPDATE perfiles SET nombre = ?, descripcion = ?, activo = ? WHERE id = CAST(? AS UNSIGNED)',
    [nombre, descripcion, activo, id]);
  if (anterior.activo && !activo) await revocarSesionesAfectadas(consultar, { perfilId: id });
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'perfiles.administrar', entidad: 'perfil', referencia: id,
    cambioDatos: { operacion: activo ? 'edicion' : 'desactivacion', campos: cambios },
  });
  return consultarPerfil(consultar, id);
}
