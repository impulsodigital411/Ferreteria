import { createHash } from 'node:crypto';
import type { Consultar } from '../../infraestructura/conexion.js';
import {
  MAXIMO_DECIMAL, formatearDecimal, formatearDecimalConSigno, leerDecimal, leerDecimalConSigno,
} from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { compararIdentificadores, esDuplicado, leerClaveIdempotencia, marcas, positivo } from './comunes.js';

type LineaAjuste = { loteId: string; cantidad: bigint };
type SolicitudAjuste = { motivo: string; detalles: LineaAjuste[]; claveIdempotencia: string; huella: string };
type FilaLote = { id: string; varianteId: string; escala: number; saldo: string };
type FilaExistencia = { varianteId: string; saldo: string };
type FilaMovimiento = {
  id: string;
  loteId: string;
  loteCodigo: string;
  varianteId: string;
  escala: number;
  tipo: 'entrada' | 'ajuste';
  cantidad: string;
  saldoAnterior: string;
  saldoPosterior: string;
  motivo: string | null;
  ocurridoEn: string;
  usuarioId: string;
  usuarioNombre: string;
};
type FilaSolicitud = { id: string; huella: string; resultado: string | null };

function leerSolicitud(cuerpo: unknown, cabeceraClave: unknown): SolicitudAjuste {
  const datos = campos(cuerpo, ['motivo', 'detalles', 'claveIdempotencia']);
  const motivo = texto(datos.motivo, 255);
  if (!Array.isArray(datos.detalles) || datos.detalles.length === 0 || datos.detalles.length > 500) {
    throw new ErrorHttp(400);
  }
  const detalles = datos.detalles.map((detalle): LineaAjuste => {
    const linea = campos(detalle, ['loteId', 'cantidad']);
    return {
      loteId: identificador(linea.loteId),
      cantidad: leerDecimalConSigno(linea.cantidad, 4, false),
    };
  }).sort((a, b) => compararIdentificadores(a.loteId, b.loteId));
  for (let indice = 1; indice < detalles.length; indice += 1) {
    if (detalles[indice].loteId === detalles[indice - 1].loteId) throw new ErrorHttp(400);
  }
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = createHash('sha256').update(JSON.stringify({
    motivo,
    detalles: detalles.map(detalle => ({
      loteId: detalle.loteId,
      cantidad: formatearDecimalConSigno(detalle.cantidad, 4),
    })),
  })).digest('hex');
  return { motivo, detalles, claveIdempotencia, huella };
}

async function consultarAjustePorSolicitud(consultar: Consultar, sucursalId: string, solicitudId: string) {
  const filas = await consultar<FilaMovimiento[]>(`
    SELECT CAST(m.id AS CHAR) AS id, CAST(m.lote_id AS CHAR) AS loteId, l.codigo AS loteCodigo,
      CAST(m.variante_id AS CHAR) AS varianteId, m.escala, m.tipo,
      CAST(m.cantidad AS CHAR) AS cantidad, CAST(m.saldo_anterior AS CHAR) AS saldoAnterior,
      CAST(m.saldo_posterior AS CHAR) AS saldoPosterior, m.motivo,
      DATE_FORMAT(m.ocurrido_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS ocurridoEn,
      CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre
    FROM movimientos_stock AS m
    JOIN lotes AS l ON l.id = m.lote_id AND l.sucursal_id = m.sucursal_id
    JOIN usuarios AS u ON u.id = m.usuario_id
    WHERE m.solicitud_id = CAST(? AS UNSIGNED) AND m.sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY m.id`, [solicitudId, sucursalId]);
  if (filas.length === 0) return null;
  return {
    sucursalId,
    motivo: filas[0].motivo,
    movimientos: filas.map(fila => ({
      id: fila.id,
      loteId: fila.loteId,
      loteCodigo: fila.loteCodigo,
      varianteId: fila.varianteId,
      escala: Number(fila.escala),
      tipo: fila.tipo,
      cantidad: formatearDecimalConSigno(leerDecimalConSigno(fila.cantidad, 4, false), 4),
      saldoAnterior: formatearDecimal(leerDecimal(fila.saldoAnterior, 4, true), 4),
      saldoPosterior: formatearDecimal(leerDecimal(fila.saldoPosterior, 4, true), 4),
      motivo: fila.motivo,
      ocurridoEn: fila.ocurridoEn,
      usuario: { id: fila.usuarioId, nombre: fila.usuarioNombre },
    })),
  };
}

export async function crearAjuste(
  consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown, cabeceraClave: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const solicitud = leerSolicitud(cuerpo, cabeceraClave);
  let solicitudId: string;
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 'ajuste', ?, UNHEX(?))`,
    [contexto.usuarioId, sucursalId, solicitud.claveIdempotencia, solicitud.huella]);
    solicitudId = String(insertId);
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<FilaSolicitud[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella, CAST(resultado AS CHAR) AS resultado
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
        AND operacion = 'ajuste' AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, sucursalId, solicitud.claveIdempotencia]);
    if (!existente || existente.huella.toLowerCase() !== solicitud.huella) throw new ErrorHttp(409);
    const ajuste = await consultarAjustePorSolicitud(consultar, sucursalId, existente.id);
    if (!ajuste) throw new ErrorHttp(409);
    return ajuste;
  }

  const ids = solicitud.detalles.map(detalle => detalle.loteId);
  const filasLotes = await consultar<FilaLote[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(variante_id AS CHAR) AS varianteId, escala, CAST(saldo AS CHAR) AS saldo
    FROM lotes WHERE sucursal_id = CAST(? AS UNSIGNED) AND id IN (${marcas(ids.length)})
    ORDER BY id`, [sucursalId, ...ids]);
  const mapaInicial = new Map(filasLotes.map(lote => [lote.id, lote]));
  if (mapaInicial.size !== ids.length) throw new ErrorHttp(404);
  const variantes = [...new Set(filasLotes.map(lote => lote.varianteId))].sort(compararIdentificadores);

  const existencias = await consultar<FilaExistencia[]>(`
    SELECT CAST(variante_id AS CHAR) AS varianteId, CAST(saldo AS CHAR) AS saldo FROM existencias
    WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id IN (${marcas(variantes.length)})
    ORDER BY variante_id FOR UPDATE`, [sucursalId, ...variantes]);
  if (existencias.length !== variantes.length) throw new Error('La existencia de un lote no está registrada');

  const lotesBloqueados = await consultar<FilaLote[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(variante_id AS CHAR) AS varianteId, escala, CAST(saldo AS CHAR) AS saldo
    FROM lotes WHERE sucursal_id = CAST(? AS UNSIGNED) AND id IN (${marcas(ids.length)})
    ORDER BY id FOR UPDATE`, [sucursalId, ...ids]);
  const mapaLotes = new Map(lotesBloqueados.map(lote => [lote.id, lote]));
  if (mapaLotes.size !== ids.length) throw new ErrorHttp(404);

  const deltas = new Map(existencias.map(fila => [fila.varianteId, 0n]));
  const movimientos: { linea: LineaAjuste; anterior: bigint; posterior: bigint; varianteId: string; escala: number }[] = [];
  for (const linea of solicitud.detalles) {
    const lote = mapaLotes.get(linea.loteId)!;
    const inicial = mapaInicial.get(linea.loteId)!;
    if (lote.varianteId !== inicial.varianteId || Number(lote.escala) !== Number(inicial.escala)) {
      throw new Error('El lote cambió durante el ajuste');
    }
    if (Number(lote.escala) === 0 && linea.cantidad % 10_000n !== 0n) throw new ErrorHttp(400);
    const anterior = leerDecimal(lote.saldo, 4, true);
    const posterior = anterior + linea.cantidad;
    if (posterior < 0n) throw new ErrorHttp(409);
    if (posterior > MAXIMO_DECIMAL) throw new ErrorHttp(400);
    movimientos.push({ linea, anterior, posterior, varianteId: lote.varianteId, escala: Number(lote.escala) });
    deltas.set(lote.varianteId, deltas.get(lote.varianteId)! + linea.cantidad);
  }

  const mapaExistencias = new Map(existencias.map(fila => [fila.varianteId, fila]));
  for (const varianteId of variantes) {
    const fila = mapaExistencias.get(varianteId)!;
    const saldoActual = leerDecimal(fila.saldo, 4, true);
    const saldoNuevo = saldoActual + deltas.get(varianteId)!;
    if (saldoNuevo < 0n) throw new ErrorHttp(409);
    if (saldoNuevo > MAXIMO_DECIMAL) throw new ErrorHttp(400);
    await consultar(`
      UPDATE existencias SET saldo = ? WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`,
    [formatearDecimal(saldoNuevo, 4), sucursalId, varianteId]);
  }

  const movimientoIds: string[] = [];
  for (const movimiento of movimientos) {
    await consultar(`
      UPDATE lotes SET saldo = ? WHERE id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)`,
    [formatearDecimal(movimiento.posterior, 4), movimiento.linea.loteId, sucursalId]);
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO movimientos_stock (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo,
        cantidad, saldo_anterior, saldo_posterior, motivo)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, CAST(? AS UNSIGNED),
        CAST(? AS UNSIGNED), 'ajuste', ?, ?, ?, ?)`,
    [movimiento.linea.loteId, sucursalId, movimiento.varianteId, movimiento.escala, contexto.usuarioId, solicitudId,
      formatearDecimalConSigno(movimiento.linea.cantidad, 4), formatearDecimal(movimiento.anterior, 4),
      formatearDecimal(movimiento.posterior, 4), solicitud.motivo]);
    movimientoIds.push(String(insertId));
  }

  for (const varianteId of variantes) {
    const [existencia] = await consultar<{ saldo: string }[]>(`
      SELECT CAST(saldo AS CHAR) AS saldo FROM existencias
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`,
    [sucursalId, varianteId]);
    const [lotes] = await consultar<{ total: string }[]>(`
      SELECT CAST(COALESCE(SUM(saldo), 0) AS CHAR) AS total FROM lotes
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`,
    [sucursalId, varianteId]);
    if (!existencia || leerDecimal(existencia.saldo, 4, true) !== leerDecimal(lotes.total, 4, true)) {
      throw new Error('La existencia no concilia con los lotes');
    }
  }

  await consultar(`
    UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)`,
  [JSON.stringify({ movimientoIds }), solicitudId]);
  for (const movimientoId of movimientoIds) {
    await registrarEventoAuditoria(consultar, contexto, {
      tipo: 'inventario.ajustar', entidad: 'movimiento_inventario', referencia: movimientoId,
      cambioDatos: { operacion: 'alta' },
    });
  }
  const ajuste = await consultarAjustePorSolicitud(consultar, sucursalId, solicitudId);
  if (!ajuste) throw new Error('No se pudo consultar el ajuste');
  return ajuste;
}

export async function listarMovimientos(consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['varianteId', 'loteId', 'tipo', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const varianteId = parametros.varianteId === undefined ? null : identificador(parametros.varianteId);
  const loteId = parametros.loteId === undefined ? null : identificador(parametros.loteId);
  if (parametros.tipo !== undefined && parametros.tipo !== 'entrada' && parametros.tipo !== 'ajuste') {
    throw new ErrorHttp(400);
  }
  const tipo = parametros.tipo === undefined ? null : parametros.tipo;
  const condiciones = ['m.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [sucursalId];
  if (varianteId !== null) {
    condiciones.push('m.variante_id = CAST(? AS UNSIGNED)');
    valores.push(varianteId);
  }
  if (loteId !== null) {
    condiciones.push('m.lote_id = CAST(? AS UNSIGNED)');
    valores.push(loteId);
  }
  if (tipo !== null) {
    condiciones.push('m.tipo = ?');
    valores.push(tipo);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaMovimiento[]>(`
    SELECT CAST(m.id AS CHAR) AS id, CAST(m.lote_id AS CHAR) AS loteId, l.codigo AS loteCodigo,
      CAST(m.variante_id AS CHAR) AS varianteId, m.escala, m.tipo,
      CAST(m.cantidad AS CHAR) AS cantidad, CAST(m.saldo_anterior AS CHAR) AS saldoAnterior,
      CAST(m.saldo_posterior AS CHAR) AS saldoPosterior, m.motivo,
      DATE_FORMAT(m.ocurrido_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS ocurridoEn,
      CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre
    FROM movimientos_stock AS m
    JOIN lotes AS l ON l.id = m.lote_id AND l.sucursal_id = m.sucursal_id
    JOIN usuarios AS u ON u.id = m.usuario_id
    ${filtro} ORDER BY m.ocurrido_en DESC, m.id DESC LIMIT ? OFFSET ?`,
  [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`
    SELECT COUNT(*) AS total FROM movimientos_stock AS m ${filtro}`, valores);
  return {
    sucursalId,
    movimientos: filas.map(fila => ({
      id: fila.id,
      loteId: fila.loteId,
      loteCodigo: fila.loteCodigo,
      varianteId: fila.varianteId,
      escala: Number(fila.escala),
      tipo: fila.tipo,
      cantidad: formatearDecimalConSigno(leerDecimalConSigno(fila.cantidad, 4, false), 4),
      saldoAnterior: formatearDecimal(leerDecimal(fila.saldoAnterior, 4, true), 4),
      saldoPosterior: formatearDecimal(leerDecimal(fila.saldoPosterior, 4, true), 4),
      motivo: fila.motivo,
      ocurridoEn: fila.ocurridoEn,
      usuario: { id: fila.usuarioId, nombre: fila.usuarioNombre },
    })),
    pagina, limite, total: Number(conteo.total),
  };
}
