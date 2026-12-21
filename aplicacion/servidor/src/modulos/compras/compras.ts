import { createHash, randomUUID } from 'node:crypto';
import { MAXIMO_DECIMAL, calcularCostoUnitario, convertirCantidadBase, formatearDecimal, leerDecimal } from '../../infraestructura/decimales.js';
import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';
import { campos, identificador, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';

type FilaProveedor = { id: string; nombre: string; activo: number };
type FilaProducto = { id: string; activo: number };
type FilaVariante = { id: string; productoId: string; unidadId: string; escala: number; activa: number };
type FilaPresentacion = { id: string; varianteId: string; unidadId: string; escala: number; factor: string; activa: number };
type FilaCompra = {
  id: string;
  sucursalId: string;
  origen: 'compra' | 'carga_inicial';
  referencia: string | null;
  recibidaEn: string;
  registradaEn: string;
  proveedorId: string;
  proveedorNombre: string;
  usuarioId: string;
  usuarioNombre: string;
};
type FilaDetalle = {
  id: string;
  varianteId: string;
  presentacionId: string;
  escala: number;
  factor: string;
  cantidadPresentacion: string;
  cantidadBase: string;
  importe: string;
  costoUnitarioBase: string;
};
type FilaLote = {
  id: string;
  detalleCompraId: string;
  codigo: string;
  referenciaProveedor: string | null;
  ubicacion: string | null;
  cantidadInicial: string;
  saldo: string;
};
type FilaResumenCompra = {
  id: string;
  sucursalId: string;
  origen: 'compra' | 'carga_inicial';
  referencia: string | null;
  recibidaEn: string;
  registradaEn: string;
  proveedorId: string;
  proveedorNombre: string;
  usuarioId: string;
  usuarioNombre: string;
  cantidadLineas: bigint;
  importeTotal?: string;
};
export type LineaSolicitud = {
  varianteId: string;
  presentacionId: string;
  cantidad: bigint;
  importe: bigint;
  referenciaProveedor: string | null;
  ubicacion: string | null;
};
export type DatosIngreso = {
  proveedorId: string;
  referencia: string | null;
  recibidaEn: string;
  detalles: LineaSolicitud[];
};
type SolicitudCompra = DatosIngreso & {
  claveIdempotencia: string;
  huella: string;
};
type DetalleCalculado = LineaSolicitud & {
  escala: number;
  unidadId: string;
  factor: string;
  cantidadBase: bigint;
  costoUnitarioBase: bigint;
};

const formatoFecha = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?Z)?$/;

function convertirFecha(valor: string, finDelDia: boolean) {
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

function leerFechaOpcional(valor: unknown, finDelDia: boolean) {
  if (valor === undefined) return null;
  if (typeof valor !== 'string') throw new ErrorHttp(400);
  return convertirFecha(valor, finDelDia);
}

function leerFechaRequerida(valor: unknown) {
  if (typeof valor !== 'string') throw new ErrorHttp(400);
  return convertirFecha(valor, false);
}

function positivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

function textoOpcional(valor: unknown, maximo: number) {
  return valor === undefined || valor === null ? null : texto(valor, maximo);
}

function leerClave(valor: unknown) {
  if (typeof valor !== 'string' || !/^[\x20-\x7e]+$/.test(valor)) throw new ErrorHttp(400);
  const clave = valor.trim();
  if (!clave || clave.length > 96) throw new ErrorHttp(400);
  return clave;
}

function compararIdentificadores(a: string, b: string) {
  const primero = BigInt(a);
  const segundo = BigInt(b);
  return primero < segundo ? -1 : primero > segundo ? 1 : 0;
}

function marcas(cantidad: number) {
  return Array.from({ length: cantidad }, () => 'CAST(? AS UNSIGNED)').join(', ');
}

function esDuplicado(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY');
}

function esFueraDeRango(error: unknown) {
  return Boolean(error && typeof error === 'object'
    && (('code' in error && error.code === 'ER_WARN_DATA_OUT_OF_RANGE')
      || ('errno' in error && error.errno === 1264)));
}

function leerSolicitud(cuerpo: unknown, cabeceraClave: unknown): SolicitudCompra {
  const datos = campos(cuerpo, ['proveedorId', 'referencia', 'recibidaEn', 'detalles', 'claveIdempotencia']);
  const proveedorId = identificador(datos.proveedorId);
  const referencia = textoOpcional(datos.referencia, 160);
  const recibidaEn = leerFechaRequerida(datos.recibidaEn);
  if (!Array.isArray(datos.detalles) || datos.detalles.length === 0 || datos.detalles.length > 500) throw new ErrorHttp(400);
  const detalles = datos.detalles.map(detalle => {
    const linea = campos(detalle, ['varianteId', 'presentacionId', 'cantidad', 'importe', 'referenciaProveedor', 'ubicacion']);
    return {
      varianteId: identificador(linea.varianteId),
      presentacionId: identificador(linea.presentacionId),
      cantidad: leerDecimal(linea.cantidad, 4, false),
      importe: leerDecimal(linea.importe, 2, true),
      referenciaProveedor: textoOpcional(linea.referenciaProveedor, 120),
      ubicacion: textoOpcional(linea.ubicacion, 120),
    };
  });
  const claveCuerpo = datos.claveIdempotencia === undefined ? null : leerClave(datos.claveIdempotencia);
  const claveCabecera = cabeceraClave === undefined ? null : leerClave(cabeceraClave);
  if (claveCuerpo === null && claveCabecera === null) throw new ErrorHttp(400);
  if (claveCuerpo !== null && claveCabecera !== null && claveCuerpo !== claveCabecera) throw new ErrorHttp(400);
  const claveIdempotencia = claveCuerpo ?? claveCabecera!;
  const huella = createHash('sha256').update(JSON.stringify({
    proveedorId,
    referencia,
    recibidaEn,
    detalles: detalles.map(detalle => ({
      varianteId: detalle.varianteId,
      presentacionId: detalle.presentacionId,
      cantidad: formatearDecimal(detalle.cantidad, 4),
      importe: formatearDecimal(detalle.importe, 2),
      referenciaProveedor: detalle.referenciaProveedor,
      ubicacion: detalle.ubicacion,
    })),
  })).digest('hex');
  return { proveedorId, referencia, recibidaEn, detalles, claveIdempotencia, huella };
}

async function buscarProveedor(consultar: Consultar, id: string, bloquear = false) {
  const [proveedor] = await consultar<FilaProveedor[]>(`
    SELECT CAST(id AS CHAR) AS id, nombre, activo FROM proveedores
    WHERE id = CAST(? AS UNSIGNED)${bloquear ? ' LOCK IN SHARE MODE' : ''}`, [id]);
  if (!proveedor) throw new ErrorHttp(404);
  return proveedor;
}

async function consultarCompraIdPorSolicitud(consultar: Consultar, solicitudId: string, sucursalId: string) {
  const [fila] = await consultar<{ id: string }[]>(`
    SELECT CAST(id AS CHAR) AS id FROM compras
    WHERE solicitud_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
    LOCK IN SHARE MODE`, [solicitudId, sucursalId]);
  return fila?.id ?? null;
}

function leerCompraId(resultado: string | null) {
  if (!resultado) return null;
  try {
    const datos = JSON.parse(resultado);
    return esIdPersistente(datos?.compraId) ? datos.compraId : null;
  } catch {
    return null;
  }
}

async function prepararDetalles(consultar: Consultar, lineas: LineaSolicitud[]) {
  const varianteIds = [...new Set(lineas.map(detalle => detalle.varianteId))].sort(compararIdentificadores);
  const presentacionIds = [...new Set(lineas.map(detalle => detalle.presentacionId))].sort(compararIdentificadores);

  const variantes = await consultar<FilaVariante[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(producto_id AS CHAR) AS productoId, CAST(unidad_id AS CHAR) AS unidadId,
      escala, activa FROM variantes WHERE id IN (${marcas(varianteIds.length)})
    ORDER BY id LOCK IN SHARE MODE`, varianteIds);
  const mapaVariantes = new Map(variantes.map(variante => [variante.id, variante]));
  for (const id of varianteIds) {
    const variante = mapaVariantes.get(id);
    if (!variante) throw new ErrorHttp(404);
    if (Number(variante.activa) !== 1) throw new ErrorHttp(409);
  }

  const productoIds = [...new Set(variantes.map(variante => variante.productoId))].sort(compararIdentificadores);
  const productos = await consultar<FilaProducto[]>(`
    SELECT CAST(id AS CHAR) AS id, activo FROM productos WHERE id IN (${marcas(productoIds.length)})
    ORDER BY id LOCK IN SHARE MODE`, productoIds);
  const mapaProductos = new Map(productos.map(producto => [producto.id, producto]));
  for (const id of productoIds) {
    const producto = mapaProductos.get(id);
    if (!producto) throw new ErrorHttp(404);
    if (Number(producto.activo) !== 1) throw new ErrorHttp(409);
  }

  const presentaciones = await consultar<FilaPresentacion[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(variante_id AS CHAR) AS varianteId, CAST(unidad_id AS CHAR) AS unidadId,
      escala, CAST(factor AS CHAR) AS factor, activa FROM presentaciones
    WHERE id IN (${marcas(presentacionIds.length)}) ORDER BY id LOCK IN SHARE MODE`, presentacionIds);
  const mapaPresentaciones = new Map(presentaciones.map(presentacion => [presentacion.id, presentacion]));
  for (const id of presentacionIds) {
    const presentacion = mapaPresentaciones.get(id);
    if (!presentacion) throw new ErrorHttp(404);
    if (Number(presentacion.activa) !== 1) throw new ErrorHttp(409);
  }

  return lineas.map((detalle): DetalleCalculado => {
    const variante = mapaVariantes.get(detalle.varianteId)!;
    const presentacion = mapaPresentaciones.get(detalle.presentacionId)!;
    if (presentacion.varianteId !== detalle.varianteId
      || presentacion.unidadId !== variante.unidadId
      || Number(presentacion.escala) !== Number(variante.escala)) throw new ErrorHttp(400);
    const factor = leerDecimal(presentacion.factor, 4, false);
    const escala = Number(variante.escala);
    const cantidadBase = convertirCantidadBase(detalle.cantidad, factor, escala);
    const costoUnitarioBase = calcularCostoUnitario(detalle.importe, cantidadBase);
    return {
      ...detalle,
      escala,
      unidadId: variante.unidadId,
      factor: formatearDecimal(factor, 4),
      cantidadBase,
      costoUnitarioBase,
    };
  });
}

async function actualizarExistencias(consultar: Consultar, sucursalId: string, detalles: DetalleCalculado[]) {
  const totales = new Map<string, { cantidad: bigint; unidadId: string; escala: number }>();
  for (const detalle of detalles) {
    const total = totales.get(detalle.varianteId);
    if (total) total.cantidad += detalle.cantidadBase;
    else totales.set(detalle.varianteId, { cantidad: detalle.cantidadBase, unidadId: detalle.unidadId, escala: detalle.escala });
  }
  const variantes = [...totales.keys()].sort(compararIdentificadores);
  for (const varianteId of variantes) {
    const total = totales.get(varianteId)!;
    if (total.cantidad > MAXIMO_DECIMAL) throw new ErrorHttp(400);
    await consultar(`
      INSERT INTO existencias (sucursal_id, variante_id, unidad_id, escala, saldo)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?)
      ON DUPLICATE KEY UPDATE saldo = saldo + VALUES(saldo)
    `, [sucursalId, varianteId, total.unidadId, total.escala, formatearDecimal(total.cantidad, 4)]).catch((error: unknown) => {
      if (esFueraDeRango(error)) throw new ErrorHttp(400);
      throw error;
    });
  }
}

async function registrarCompra(
  consultar: Consultar, contexto: ContextoAuditoria, datos: DatosIngreso, solicitudId: string,
  detalles: DetalleCalculado[], origen: 'compra' | 'carga_inicial',
) {
  const sucursalId = contexto.sucursalId!;
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO compras (sucursal_id, proveedor_id, usuario_id, solicitud_id, origen, referencia, recibida_en)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, CAST(? AS DATETIME(6)))`,
  [sucursalId, datos.proveedorId, contexto.usuarioId, solicitudId, origen, datos.referencia, datos.recibidaEn]);
  const compraId = String(insertId);
  const detallesInsertados: (DetalleCalculado & { id: string })[] = [];
  for (const detalle of detalles) {
    const resultado = await consultar<{ insertId: bigint }>(`
      INSERT INTO detalle_compra (compra_id, sucursal_id, variante_id, presentacion_id, escala, factor,
        cantidad_presentacion, cantidad_base, importe, costo_unitario_base)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?, ?)`,
    [compraId, sucursalId, detalle.varianteId, detalle.presentacionId, detalle.escala, detalle.factor,
      formatearDecimal(detalle.cantidad, 4), formatearDecimal(detalle.cantidadBase, 4),
      formatearDecimal(detalle.importe, 2), formatearDecimal(detalle.costoUnitarioBase, 4)]);
    detallesInsertados.push({ ...detalle, id: String(resultado.insertId) });
  }

  for (const detalle of detallesInsertados) {
    const codigo = `LOTE-${randomUUID().replaceAll('-', '').toUpperCase()}`;
    const lote = await consultar<{ insertId: bigint }>(`
      INSERT INTO lotes (detalle_compra_id, sucursal_id, variante_id, escala, codigo, referencia_proveedor, ubicacion,
        cantidad_inicial, saldo)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?, ?)`,
    [detalle.id, sucursalId, detalle.varianteId, detalle.escala, codigo, detalle.referenciaProveedor, detalle.ubicacion,
      formatearDecimal(detalle.cantidadBase, 4), formatearDecimal(detalle.cantidadBase, 4)]);
    await consultar(`
      INSERT INTO movimientos_stock (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo,
        cantidad, saldo_anterior, saldo_posterior)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, CAST(? AS UNSIGNED),
        CAST(? AS UNSIGNED), 'entrada', ?, ?, ?)`,
    [String(lote.insertId), sucursalId, detalle.varianteId, detalle.escala, contexto.usuarioId, solicitudId,
      formatearDecimal(detalle.cantidadBase, 4), '0.0000', formatearDecimal(detalle.cantidadBase, 4)]);
  }

  for (const detalle of detallesInsertados) {
    const [suma] = await consultar<{ total: string }[]>(`
      SELECT CAST(COALESCE(SUM(saldo), 0) AS CHAR) AS total FROM lotes
      WHERE detalle_compra_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)`,
    [detalle.id, sucursalId]);
    if (leerDecimal(suma.total, 4, true) !== detalle.cantidadBase) throw new Error('Los lotes no concilian con el detalle');
  }

  const variantes = [...new Set(detallesInsertados.map(detalle => detalle.varianteId))].sort(compararIdentificadores);
  for (const varianteId of variantes) {
    const [existencia] = await consultar<{ saldo: string }[]>(`
      SELECT CAST(saldo AS CHAR) AS saldo FROM existencias
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)
      LOCK IN SHARE MODE`, [sucursalId, varianteId]);
    const [lotes] = await consultar<{ total: string }[]>(`
      SELECT CAST(COALESCE(SUM(saldo), 0) AS CHAR) AS total FROM lotes
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)
      LOCK IN SHARE MODE`, [sucursalId, varianteId]);
    if (!existencia || leerDecimal(existencia.saldo, 4, true) !== leerDecimal(lotes.total, 4, true)) {
      throw new Error('La existencia no concilia con los lotes');
    }
  }

  await consultar(`UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)`,
    [JSON.stringify({ compraId }), solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'compras.registrar', entidad: 'compra', referencia: compraId, cambioDatos: { operacion: 'alta' },
  });
  return compraId;
}

export async function registrarIngreso(
  consultar: Consultar, contexto: ContextoAuditoria, datos: DatosIngreso, solicitudId: string,
  origen: 'compra' | 'carga_inicial' = 'compra',
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const proveedor = await buscarProveedor(consultar, datos.proveedorId, true);
  if (Number(proveedor.activo) !== 1) throw new ErrorHttp(409);
  const detalles = await prepararDetalles(consultar, datos.detalles);
  await actualizarExistencias(consultar, contexto.sucursalId, detalles);
  return registrarCompra(consultar, contexto, datos, solicitudId, detalles, origen);
}

export async function crearCompra(
  consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown, cabeceraClave: unknown, incluirCostos: boolean,
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const solicitud = leerSolicitud(cuerpo, cabeceraClave);
  let solicitudId: string;
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 'compra', ?, UNHEX(?))`,
    [contexto.usuarioId, contexto.sucursalId, solicitud.claveIdempotencia, solicitud.huella]);
    solicitudId = String(insertId);
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<{ id: string; huella: string; resultado: string | null }[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella, CAST(resultado AS CHAR) AS resultado
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
        AND operacion = 'compra' AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, contexto.sucursalId, solicitud.claveIdempotencia]);
    if (!existente || existente.huella.toLowerCase() !== solicitud.huella) throw new ErrorHttp(409);
    const compraId = leerCompraId(existente.resultado)
      ?? await consultarCompraIdPorSolicitud(consultar, existente.id, contexto.sucursalId);
    if (!compraId) throw new ErrorHttp(409);
    return consultarCompra(consultar, contexto, compraId, incluirCostos);
  }

  const compraId = await registrarIngreso(consultar, contexto, solicitud, solicitudId, 'compra');
  return consultarCompra(consultar, contexto, compraId, incluirCostos);
}

export async function consultarCompra(
  consultar: Consultar, contexto: ContextoAuditoria, id: string, incluirCostos: boolean,
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const [compra] = await consultar<FilaCompra[]>(`
    SELECT CAST(c.id AS CHAR) AS id, CAST(c.sucursal_id AS CHAR) AS sucursalId, c.origen, c.referencia,
      DATE_FORMAT(c.recibida_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS recibidaEn,
      DATE_FORMAT(c.registrada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS registradaEn,
      CAST(p.id AS CHAR) AS proveedorId, p.nombre AS proveedorNombre,
      CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre
    FROM compras AS c
    JOIN proveedores AS p ON p.id = c.proveedor_id
    JOIN usuarios AS u ON u.id = c.usuario_id
    WHERE c.id = CAST(? AS UNSIGNED) AND c.sucursal_id = CAST(? AS UNSIGNED)`,
  [id, contexto.sucursalId]);
  if (!compra) throw new ErrorHttp(404);

  const detalles = await consultar<FilaDetalle[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(variante_id AS CHAR) AS varianteId,
      CAST(presentacion_id AS CHAR) AS presentacionId, escala, CAST(factor AS CHAR) AS factor,
      CAST(cantidad_presentacion AS CHAR) AS cantidadPresentacion, CAST(cantidad_base AS CHAR) AS cantidadBase,
      CAST(importe AS CHAR) AS importe, CAST(costo_unitario_base AS CHAR) AS costoUnitarioBase
    FROM detalle_compra WHERE compra_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY id`, [id, contexto.sucursalId]);
  const lotes = await consultar<FilaLote[]>(`
    SELECT CAST(l.id AS CHAR) AS id, CAST(l.detalle_compra_id AS CHAR) AS detalleCompraId, l.codigo,
      l.referencia_proveedor AS referenciaProveedor, l.ubicacion,
      CAST(l.cantidad_inicial AS CHAR) AS cantidadInicial, CAST(l.saldo AS CHAR) AS saldo
    FROM lotes AS l JOIN detalle_compra AS d ON d.id = l.detalle_compra_id AND d.sucursal_id = l.sucursal_id
    WHERE d.compra_id = CAST(? AS UNSIGNED) AND l.sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY l.id`, [id, contexto.sucursalId]);
  const lotesPorDetalle = new Map<string, FilaLote[]>();
  for (const lote of lotes) {
    const lista = lotesPorDetalle.get(lote.detalleCompraId) ?? [];
    lista.push(lote);
    lotesPorDetalle.set(lote.detalleCompraId, lista);
  }

  const importeTotal = detalles.reduce((total, detalle) => total + leerDecimal(detalle.importe, 2, true), 0n);
  return {
    id: compra.id,
    sucursalId: compra.sucursalId,
    origen: compra.origen,
    referencia: compra.referencia,
    recibidaEn: compra.recibidaEn,
    registradaEn: compra.registradaEn,
    proveedor: { id: compra.proveedorId, nombre: compra.proveedorNombre },
    usuario: { id: compra.usuarioId, nombre: compra.usuarioNombre },
    cantidadLineas: detalles.length,
    ...(incluirCostos ? { importeTotal: formatearDecimal(importeTotal, 2) } : {}),
    detalles: detalles.map(detalle => ({
      id: detalle.id,
      varianteId: detalle.varianteId,
      presentacionId: detalle.presentacionId,
      escala: Number(detalle.escala),
      factor: detalle.factor,
      cantidadPresentacion: detalle.cantidadPresentacion,
      cantidadBase: detalle.cantidadBase,
      ...(incluirCostos ? { importe: detalle.importe, costoUnitarioBase: detalle.costoUnitarioBase } : {}),
      lotes: (lotesPorDetalle.get(detalle.id) ?? []).map(lote => ({
        id: lote.id,
        codigo: lote.codigo,
        referenciaProveedor: lote.referenciaProveedor,
        ubicacion: lote.ubicacion,
        cantidadInicial: lote.cantidadInicial,
        saldo: lote.saldo,
      })),
    })),
  };
}

function leerListado(consulta: unknown) {
  const parametros = campos(consulta, ['proveedorId', 'desde', 'hasta', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const proveedorId = parametros.proveedorId === undefined ? null : identificador(parametros.proveedorId);
  const desde = leerFechaOpcional(parametros.desde, false);
  const hasta = leerFechaOpcional(parametros.hasta, true);
  if (desde !== null && hasta !== null && desde > hasta) throw new ErrorHttp(400);
  return { pagina, limite, proveedorId, desde, hasta };
}

export async function listarCompras(consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown, incluirCostos: boolean) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const { pagina, limite, proveedorId, desde, hasta } = leerListado(consulta);
  const condiciones = ['c.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [contexto.sucursalId];
  if (proveedorId !== null) {
    condiciones.push('c.proveedor_id = CAST(? AS UNSIGNED)');
    valores.push(proveedorId);
  }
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
    ? `, CAST(COALESCE((SELECT SUM(d.importe) FROM detalle_compra AS d WHERE d.compra_id = c.id), 0) AS CHAR) AS importeTotal`
    : '';
  const filas = await consultar<FilaResumenCompra[]>(`
    SELECT CAST(c.id AS CHAR) AS id, CAST(c.sucursal_id AS CHAR) AS sucursalId, c.origen, c.referencia,
      DATE_FORMAT(c.recibida_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS recibidaEn,
      DATE_FORMAT(c.registrada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS registradaEn,
      CAST(p.id AS CHAR) AS proveedorId, p.nombre AS proveedorNombre,
      CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre,
      (SELECT COUNT(*) FROM detalle_compra AS d WHERE d.compra_id = c.id) AS cantidadLineas${columnasCostos}
    FROM compras AS c
    JOIN proveedores AS p ON p.id = c.proveedor_id
    JOIN usuarios AS u ON u.id = c.usuario_id
    ${filtro} ORDER BY c.recibida_en DESC, c.id DESC LIMIT ? OFFSET ?`,
  [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM compras AS c ${filtro}`, valores);
  return {
    sucursalId: contexto.sucursalId,
    compras: filas.map(fila => ({
      id: fila.id,
      sucursalId: fila.sucursalId,
      origen: fila.origen,
      referencia: fila.referencia,
      recibidaEn: fila.recibidaEn,
      registradaEn: fila.registradaEn,
      proveedor: { id: fila.proveedorId, nombre: fila.proveedorNombre },
      usuario: { id: fila.usuarioId, nombre: fila.usuarioNombre },
      cantidadLineas: Number(fila.cantidadLineas),
      ...(incluirCostos ? { importeTotal: fila.importeTotal } : {}),
    })),
    pagina, limite, total: Number(conteo.total),
  };
}


