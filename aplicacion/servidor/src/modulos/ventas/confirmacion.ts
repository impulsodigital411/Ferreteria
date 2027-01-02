import type { Consultar } from '../../infraestructura/conexion.js';
import { formatearDecimal, formatearDecimalConSigno, leerDecimal } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { bloquearSesionCajaAbierta, registrarMovimientoCajaVinculado } from '../cajas/cajas.js';
import {
  esDuplicado, esMedioCaja, huellaJson, leerClaveIdempotencia, leerResultadoId,
  type FilaSolicitudIdempotente, type MedioCaja,
} from '../cajas/comunes.js';
import {
  calcularVenta, leerSolicitudCalculoVenta, type AjusteCalculadoVenta, type CalculoVenta, type LineaCalculadaVenta,
  type SolicitudCalculoVenta,
} from './calculo.js';

type PagoSolicitadoVenta = {
  medio: MedioCaja;
  importe: bigint;
};

export type SolicitudConfirmacionVenta = {
  sesionCajaId: string;
  calculo: SolicitudCalculoVenta;
  pagos: PagoSolicitadoVenta[];
  claveIdempotencia: string;
  huella: string;
};

type FilaExistenciaVenta = { varianteId: string; saldo: string };
type FilaLoteVenta = { id: string; varianteId: string; escala: number; saldo: string };
type FilaVenta = {
  id: string;
  sucursalId: string;
  sesionCajaId: string;
  vendedorId: string;
  vendedorNombre: string;
  vendedorNombreUsuario: string;
  subtotal: string;
  descuento: string;
  descuentoTipo: 'porcentaje' | 'fijo' | null;
  descuentoValor: string | null;
  recargo: string;
  recargoTipo: 'porcentaje' | 'fijo' | null;
  recargoValor: string | null;
  total: string;
  confirmadaEn: string;
};
type FilaDetalleVenta = {
  id: string;
  presentacionId: string;
  presentacionCodigo: string;
  presentacionNombre: string;
  varianteId: string;
  varianteCodigo: string;
  varianteNombre: string;
  productoId: string;
  productoNombre: string;
  escala: number;
  factor: string;
  cantidadPresentacion: string;
  cantidadBase: string;
  precioUnitarioBase: string;
  importeBruto: string;
  descuento: string;
  recargo: string;
  total: string;
};
type FilaLoteSalida = {
  detalleVentaId: string;
  loteId: string;
  codigo: string;
  ubicacion: string | null;
  cantidad: string;
  costoUnitarioBase: string;
};
type FilaPagoVenta = {
  id: string;
  medio: MedioCaja;
  importe: string;
  pagadoEn: string;
  cobradorId: string;
  cobradorNombre: string;
  cobradorNombreUsuario: string;
  movimientoCajaId: string | null;
};

const claveVenta = 'venta';

function compararIdentificadores(a: string, b: string) {
  const primero = BigInt(a);
  const segundo = BigInt(b);
  return primero < segundo ? -1 : primero > segundo ? 1 : 0;
}

function marcas(cantidad: number) {
  return Array.from({ length: cantidad }, () => 'CAST(? AS UNSIGNED)').join(', ');
}

export function leerSolicitudConfirmacionVenta(cuerpo: unknown, cabeceraClave: unknown): SolicitudConfirmacionVenta {
  const datos = campos(cuerpo, ['sesionCajaId', 'lineas', 'descuento', 'recargo', 'pagos', 'claveIdempotencia']);
  const sesionCajaId = identificador(datos.sesionCajaId);
  const calculo = leerSolicitudCalculoVenta({
    lineas: datos.lineas, descuento: datos.descuento, recargo: datos.recargo,
  });
  if (!Array.isArray(datos.pagos)) throw new ErrorHttp(400);
  const medios = new Set<MedioCaja>();
  const pagos = datos.pagos.map((item): PagoSolicitadoVenta => {
    const pago = campos(item, ['medio', 'importe']);
    if (!esMedioCaja(pago.medio) || medios.has(pago.medio)) throw new ErrorHttp(400);
    medios.add(pago.medio);
    return { medio: pago.medio, importe: leerDecimal(pago.importe, 2, false) };
  });
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = huellaJson({
    sesionCajaId,
    lineas: calculo.lineas.map(linea => ({
      presentacionId: linea.presentacionId,
      cantidad: formatearDecimal(linea.cantidad, 4),
      lotes: linea.lotes.map(lote => ({
        loteId: lote.loteId, cantidad: formatearDecimal(lote.cantidad, 4),
      })),
    })),
    descuento: calculo.descuento === null ? null : {
      tipo: calculo.descuento.tipo, valor: formatearDecimal(calculo.descuento.valor, 4),
    },
    recargo: calculo.recargo === null ? null : {
      tipo: calculo.recargo.tipo, valor: formatearDecimal(calculo.recargo.valor, 4),
    },
    pagos: pagos.map(pago => ({ medio: pago.medio, importe: formatearDecimal(pago.importe, 2) })),
  });
  return { sesionCajaId, calculo, pagos, claveIdempotencia, huella };
}

async function reservarSolicitudVenta(
  consultar: Consultar, contexto: ContextoAuditoria, clave: string, huella: string,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, UNHEX(?))`,
    [contexto.usuarioId, sucursalId, claveVenta, clave, huella]);
    return { solicitudId: String(insertId), existente: null };
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<FilaSolicitudIdempotente[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella, CAST(resultado AS CHAR) AS resultado
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
        AND operacion = ? AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, sucursalId, claveVenta, clave]);
    if (!existente || existente.huella.toLowerCase() !== huella) throw new ErrorHttp(409);
    return { solicitudId: existente.id, existente };
  }
}

async function consultarVentaIdPorSolicitud(consultar: Consultar, sucursalId: string, solicitudId: string) {
  const [fila] = await consultar<{ id: string }[]>(`
    SELECT CAST(id AS CHAR) AS id FROM ventas
    WHERE solicitud_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
    LOCK IN SHARE MODE`, [solicitudId, sucursalId]);
  return fila?.id ?? null;
}

function verificarPagos(calculo: CalculoVenta, pagos: readonly PagoSolicitadoVenta[]) {
  if (calculo.total === 0n) {
    if (pagos.length) throw new ErrorHttp(400);
    return;
  }
  if (!pagos.length) throw new ErrorHttp(400);
  const totalPagado = pagos.reduce((suma, pago) => suma + pago.importe, 0n);
  if (totalPagado !== calculo.total) throw new ErrorHttp(400);
}

function presentarAjusteGuardado(
  tipo: 'porcentaje' | 'fijo' | null, valor: string | null, importe: string,
) {
  if (tipo === null || valor === null) return null;
  return {
    tipo,
    valor: formatearDecimal(leerDecimal(valor, 4, false), 4),
    importe: formatearDecimal(leerDecimal(importe, 2, true), 2),
  };
}

async function registrarSalidas(
  consultar: Consultar, contexto: ContextoAuditoria, sucursalId: string, calculo: CalculoVenta,
  solicitudId: string,
) {
  const cantidadesLotes = new Map<string, bigint>();
  const cantidadesVariantes = new Map<string, bigint>();
  for (const linea of calculo.lineas) {
    cantidadesVariantes.set(linea.varianteId,
      (cantidadesVariantes.get(linea.varianteId) ?? 0n) + linea.cantidadBase);
    for (const lote of linea.lotes) {
      cantidadesLotes.set(lote.id, (cantidadesLotes.get(lote.id) ?? 0n) + lote.cantidad);
    }
  }
  const idsLotes = [...cantidadesLotes.keys()].sort(compararIdentificadores);
  const variantes = [...cantidadesVariantes.keys()].sort(compararIdentificadores);

  const existencias = await consultar<FilaExistenciaVenta[]>(`
    SELECT CAST(variante_id AS CHAR) AS varianteId, CAST(saldo AS CHAR) AS saldo
    FROM existencias WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id IN (${marcas(variantes.length)})
    ORDER BY variante_id FOR UPDATE`, [sucursalId, ...variantes]);
  if (existencias.length !== variantes.length) throw new Error('Falta la existencia de una variante vendida');
  const mapaExistencias = new Map(existencias.map(fila => [fila.varianteId, fila]));

  const lotes = await consultar<FilaLoteVenta[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(variante_id AS CHAR) AS varianteId, escala, CAST(saldo AS CHAR) AS saldo
    FROM lotes WHERE sucursal_id = CAST(? AS UNSIGNED) AND id IN (${marcas(idsLotes.length)})
    ORDER BY id FOR UPDATE`, [sucursalId, ...idsLotes]);
  if (lotes.length !== idsLotes.length) throw new Error('Falta un lote vendido');
  const mapaLotes = new Map(lotes.map(fila => [fila.id, fila]));

  const saldosExistencias = new Map<string, bigint>();
  for (const varianteId of variantes) {
    const saldoAnterior = leerDecimal(mapaExistencias.get(varianteId)!.saldo, 4, true);
    const cantidad = cantidadesVariantes.get(varianteId)!;
    if (cantidad > saldoAnterior) throw new ErrorHttp(409);
    const saldoPosterior = saldoAnterior - cantidad;
    saldosExistencias.set(varianteId, saldoPosterior);
    await consultar(`
      UPDATE existencias SET saldo = ?
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`,
    [formatearDecimal(saldoPosterior, 4), sucursalId, varianteId]);
  }

  for (const loteId of idsLotes) {
    const lote = mapaLotes.get(loteId)!;
    const saldoAnterior = leerDecimal(lote.saldo, 4, true);
    const cantidad = cantidadesLotes.get(loteId)!;
    if (cantidad > saldoAnterior) throw new ErrorHttp(409);
    const saldoPosterior = saldoAnterior - cantidad;
    await consultar(`
      UPDATE lotes SET saldo = ?
      WHERE id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)`,
    [formatearDecimal(saldoPosterior, 4), loteId, sucursalId]);
    await consultar(`
      INSERT INTO movimientos_stock (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo,
        cantidad, saldo_anterior, saldo_posterior)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, CAST(? AS UNSIGNED),
        CAST(? AS UNSIGNED), 'salida', ?, ?, ?)`,
    [loteId, sucursalId, lote.varianteId, Number(lote.escala), contexto.usuarioId, solicitudId,
      formatearDecimalConSigno(-cantidad, 4), formatearDecimal(saldoAnterior, 4),
      formatearDecimal(saldoPosterior, 4)]);
  }

  for (const varianteId of variantes) {
    const [suma] = await consultar<{ total: string }[]>(`
      SELECT CAST(COALESCE(SUM(saldo), 0) AS CHAR) AS total FROM lotes
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`,
    [sucursalId, varianteId]);
    if (leerDecimal(suma.total, 4, true) !== saldosExistencias.get(varianteId)) {
      throw new Error('La existencia no concilia con los lotes');
    }
  }
}

async function registrarDetalles(
  consultar: Consultar, sucursalId: string, ventaId: string, lineas: readonly LineaCalculadaVenta[],
) {
  for (const linea of lineas) {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO detalle_venta (venta_id, sucursal_id, variante_id, presentacion_id, escala, factor,
        cantidad_presentacion, cantidad_base, precio_unitario_base, importe_bruto, descuento, recargo, total)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [ventaId, sucursalId, linea.varianteId, linea.presentacionId, linea.escala,
      formatearDecimal(linea.factor, 4), formatearDecimal(linea.cantidadPresentacion, 4),
      formatearDecimal(linea.cantidadBase, 4), formatearDecimal(linea.precioUnitarioBase, 4),
      formatearDecimal(linea.importeBruto, 2), formatearDecimal(linea.descuento, 2),
      formatearDecimal(linea.recargo, 2), formatearDecimal(linea.total, 2)]);
    const detalleVentaId = String(insertId);
    for (const lote of linea.lotes) {
      await consultar(`
        INSERT INTO salida_lotes (detalle_venta_id, lote_id, sucursal_id, variante_id, escala, cantidad,
          costo_unitario_base)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?)`,
      [detalleVentaId, lote.id, sucursalId, linea.varianteId, linea.escala,
        formatearDecimal(lote.cantidad, 4), formatearDecimal(lote.costoUnitarioBase, 4)]);
    }
  }
}

async function registrarVenta(
  consultar: Consultar, contexto: ContextoAuditoria, sucursalId: string, sesionCajaId: string,
  solicitudId: string, calculo: CalculoVenta, pagos: readonly PagoSolicitadoVenta[],
): Promise<string> {
  const descuento: AjusteCalculadoVenta | null = calculo.descuento;
  const recargo: AjusteCalculadoVenta | null = calculo.recargo;
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO ventas (sucursal_id, sesion_caja_id, vendedor_id, solicitud_id, subtotal,
      descuento, descuento_tipo, descuento_valor, recargo, recargo_tipo, recargo_valor, total)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED),
      ?, ?, ?, ?, ?, ?, ?, ?)`,
  [sucursalId, sesionCajaId, contexto.usuarioId, solicitudId, formatearDecimal(calculo.subtotal, 2),
    formatearDecimal(descuento?.importe ?? 0n, 2), descuento?.tipo ?? null,
    descuento === null ? null : formatearDecimal(descuento.valor, 4),
    formatearDecimal(recargo?.importe ?? 0n, 2), recargo?.tipo ?? null,
    recargo === null ? null : formatearDecimal(recargo.valor, 4), formatearDecimal(calculo.total, 2)]);
  const ventaId = String(insertId);

  await registrarDetalles(consultar, sucursalId, ventaId, calculo.lineas);
  await registrarSalidas(consultar, contexto, sucursalId, calculo, solicitudId);

  for (const pago of pagos) {
    const resultado = await consultar<{ insertId: bigint }>(`
      INSERT INTO pagos (venta_id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?)`,
    [ventaId, sucursalId, sesionCajaId, contexto.usuarioId, pago.medio, formatearDecimal(pago.importe, 2)]);
    const pagoId = String(resultado.insertId);
    await registrarMovimientoCajaVinculado(consultar, {
      contexto, sesionCajaId, usuarioId: contexto.usuarioId, medio: pago.medio, importe: pago.importe,
      origen: 'venta', pagoId,
    });
  }

  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'ventas.registrar', entidad: 'venta', referencia: ventaId, cambioDatos: { operacion: 'alta' },
  });
  return ventaId;
}

export async function consultarVenta(
  consultar: Consultar, sucursalId: string, ventaId: string, incluirCostos: boolean,
) {
  const [venta] = await consultar<FilaVenta[]>(`
    SELECT CAST(v.id AS CHAR) AS id, CAST(v.sucursal_id AS CHAR) AS sucursalId,
      CAST(v.sesion_caja_id AS CHAR) AS sesionCajaId,
      CAST(u.id AS CHAR) AS vendedorId, u.nombre AS vendedorNombre,
      u.nombre_usuario AS vendedorNombreUsuario,
      CAST(v.subtotal AS CHAR) AS subtotal, CAST(v.descuento AS CHAR) AS descuento,
      v.descuento_tipo AS descuentoTipo, CAST(v.descuento_valor AS CHAR) AS descuentoValor,
      CAST(v.recargo AS CHAR) AS recargo, v.recargo_tipo AS recargoTipo,
      CAST(v.recargo_valor AS CHAR) AS recargoValor, CAST(v.total AS CHAR) AS total,
      DATE_FORMAT(v.confirmada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS confirmadaEn
    FROM ventas AS v JOIN usuarios AS u ON u.id = v.vendedor_id
    WHERE v.id = CAST(? AS UNSIGNED) AND v.sucursal_id = CAST(? AS UNSIGNED)`, [ventaId, sucursalId]);
  if (!venta) throw new ErrorHttp(404);

  const detalles = await consultar<FilaDetalleVenta[]>(`
    SELECT CAST(d.id AS CHAR) AS id, CAST(d.presentacion_id AS CHAR) AS presentacionId,
      pr.codigo AS presentacionCodigo, pr.nombre AS presentacionNombre,
      CAST(d.variante_id AS CHAR) AS varianteId, v.codigo_interno AS varianteCodigo,
      v.nombre AS varianteNombre, CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
      d.escala, CAST(d.factor AS CHAR) AS factor,
      CAST(d.cantidad_presentacion AS CHAR) AS cantidadPresentacion,
      CAST(d.cantidad_base AS CHAR) AS cantidadBase,
      CAST(d.precio_unitario_base AS CHAR) AS precioUnitarioBase,
      CAST(d.importe_bruto AS CHAR) AS importeBruto, CAST(d.descuento AS CHAR) AS descuento,
      CAST(d.recargo AS CHAR) AS recargo, CAST(d.total AS CHAR) AS total
    FROM detalle_venta AS d
    JOIN presentaciones AS pr ON pr.id = d.presentacion_id
    JOIN variantes AS v ON v.id = d.variante_id
    JOIN productos AS p ON p.id = v.producto_id
    WHERE d.venta_id = CAST(? AS UNSIGNED) AND d.sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY d.id`, [ventaId, sucursalId]);

  const idsDetalles = detalles.map(detalle => detalle.id);
  const lotes = idsDetalles.length
    ? await consultar<FilaLoteSalida[]>(`
      SELECT CAST(sl.detalle_venta_id AS CHAR) AS detalleVentaId, CAST(sl.lote_id AS CHAR) AS loteId,
        l.codigo, l.ubicacion, CAST(sl.cantidad AS CHAR) AS cantidad,
        CAST(sl.costo_unitario_base AS CHAR) AS costoUnitarioBase
      FROM salida_lotes AS sl
      JOIN lotes AS l ON l.id = sl.lote_id AND l.sucursal_id = sl.sucursal_id
        AND l.variante_id = sl.variante_id AND l.escala = sl.escala
      WHERE sl.sucursal_id = CAST(? AS UNSIGNED) AND sl.detalle_venta_id IN (${marcas(idsDetalles.length)})
      ORDER BY sl.detalle_venta_id, sl.id`, [sucursalId, ...idsDetalles])
    : [];
  const lotesPorDetalle = new Map<string, FilaLoteSalida[]>();
  for (const lote of lotes) {
    const lista = lotesPorDetalle.get(lote.detalleVentaId) ?? [];
    lista.push(lote);
    lotesPorDetalle.set(lote.detalleVentaId, lista);
  }

  const pagos = await consultar<FilaPagoVenta[]>(`
    SELECT CAST(pg.id AS CHAR) AS id, pg.medio, CAST(pg.importe AS CHAR) AS importe,
      DATE_FORMAT(pg.pagado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS pagadoEn,
      CAST(u.id AS CHAR) AS cobradorId, u.nombre AS cobradorNombre,
      u.nombre_usuario AS cobradorNombreUsuario,
      CAST(m.id AS CHAR) AS movimientoCajaId
    FROM pagos AS pg
    JOIN usuarios AS u ON u.id = pg.cobrador_id
    LEFT JOIN movimientos_caja AS m ON m.pago_id = pg.id AND m.sucursal_id = pg.sucursal_id
    WHERE pg.venta_id = CAST(? AS UNSIGNED) AND pg.sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY pg.id`, [ventaId, sucursalId]);

  return {
    id: venta.id,
    sucursalId: venta.sucursalId,
    sesionCajaId: venta.sesionCajaId,
    vendedor: {
      id: venta.vendedorId, nombre: venta.vendedorNombre, nombreUsuario: venta.vendedorNombreUsuario,
    },
    cantidadLineas: detalles.length,
    subtotal: formatearDecimal(leerDecimal(venta.subtotal, 2, true), 2),
    descuento: presentarAjusteGuardado(venta.descuentoTipo, venta.descuentoValor, venta.descuento),
    recargo: presentarAjusteGuardado(venta.recargoTipo, venta.recargoValor, venta.recargo),
    total: formatearDecimal(leerDecimal(venta.total, 2, true), 2),
    confirmadaEn: venta.confirmadaEn,
    lineas: detalles.map(detalle => ({
      id: detalle.id,
      presentacionId: detalle.presentacionId,
      presentacionCodigo: detalle.presentacionCodigo,
      presentacionNombre: detalle.presentacionNombre,
      varianteId: detalle.varianteId,
      varianteCodigo: detalle.varianteCodigo,
      varianteNombre: detalle.varianteNombre,
      productoId: detalle.productoId,
      productoNombre: detalle.productoNombre,
      escala: Number(detalle.escala),
      factor: formatearDecimal(leerDecimal(detalle.factor, 4, false), 4),
      cantidadPresentacion: formatearDecimal(leerDecimal(detalle.cantidadPresentacion, 4, false), 4),
      cantidadBase: formatearDecimal(leerDecimal(detalle.cantidadBase, 4, false), 4),
      precioUnitarioBase: formatearDecimal(leerDecimal(detalle.precioUnitarioBase, 4, false), 4),
      importeBruto: formatearDecimal(leerDecimal(detalle.importeBruto, 2, true), 2),
      descuento: formatearDecimal(leerDecimal(detalle.descuento, 2, true), 2),
      recargo: formatearDecimal(leerDecimal(detalle.recargo, 2, true), 2),
      total: formatearDecimal(leerDecimal(detalle.total, 2, true), 2),
      lotes: (lotesPorDetalle.get(detalle.id) ?? []).map(lote => ({
        id: lote.loteId,
        codigo: lote.codigo,
        ubicacion: lote.ubicacion,
        cantidad: formatearDecimal(leerDecimal(lote.cantidad, 4, false), 4),
        ...(incluirCostos
          ? { costoUnitarioBase: formatearDecimal(leerDecimal(lote.costoUnitarioBase, 4, true), 4) }
          : {}),
      })),
    })),
    pagos: pagos.map(pago => ({
      id: pago.id,
      medio: pago.medio,
      importe: formatearDecimal(leerDecimal(pago.importe, 2, false), 2),
      pagadoEn: pago.pagadoEn,
      cobrador: {
        id: pago.cobradorId, nombre: pago.cobradorNombre, nombreUsuario: pago.cobradorNombreUsuario,
      },
      movimientoCajaId: pago.movimientoCajaId,
    })),
  };
}

export async function confirmarVenta(
  consultar: Consultar, contexto: ContextoAuditoria, solicitud: SolicitudConfirmacionVenta, incluirCostos: boolean,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const reserva = await reservarSolicitudVenta(
    consultar, contexto, solicitud.claveIdempotencia, solicitud.huella);
  if (reserva.existente) {
    const ventaId = leerResultadoId(reserva.existente.resultado, 'ventaId')
      ?? await consultarVentaIdPorSolicitud(consultar, sucursalId, reserva.solicitudId);
    if (!ventaId) throw new ErrorHttp(409);
    return consultarVenta(consultar, sucursalId, ventaId, incluirCostos);
  }

  const sesion = await bloquearSesionCajaAbierta(consultar, {
    sucursalId, sesionCajaId: solicitud.sesionCajaId,
  });
  const calculo = await calcularVenta(consultar, sucursalId, solicitud.calculo, true);
  verificarPagos(calculo, solicitud.pagos);
  const ventaId = await registrarVenta(
    consultar, contexto, sucursalId, sesion.id, reserva.solicitudId, calculo, solicitud.pagos);
  await consultar('UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)',
    [JSON.stringify({ ventaId }), reserva.solicitudId]);
  return consultarVenta(consultar, sucursalId, ventaId, incluirCostos);
}
