import { createHash } from 'node:crypto';
import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { autorizarPermiso } from '../permisos/evaluador.js';
import {
  MAXIMO_VERSION,
  aplicarPorcentaje,
  detallePrecioAuditoria,
  esDuplicado,
  formatearPorcentaje,
  formatearPrecio,
  leerClaveIdempotencia,
  leerMargenGuardado,
  leerPorcentajeAjuste,
  leerPrecioGuardado,
  leerVersion,
  type AmbitoPrecio,
} from './comunes.js';
import { registrarHistorialPrecio } from './precios.js';

type FiltrosAjuste = {
  categoriaId: string | null;
  marcaId: string | null;
};

type SolicitudAjuste = {
  ambito: AmbitoPrecio;
  porcentaje: bigint;
  filtros: FiltrosAjuste;
  huellaVistaPrevia?: string;
  claveIdempotencia?: string;
};

type FilaAjuste = {
  varianteId: string;
  codigoInterno: string;
  nombre: string;
  productoId: string;
  productoNombre: string;
  precio: string;
  margenObjetivo: string | null;
  version: string;
};

type ItemAjuste = {
  varianteId: string;
  codigoInterno: string;
  nombre: string;
  productoId: string;
  productoNombre: string;
  precioAnterior: bigint;
  precioNuevo: bigint;
  margenObjetivo: bigint | null;
  version: string;
};

type FilaSolicitud = {
  id: string;
  huella: string;
};

type FilaResultado = {
  varianteId: string;
  codigoInterno: string;
  nombre: string;
  productoId: string;
  productoNombre: string;
  version: string;
  precioAnterior: string | null;
  precioNuevo: string | null;
};

const operacionIdempotencia = 'ajuste_masivo_precio';

function leerFiltro(valor: unknown) {
  return valor === undefined || valor === null ? null : identificador(valor);
}

function leerSolicitudAjuste(cuerpo: unknown, confirmacion: boolean, cabeceraClave: unknown): SolicitudAjuste {
  const permitidos = confirmacion
    ? ['ambito', 'porcentaje', 'categoriaId', 'marcaId', 'huellaVistaPrevia', 'claveIdempotencia']
    : ['ambito', 'porcentaje', 'categoriaId', 'marcaId'];
  const datos = campos(cuerpo, permitidos);
  if (datos.ambito !== 'general' && datos.ambito !== 'sucursal') throw new ErrorHttp(400);
  const ambito = datos.ambito;
  const porcentaje = leerPorcentajeAjuste(datos.porcentaje);
  const filtros = { categoriaId: leerFiltro(datos.categoriaId), marcaId: leerFiltro(datos.marcaId) };
  if (!confirmacion) return { ambito, porcentaje, filtros };
  if (typeof datos.huellaVistaPrevia !== 'string' || !/^[0-9a-f]{64}$/.test(datos.huellaVistaPrevia)) {
    throw new ErrorHttp(400);
  }
  return {
    ambito, porcentaje, filtros,
    huellaVistaPrevia: datos.huellaVistaPrevia,
    claveIdempotencia: leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave),
  };
}

async function autorizarAmbitoAjuste(consultar: Consultar, sesion: ContextoSesion, ambito: AmbitoPrecio) {
  if (ambito === 'general') {
    await autorizarPermiso(consultar, sesion, { permiso: 'precios.editar_general' });
    return null;
  }
  const sucursalId = await autorizarPermiso(consultar, sesion, { permiso: 'precios.editar_sucursal' });
  if (sucursalId === null) throw new ErrorHttp(403);
  return sucursalId;
}

async function seleccionarAjuste(
  consultar: Consultar, ambito: AmbitoPrecio, sucursalId: string | null, filtros: FiltrosAjuste, bloquear: boolean,
) {
  const condiciones: string[] = [];
  const valores: unknown[] = [];
  if (ambito === 'general') {
    condiciones.push('pr.precio IS NOT NULL');
  } else {
    condiciones.push('ps.sucursal_id = CAST(? AS UNSIGNED)', 'ps.precio IS NOT NULL');
    valores.push(sucursalId);
  }
  condiciones.push('v.activa = 1', 'p.activo = 1');
  if (filtros.categoriaId !== null) {
    condiciones.push('p.categoria_id = CAST(? AS UNSIGNED)');
    valores.push(filtros.categoriaId);
  }
  if (filtros.marcaId !== null) {
    condiciones.push('p.marca_id = CAST(? AS UNSIGNED)');
    valores.push(filtros.marcaId);
  }
  const tabla = ambito === 'general' ? 'precios AS pr' : 'precios_sucursal AS ps';
  const precio = ambito === 'general' ? 'pr.precio' : 'ps.precio';
  const margen = ambito === 'general' ? 'pr.margen_objetivo' : 'ps.margen_objetivo';
  const version = ambito === 'general' ? 'pr.version' : 'ps.version';
  return consultar<FilaAjuste[]>(`
    SELECT CAST(${ambito === 'general' ? 'pr.variante_id' : 'ps.variante_id'} AS CHAR) AS varianteId,
      v.codigo_interno AS codigoInterno, v.nombre, CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
      CAST(${precio} AS CHAR) AS precio, CAST(${margen} AS CHAR) AS margenObjetivo,
      CAST(${version} AS CHAR) AS version
    FROM ${tabla}
    JOIN variantes AS v ON v.id = ${ambito === 'general' ? 'pr.variante_id' : 'ps.variante_id'}
    JOIN productos AS p ON p.id = v.producto_id
    WHERE ${condiciones.join(' AND ')}
    ORDER BY ${ambito === 'general' ? 'pr.variante_id' : 'ps.variante_id'}
    ${bloquear ? 'FOR UPDATE' : ''}`, valores);
}

function calcularItems(filas: FilaAjuste[], porcentaje: bigint) {
  const items: ItemAjuste[] = [];
  for (const fila of filas) {
    const precioAnterior = leerPrecioGuardado(fila.precio);
    if (precioAnterior === null) throw new Error('El precio seleccionado no existe');
    const precioNuevo = aplicarPorcentaje(precioAnterior, porcentaje);
    if (precioNuevo === precioAnterior) continue;
    items.push({
      varianteId: fila.varianteId,
      codigoInterno: fila.codigoInterno,
      nombre: fila.nombre,
      productoId: fila.productoId,
      productoNombre: fila.productoNombre,
      precioAnterior,
      precioNuevo,
      margenObjetivo: leerMargenGuardado(fila.margenObjetivo),
      version: fila.version,
    });
  }
  return items;
}

function presentarItem(item: ItemAjuste) {
  return {
    varianteId: item.varianteId,
    codigoInterno: item.codigoInterno,
    nombre: item.nombre,
    producto: { id: item.productoId, nombre: item.productoNombre },
    precioAnterior: formatearPrecio(item.precioAnterior),
    precioNuevo: formatearPrecio(item.precioNuevo),
    version: item.version,
  };
}

function calcularHuellaVistaPrevia(
  ambito: AmbitoPrecio, sucursalId: string | null, porcentaje: bigint, filtros: FiltrosAjuste, items: ItemAjuste[],
) {
  return createHash('sha256').update(JSON.stringify({
    ambito,
    sucursalId,
    porcentaje: formatearPorcentaje(porcentaje),
    filtros,
    items: items.map(item => ({
      varianteId: item.varianteId,
      version: item.version,
      precioAnterior: formatearPrecio(item.precioAnterior),
      precioNuevo: formatearPrecio(item.precioNuevo),
    })),
  })).digest('hex');
}

function calcularHuellaSolicitud(solicitud: SolicitudAjuste, sucursalId: string | null) {
  return createHash('sha256').update(JSON.stringify({
    ambito: solicitud.ambito,
    sucursalId,
    porcentaje: formatearPorcentaje(solicitud.porcentaje),
    filtros: solicitud.filtros,
    huellaVistaPrevia: solicitud.huellaVistaPrevia,
  })).digest('hex');
}

function presentarVistaPrevia(
  ambito: AmbitoPrecio, sucursalId: string | null, porcentaje: bigint, filtros: FiltrosAjuste,
  items: ItemAjuste[], huellaVistaPrevia: string,
) {
  return {
    ambito,
    sucursalId,
    porcentaje: formatearPorcentaje(porcentaje),
    filtros,
    total: items.length,
    items: items.map(presentarItem),
    huellaVistaPrevia,
  };
}

export async function vistaPreviaAjustePrecios(
  consultar: Consultar, sesion: ContextoSesion, cuerpo: unknown,
) {
  const solicitud = leerSolicitudAjuste(cuerpo, false, undefined);
  const sucursalId = await autorizarAmbitoAjuste(consultar, sesion, solicitud.ambito);
  const filas = await seleccionarAjuste(consultar, solicitud.ambito, sucursalId, solicitud.filtros, false);
  const items = calcularItems(filas, solicitud.porcentaje);
  const huella = calcularHuellaVistaPrevia(solicitud.ambito, sucursalId, solicitud.porcentaje, solicitud.filtros, items);
  return presentarVistaPrevia(solicitud.ambito, sucursalId, solicitud.porcentaje, solicitud.filtros, items, huella);
}

async function consultarResultadoAjuste(
  consultar: Consultar, solicitudId: string, ambito: AmbitoPrecio, sucursalId: string | null,
  porcentaje: bigint, filtros: FiltrosAjuste, huellaVistaPrevia: string,
) {
  const filas = await consultar<FilaResultado[]>(`
    SELECT CAST(h.variante_id AS CHAR) AS varianteId, v.codigo_interno AS codigoInterno, v.nombre,
      CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre, CAST(h.version AS CHAR) AS version,
      CAST(h.precio_anterior AS CHAR) AS precioAnterior, CAST(h.precio_nuevo AS CHAR) AS precioNuevo
    FROM historial_precios AS h
    JOIN variantes AS v ON v.id = h.variante_id
    JOIN productos AS p ON p.id = v.producto_id
    WHERE h.solicitud_id = CAST(? AS UNSIGNED) AND h.sucursal_id <=> CAST(? AS UNSIGNED)
    ORDER BY h.variante_id`, [solicitudId, sucursalId]);
  if (filas.length === 0) return null;
  const items = filas.map(fila => ({
    varianteId: fila.varianteId,
    codigoInterno: fila.codigoInterno,
    nombre: fila.nombre,
    producto: { id: fila.productoId, nombre: fila.productoNombre },
    precioAnterior: formatearPrecio(leerPrecioGuardado(fila.precioAnterior)),
    precioNuevo: formatearPrecio(leerPrecioGuardado(fila.precioNuevo)),
    version: fila.version,
  }));
  return {
    ambito,
    sucursalId,
    porcentaje: formatearPorcentaje(porcentaje),
    filtros,
    total: items.length,
    items,
    huellaVistaPrevia,
  };
}

export async function confirmarAjustePrecios(
  consultar: Consultar, contexto: ContextoAuditoria, sesion: ContextoSesion, cuerpo: unknown, cabeceraClave: unknown,
) {
  const solicitud = leerSolicitudAjuste(cuerpo, true, cabeceraClave);
  const sucursalId = await autorizarAmbitoAjuste(consultar, sesion, solicitud.ambito);
  const huellaSolicitud = calcularHuellaSolicitud(solicitud, sucursalId);
  let solicitudId: string;
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, UNHEX(?))`,
    [contexto.usuarioId, sucursalId, operacionIdempotencia, solicitud.claveIdempotencia, huellaSolicitud]);
    solicitudId = String(insertId);
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<FilaSolicitud[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_ambito = CAST(? AS UNSIGNED)
        AND operacion = ? AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, sucursalId ?? '0', operacionIdempotencia, solicitud.claveIdempotencia]);
    if (!existente || existente.huella.toLowerCase() !== huellaSolicitud) throw new ErrorHttp(409);
    const resultado = await consultarResultadoAjuste(
      consultar, existente.id, solicitud.ambito, sucursalId, solicitud.porcentaje, solicitud.filtros,
      solicitud.huellaVistaPrevia!,
    );
    if (!resultado) throw new ErrorHttp(409);
    return resultado;
  }

  const filas = await seleccionarAjuste(consultar, solicitud.ambito, sucursalId, solicitud.filtros, true);
  const items = calcularItems(filas, solicitud.porcentaje);
  const huellaVistaPrevia = calcularHuellaVistaPrevia(
    solicitud.ambito, sucursalId, solicitud.porcentaje, solicitud.filtros, items,
  );
  if (huellaVistaPrevia !== solicitud.huellaVistaPrevia) throw new ErrorHttp(409);
  if (items.length === 0) throw new ErrorHttp(409);

  const contextoEvento = Object.freeze({ ...contexto, sucursalId });
  for (const item of items) {
    const versionActual = leerVersion(item.version, false);
    if (versionActual >= MAXIMO_VERSION) throw new ErrorHttp(409);
    const versionNueva = versionActual + 1n;
    const { affectedRows } = solicitud.ambito === 'general'
      ? await consultar<{ affectedRows: number }>(`
        UPDATE precios SET precio = ?, version = CAST(? AS UNSIGNED), actualizado_en = UTC_TIMESTAMP(6)
        WHERE variante_id = CAST(? AS UNSIGNED) AND version = CAST(? AS UNSIGNED)`,
      [formatearPrecio(item.precioNuevo), versionNueva.toString(), item.varianteId, item.version])
      : await consultar<{ affectedRows: number }>(`
        UPDATE precios_sucursal SET precio = ?, version = CAST(? AS UNSIGNED), actualizado_en = UTC_TIMESTAMP(6)
        WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) AND version = CAST(? AS UNSIGNED)`,
      [formatearPrecio(item.precioNuevo), versionNueva.toString(), sucursalId, item.varianteId, item.version]);
    if (Number(affectedRows) !== 1) throw new ErrorHttp(409);

    await registrarHistorialPrecio(consultar, {
      varianteId: item.varianteId,
      sucursalId,
      usuarioId: contexto.usuarioId,
      solicitudId,
      version: versionNueva,
      precioAnterior: item.precioAnterior,
      precioNuevo: item.precioNuevo,
      margenAnterior: item.margenObjetivo,
      margenNuevo: item.margenObjetivo,
    });
    await registrarEventoAuditoria(consultar, contextoEvento, {
      tipo: 'precios.ajustar_masivo', entidad: 'precio', referencia: item.varianteId,
      cambioDatos: {
        operacion: 'edicion',
        precio: detallePrecioAuditoria(item.varianteId, sucursalId, versionNueva, item.precioAnterior,
          item.precioNuevo, item.margenObjetivo, item.margenObjetivo),
        ajustePrecios: {
          porcentaje: formatearPorcentaje(solicitud.porcentaje),
          huellaVistaPrevia: huellaVistaPrevia,
          total: items.length,
        },
      },
    });
  }

  await consultar(`
    UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)`,
  [JSON.stringify({ huellaVistaPrevia }), solicitudId]);
  const resultado = await consultarResultadoAjuste(
    consultar, solicitudId, solicitud.ambito, sucursalId, solicitud.porcentaje, solicitud.filtros,
    huellaVistaPrevia,
  );
  if (!resultado) throw new Error('No se pudo consultar el ajuste masivo');
  return resultado;
}
