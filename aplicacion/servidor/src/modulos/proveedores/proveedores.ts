import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { booleano, campos, filtrosListado, propagarDuplicado, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type CampoAuditable, type ContextoAuditoria } from '../../servicios/auditoria.js';

type Proveedor = {
  id: string;
  nombre: string;
  identificadorComercial: string | null;
  contacto: string | null;
  activo: number;
};

type Ingreso = {
  id: string;
  sucursalId: string;
  origen: 'compra' | 'carga_inicial';
  referencia: string | null;
  recibidaEn: string;
  registradaEn: string;
  usuarioId: string;
  usuarioNombre: string;
  cantidadLineas: bigint;
  importeTotal?: string;
};

const seleccion = `SELECT CAST(id AS CHAR) AS id, nombre, identificador_comercial AS identificadorComercial,
  contacto, activo FROM proveedores`;
const presentar = (proveedor: Proveedor) => ({ ...proveedor, activo: proveedor.activo === 1 });

function opcional(valor: unknown, maximo: number) {
  return valor === null ? null : texto(valor, maximo);
}

function positivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

const formatoFecha = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?Z)?$/;

function leerFecha(valor: unknown, finDelDia: boolean) {
  if (valor === undefined) return null;
  if (typeof valor !== 'string') throw new ErrorHttp(400);
  const coincidencia = formatoFecha.exec(valor);
  if (!coincidencia) throw new ErrorHttp(400);
  const [, anio, mes, dia, hora = '00', minuto = '00', segundo = '00', fraccion = ''] = coincidencia;
  const numeroAnio = Number(anio);
  const numeroMes = Number(mes);
  const numeroDia = Number(dia);
  const bisiesto = (numeroAnio % 4 === 0 && numeroAnio % 100 !== 0) || numeroAnio % 400 === 0;
  const diasDelMes = [31, bisiesto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (numeroAnio < 1000 || numeroMes < 1 || numeroMes > 12 || numeroDia < 1 || numeroDia > diasDelMes[numeroMes - 1]
    || Number(hora) > 23 || Number(minuto) > 59 || Number(segundo) > 59) throw new ErrorHttp(400);
  if (coincidencia[4] === undefined) {
    return `${anio}-${mes}-${dia} ${finDelDia ? '23:59:59.999999' : '00:00:00.000000'}`;
  }
  return `${anio}-${mes}-${dia} ${hora}:${minuto}:${segundo}.${(fraccion + '000000').slice(0, 6)}`;
}

function leerIngresos(consulta: unknown) {
  const parametros = campos(consulta, ['desde', 'hasta', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const desde = leerFecha(parametros.desde, false);
  const hasta = leerFecha(parametros.hasta, true);
  if (desde !== null && hasta !== null && desde > hasta) throw new ErrorHttp(400);
  return { pagina, limite, desde, hasta };
}

function presentarIngreso(ingreso: Ingreso, incluirCostos: boolean) {
  const { usuarioId, usuarioNombre, cantidadLineas, importeTotal, ...datos } = ingreso;
  return {
    ...datos,
    usuario: { id: usuarioId, nombre: usuarioNombre },
    cantidadLineas: Number(cantidadLineas),
    ...(incluirCostos ? { importeTotal } : {}),
  };
}

async function buscarProveedor(consultar: Consultar, id: string, bloquear = false) {
  const [proveedor] = await consultar<Proveedor[]>(
    `${seleccion} WHERE id = CAST(? AS UNSIGNED)${bloquear ? ' FOR UPDATE' : ''}`, [id]);
  if (!proveedor) throw new ErrorHttp(404);
  return proveedor;
}

export async function listarProveedores(consultar: Consultar, consulta: unknown) {
  const { pagina, limite, desde, busqueda, activo } = filtrosListado(consulta);
  const filtro = `WHERE (? IS NULL OR LOCATE(?, nombre) > 0
    OR LOCATE(LOWER(?), LOWER(identificador_comercial)) > 0
    OR LOCATE(LOWER(?), LOWER(contacto)) > 0) AND (? IS NULL OR activo = ?)`;
  const valores = [busqueda, busqueda, busqueda, busqueda, activo, activo];
  const filas = await consultar<Proveedor[]>(
    `${seleccion} ${filtro} ORDER BY nombre, id LIMIT ? OFFSET ?`, [...valores, limite, desde]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM proveedores ${filtro}`, valores);
  return { proveedores: filas.map(presentar), pagina, limite, total: Number(conteo.total) };
}

export async function consultarProveedor(consultar: Consultar, id: string) {
  return presentar(await buscarProveedor(consultar, id));
}

export async function crearProveedor(consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown) {
  const datos = campos(cuerpo, ['nombre', 'identificadorComercial', 'contacto']);
  const nombre = texto(datos.nombre, 160);
  const identificadorComercial = datos.identificadorComercial === undefined || datos.identificadorComercial === null
    ? null : opcional(datos.identificadorComercial, 64);
  const contacto = datos.contacto === undefined || datos.contacto === null ? null : opcional(datos.contacto, 190);
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO proveedores (nombre, identificador_comercial, contacto) VALUES (?, ?, ?)`,
  [nombre, identificadorComercial, contacto]).catch(propagarDuplicado);
  const id = String(insertId);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'proveedores.editar', entidad: 'proveedor', referencia: id, cambioDatos: { operacion: 'alta' },
  });
  return consultarProveedor(consultar, id);
}

export async function editarProveedor(
  consultar: Consultar, contexto: ContextoAuditoria, id: string, cuerpo: unknown,
) {
  const datos = campos(cuerpo, ['nombre', 'identificadorComercial', 'contacto', 'activo']);
  if (Object.keys(datos).length === 0) throw new ErrorHttp(400);
  const anterior = await buscarProveedor(consultar, id, true);
  const nombre = datos.nombre === undefined ? anterior.nombre : texto(datos.nombre, 160);
  const identificadorComercial = datos.identificadorComercial === undefined
    ? anterior.identificadorComercial : opcional(datos.identificadorComercial, 64);
  const contacto = datos.contacto === undefined ? anterior.contacto : opcional(datos.contacto, 190);
  const activo = datos.activo === undefined ? anterior.activo : Number(booleano(datos.activo));
  const cambios: CampoAuditable[] = [];
  if (nombre !== anterior.nombre) cambios.push('nombre');
  if (identificadorComercial !== anterior.identificadorComercial) cambios.push('identificadorComercial');
  if (contacto !== anterior.contacto) cambios.push('contacto');
  if (activo !== anterior.activo) cambios.push('activo');
  if (cambios.length === 0) return presentar(anterior);

  await consultar(`UPDATE proveedores SET nombre = ?, identificador_comercial = ?, contacto = ?, activo = ?
    WHERE id = CAST(? AS UNSIGNED)`, [nombre, identificadorComercial, contacto, activo, id]).catch(propagarDuplicado);
  const desactivado = anterior.activo === 1 && activo === 0;
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'proveedores.editar', entidad: 'proveedor', referencia: id,
    cambioDatos: { operacion: desactivado ? 'desactivacion' : 'edicion', campos: cambios },
  });
  return consultarProveedor(consultar, id);
}

export async function listarIngresosProveedor(
  consultar: Consultar, contexto: ContextoAuditoria, id: string, consulta: unknown, incluirCostos: boolean,
) {
  await buscarProveedor(consultar, id);
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const { pagina, limite, desde, hasta } = leerIngresos(consulta);
  const condiciones = ['c.proveedor_id = CAST(? AS UNSIGNED)', 'c.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [id, contexto.sucursalId];
  if (desde !== null) {
    condiciones.push('c.recibida_en >= CAST(? AS DATETIME(6))');
    valores.push(desde);
  }
  if (hasta !== null) {
    condiciones.push('c.recibida_en <= CAST(? AS DATETIME(6))');
    valores.push(hasta);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const columnasCostos = incluirCostos
    ? `, (SELECT CAST(COALESCE(SUM(d.importe), 0) AS CHAR) FROM detalle_compra AS d WHERE d.compra_id = c.id) AS importeTotal`
    : '';
  const filas = await consultar<Ingreso[]>(`
    SELECT CAST(c.id AS CHAR) AS id, CAST(c.sucursal_id AS CHAR) AS sucursalId, c.origen, c.referencia,
      DATE_FORMAT(c.recibida_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS recibidaEn,
      DATE_FORMAT(c.registrada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS registradaEn,
      CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre,
      (SELECT COUNT(*) FROM detalle_compra AS d WHERE d.compra_id = c.id) AS cantidadLineas${columnasCostos}
    FROM compras AS c JOIN usuarios AS u ON u.id = c.usuario_id
    ${filtro} ORDER BY c.recibida_en DESC, c.id DESC LIMIT ? OFFSET ?`, [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(
    `SELECT COUNT(*) AS total FROM compras AS c ${filtro}`, valores);
  return {
    sucursalId: contexto.sucursalId,
    ingresos: filas.map(fila => presentarIngreso(fila, incluirCostos)),
    pagina, limite, total: Number(conteo.total),
  };
}
