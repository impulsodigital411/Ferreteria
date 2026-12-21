import { createHash } from 'node:crypto';
import { consultarCompra, registrarIngreso } from '../compras/compras.js';
import type { Consultar } from '../../infraestructura/conexion.js';
import {
  convertirCantidadBase, formatearDecimal, leerDecimal,
} from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import {
  esDuplicado, leerClaveIdempotencia, leerResultadoId, positivo,
} from './comunes.js';

type FilaConteo = {
  id: string;
  sucursalId: string;
  varianteId: string;
  presentacionId: string;
  escala: number;
  factor: string;
  cantidadPresentacion: string;
  cantidadBase: string;
  proveedorId: string | null;
  proveedorNombre: string | null;
  importe: string | null;
  usuarioId: string;
  usuarioNombre: string;
  detalleCompraId: string | null;
  compraId: string | null;
  contadoEn: string;
  conciliadoEn: string | null;
};

type FilaVariante = { id: string; productoActivo: number; activa: number; escala: number; unidadId: string };
type FilaPresentacion = {
  id: string;
  varianteId: string;
  unidadId: string;
  escala: number;
  factor: string;
  activa: number;
};
type FilaConteoBloqueo = {
  id: string;
  sucursalId: string;
  varianteId: string;
  presentacionId: string;
  escala: number;
  cantidadPresentacion: string;
  cantidadBase: string;
  proveedorId: string | null;
  importe: string | null;
  detalleCompraId: string | null;
  contadoEnDb: string;
};
type FilaSolicitud = { id: string; huella: string; resultado: string | null };

const seleccionConteo = `
  SELECT CAST(c.id AS CHAR) AS id, CAST(c.sucursal_id AS CHAR) AS sucursalId,
    CAST(c.variante_id AS CHAR) AS varianteId, CAST(c.presentacion_id AS CHAR) AS presentacionId,
    c.escala, CAST(c.factor AS CHAR) AS factor, CAST(c.cantidad_presentacion AS CHAR) AS cantidadPresentacion,
    CAST(c.cantidad_base AS CHAR) AS cantidadBase, CAST(c.proveedor_id AS CHAR) AS proveedorId,
    p.nombre AS proveedorNombre, CAST(c.importe AS CHAR) AS importe,
    CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre,
    CAST(c.detalle_compra_id AS CHAR) AS detalleCompraId, CAST(d.compra_id AS CHAR) AS compraId,
    DATE_FORMAT(c.contado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS contadoEn,
    DATE_FORMAT(c.conciliado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS conciliadoEn
  FROM conteos_iniciales AS c
  JOIN usuarios AS u ON u.id = c.usuario_id
  LEFT JOIN proveedores AS p ON p.id = c.proveedor_id
  LEFT JOIN detalle_compra AS d ON d.id = c.detalle_compra_id AND d.sucursal_id = c.sucursal_id`;

function presentarConteo(fila: FilaConteo, incluirCostos: boolean) {
  return {
    id: fila.id,
    sucursalId: fila.sucursalId,
    estado: fila.conciliadoEn === null ? 'pendiente' : 'conciliado',
    varianteId: fila.varianteId,
    presentacionId: fila.presentacionId,
    escala: Number(fila.escala),
    factor: formatearDecimal(leerDecimal(fila.factor, 4, false), 4),
    cantidadPresentacion: formatearDecimal(leerDecimal(fila.cantidadPresentacion, 4, false), 4),
    cantidadBase: formatearDecimal(leerDecimal(fila.cantidadBase, 4, false), 4),
    proveedor: fila.proveedorId === null ? null : { id: fila.proveedorId, nombre: fila.proveedorNombre },
    ...(incluirCostos ? {
      importe: fila.importe === null ? null : formatearDecimal(leerDecimal(fila.importe, 2, true), 2),
    } : {}),
    usuario: { id: fila.usuarioId, nombre: fila.usuarioNombre },
    detalleCompraId: fila.detalleCompraId,
    compraId: fila.compraId,
    contadoEn: fila.contadoEn,
    conciliadoEn: fila.conciliadoEn,
  };
}

async function validarConteo(
  consultar: Consultar, varianteId: string, presentacionId: string, cantidad: bigint,
) {
  const [variante] = await consultar<FilaVariante[]>(`
    SELECT CAST(v.id AS CHAR) AS id, CAST(v.unidad_id AS CHAR) AS unidadId, v.escala, v.activa,
      p.activo AS productoActivo
    FROM variantes AS v JOIN productos AS p ON p.id = v.producto_id
    WHERE v.id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [varianteId]);
  if (!variante) throw new ErrorHttp(404);
  if (Number(variante.activa) !== 1 || Number(variante.productoActivo) !== 1) throw new ErrorHttp(409);

  const [presentacion] = await consultar<FilaPresentacion[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(variante_id AS CHAR) AS varianteId, CAST(unidad_id AS CHAR) AS unidadId,
      escala, CAST(factor AS CHAR) AS factor, activa
    FROM presentaciones WHERE id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [presentacionId]);
  if (!presentacion) throw new ErrorHttp(404);
  if (Number(presentacion.activa) !== 1) throw new ErrorHttp(409);
  if (presentacion.varianteId !== varianteId || presentacion.unidadId !== variante.unidadId
    || Number(presentacion.escala) !== Number(variante.escala)) throw new ErrorHttp(400);

  const factor = leerDecimal(presentacion.factor, 4, false);
  const escala = Number(variante.escala);
  return { escala, factor, cantidadBase: convertirCantidadBase(cantidad, factor, escala) };
}

async function validarProveedor(consultar: Consultar, proveedorId: string) {
  const [proveedor] = await consultar<{ id: string; activo: number }[]>(`
    SELECT CAST(id AS CHAR) AS id, activo FROM proveedores
    WHERE id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [proveedorId]);
  if (!proveedor) throw new ErrorHttp(404);
  if (Number(proveedor.activo) !== 1) throw new ErrorHttp(409);
  return proveedor;
}

export async function consultarConteoInicial(
  consultar: Consultar, contexto: ContextoAuditoria, id: string, incluirCostos: boolean,
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const [fila] = await consultar<FilaConteo[]>(`
    ${seleccionConteo}
    WHERE c.id = CAST(? AS UNSIGNED) AND c.sucursal_id = CAST(? AS UNSIGNED)`, [id, contexto.sucursalId]);
  if (!fila) throw new ErrorHttp(404);
  return presentarConteo(fila, incluirCostos);
}

export async function listarConteosIniciales(
  consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown, incluirCostos: boolean,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['varianteId', 'estado', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const varianteId = parametros.varianteId === undefined ? null : identificador(parametros.varianteId);
  if (parametros.estado !== undefined && parametros.estado !== 'pendiente' && parametros.estado !== 'conciliado') {
    throw new ErrorHttp(400);
  }
  const estado = parametros.estado === undefined ? null : parametros.estado;
  const condiciones = ['c.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [sucursalId];
  if (varianteId !== null) {
    condiciones.push('c.variante_id = CAST(? AS UNSIGNED)');
    valores.push(varianteId);
  }
  if (estado !== null) {
    condiciones.push(estado === 'conciliado' ? 'c.conciliado_en IS NOT NULL' : 'c.conciliado_en IS NULL');
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaConteo[]>(`
    ${seleccionConteo} ${filtro}
    ORDER BY c.contado_en DESC, c.id DESC LIMIT ? OFFSET ?`,
  [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`
    SELECT COUNT(*) AS total FROM conteos_iniciales AS c ${filtro}`, valores);
  return {
    sucursalId,
    conteos: filas.map(fila => presentarConteo(fila, incluirCostos)),
    pagina, limite, total: Number(conteo.total),
  };
}

export async function crearConteoInicial(
  consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown, cabeceraClave: unknown, incluirCostos: boolean,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const datos = campos(cuerpo, ['varianteId', 'presentacionId', 'cantidad', 'proveedorId', 'importe', 'claveIdempotencia']);
  const varianteId = identificador(datos.varianteId);
  const presentacionId = identificador(datos.presentacionId);
  const cantidad = leerDecimal(datos.cantidad, 4, false);
  const proveedorId = datos.proveedorId === undefined || datos.proveedorId === null
    ? null : identificador(datos.proveedorId);
  const importe = datos.importe === undefined || datos.importe === null ? null : leerDecimal(datos.importe, 2, true);
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = createHash('sha256').update(JSON.stringify({
    varianteId,
    presentacionId,
    cantidad: formatearDecimal(cantidad, 4),
    proveedorId,
    importe: importe === null ? null : formatearDecimal(importe, 2),
  })).digest('hex');

  let solicitudId: string;
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 'conteo_inicial', ?, UNHEX(?))`,
    [contexto.usuarioId, sucursalId, claveIdempotencia, huella]);
    solicitudId = String(insertId);
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<FilaSolicitud[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella, CAST(resultado AS CHAR) AS resultado
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
        AND operacion = 'conteo_inicial' AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, sucursalId, claveIdempotencia]);
    if (!existente || existente.huella.toLowerCase() !== huella) throw new ErrorHttp(409);
    const conteoId = leerResultadoId(existente.resultado, 'conteoId');
    if (!conteoId) throw new ErrorHttp(409);
    return consultarConteoInicial(consultar, contexto, conteoId, incluirCostos);
  }

  const preparado = await validarConteo(consultar, varianteId, presentacionId, cantidad);
  if (proveedorId !== null) await validarProveedor(consultar, proveedorId);
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO conteos_iniciales (sucursal_id, usuario_id, variante_id, presentacion_id, escala, factor,
      cantidad_presentacion, cantidad_base, proveedor_id, importe)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?, ?)`,
  [sucursalId, contexto.usuarioId, varianteId, presentacionId, preparado.escala,
    formatearDecimal(preparado.factor, 4), formatearDecimal(cantidad, 4),
    formatearDecimal(preparado.cantidadBase, 4), proveedorId, importe === null ? null : formatearDecimal(importe, 2)]);
  const conteoId = String(insertId);
  await consultar(`
    UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)`,
  [JSON.stringify({ conteoId }), solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'inventario.ajustar', entidad: 'conteo_inicial', referencia: conteoId,
    cambioDatos: { operacion: 'alta' },
  });
  return consultarConteoInicial(consultar, contexto, conteoId, incluirCostos);
}

async function respuestaConciliacion(
  consultar: Consultar, contexto: ContextoAuditoria, conteoId: string, compraId: string, incluirCostos: boolean,
) {
  return {
    conteo: await consultarConteoInicial(consultar, contexto, conteoId, incluirCostos),
    compra: await consultarCompra(consultar, contexto, compraId, incluirCostos),
  };
}

export async function conciliarConteoInicial(
  consultar: Consultar, contexto: ContextoAuditoria, conteoId: string, cuerpo: unknown, cabeceraClave: unknown,
  incluirCostos: boolean,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const datos = campos(cuerpo, ['proveedorId', 'importe', 'referencia', 'claveIdempotencia']);
  const proveedorId = identificador(datos.proveedorId);
  const importe = leerDecimal(datos.importe, 2, true);
  const referencia = datos.referencia === undefined || datos.referencia === null ? null : texto(datos.referencia, 160);
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const importeTexto = formatearDecimal(importe, 2);
  const huella = createHash('sha256').update(JSON.stringify({
    conteoId, proveedorId, importe: importeTexto, referencia,
  })).digest('hex');

  let solicitudId: string;
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 'conciliar_conteo_inicial', ?, UNHEX(?))`,
    [contexto.usuarioId, sucursalId, claveIdempotencia, huella]);
    solicitudId = String(insertId);
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<FilaSolicitud[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella, CAST(resultado AS CHAR) AS resultado
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
        AND operacion = 'conciliar_conteo_inicial' AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, sucursalId, claveIdempotencia]);
    if (!existente || existente.huella.toLowerCase() !== huella) throw new ErrorHttp(409);
    const conteoExistente = leerResultadoId(existente.resultado, 'conteoId');
    const compraId = leerResultadoId(existente.resultado, 'compraId');
    if (!conteoExistente || !compraId || conteoExistente !== conteoId) throw new ErrorHttp(409);
    return respuestaConciliacion(consultar, contexto, conteoId, compraId, incluirCostos);
  }

  const [fila] = await consultar<FilaConteoBloqueo[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(sucursal_id AS CHAR) AS sucursalId,
      CAST(variante_id AS CHAR) AS varianteId, CAST(presentacion_id AS CHAR) AS presentacionId,
      escala, CAST(cantidad_presentacion AS CHAR) AS cantidadPresentacion,
      CAST(cantidad_base AS CHAR) AS cantidadBase, CAST(proveedor_id AS CHAR) AS proveedorId,
      CAST(importe AS CHAR) AS importe, CAST(detalle_compra_id AS CHAR) AS detalleCompraId,
      DATE_FORMAT(contado_en, '%Y-%m-%d %H:%i:%s.%f') AS contadoEnDb
    FROM conteos_iniciales
    WHERE id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED) FOR UPDATE`,
  [conteoId, sucursalId]);
  if (!fila) throw new ErrorHttp(404);
  if (fila.detalleCompraId !== null) throw new ErrorHttp(409);
  if (fila.proveedorId !== null && fila.proveedorId !== proveedorId) throw new ErrorHttp(409);
  if (fila.importe !== null && formatearDecimal(leerDecimal(fila.importe, 2, true), 2) !== importeTexto) {
    throw new ErrorHttp(409);
  }

  const cantidad = leerDecimal(fila.cantidadPresentacion, 4, false);
  const compraId = await registrarIngreso(consultar, contexto, {
    proveedorId,
    referencia,
    recibidaEn: fila.contadoEnDb,
    detalles: [{
      varianteId: fila.varianteId,
      presentacionId: fila.presentacionId,
      cantidad,
      importe,
      referenciaProveedor: null,
      ubicacion: null,
    }],
  }, solicitudId, 'carga_inicial');
  const [detalle] = await consultar<{ id: string; cantidadBase: string }[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(cantidad_base AS CHAR) AS cantidadBase
    FROM detalle_compra
    WHERE compra_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
      AND variante_id = CAST(? AS UNSIGNED) AND escala = ?
    ORDER BY id LIMIT 1`, [compraId, sucursalId, fila.varianteId, fila.escala]);
  if (!detalle || leerDecimal(detalle.cantidadBase, 4, false) !== leerDecimal(fila.cantidadBase, 4, false)) {
    throw new Error('El detalle de carga inicial no concilia con el conteo');
  }
  const { affectedRows } = await consultar<{ affectedRows: number }>(`
    UPDATE conteos_iniciales
    SET proveedor_id = CAST(? AS UNSIGNED), importe = ?, detalle_compra_id = CAST(? AS UNSIGNED),
      conciliado_en = UTC_TIMESTAMP(6)
    WHERE id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED) AND detalle_compra_id IS NULL`,
  [proveedorId, importeTexto, detalle.id, conteoId, sucursalId]);
  if (affectedRows !== 1) throw new Error('No se pudo conciliar el conteo inicial');
  await consultar(`
    UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)`,
  [JSON.stringify({ conteoId, compraId }), solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'inventario.ajustar', entidad: 'conteo_inicial', referencia: conteoId,
    cambioDatos: { operacion: 'edicion' },
  });
  return respuestaConciliacion(consultar, contexto, conteoId, compraId, incluirCostos);
}
