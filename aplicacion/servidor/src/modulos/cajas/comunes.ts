import { createHash } from 'node:crypto';
import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';
import { texto } from '../../infraestructura/validaciones.js';
import type { ContextoAuditoria } from '../../servicios/auditoria.js';

export const MEDIOS_CAJA = ['efectivo', 'transferencia', 'tarjeta'] as const;
export const TIPOS_MOVIMIENTO_CAJA = ['ingreso', 'egreso'] as const;
export const ORIGENES_MOVIMIENTO_CAJA = ['venta', 'devolucion', 'manual'] as const;
export const ESTADOS_SESION_CAJA = ['abierta', 'cerrada'] as const;
export const OPERACIONES_IDEMPOTENCIA_CAJA = ['caja_abrir', 'caja_movimiento', 'caja_arqueo', 'caja_cerrar'] as const;

export type MedioCaja = typeof MEDIOS_CAJA[number];
export type TipoMovimientoCaja = typeof TIPOS_MOVIMIENTO_CAJA[number];
export type OrigenMovimientoCaja = typeof ORIGENES_MOVIMIENTO_CAJA[number];
export type EstadoSesionCaja = typeof ESTADOS_SESION_CAJA[number];
export type OperacionIdempotenciaCaja = typeof OPERACIONES_IDEMPOTENCIA_CAJA[number];

export type FilaSolicitudIdempotente = { id: string; huella: string; resultado: string | null };

export function esDuplicado(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY');
}

export function esCampoNulo(error: unknown) {
  return Boolean(error && typeof error === 'object'
    && (('errno' in error && error.errno === 1048) || ('code' in error && error.code === 'ER_BAD_NULL_ERROR')));
}

export function positivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

export function leerClaveIdempotencia(cuerpoClave: unknown, cabeceraClave: unknown) {
  const leer = (valor: unknown) => {
    if (typeof valor !== 'string' || !/^[\x20-\x7e]+$/.test(valor)) throw new ErrorHttp(400);
    const clave = valor.trim();
    if (!clave || clave.length > 96) throw new ErrorHttp(400);
    return clave;
  };
  const claveCuerpo = cuerpoClave === undefined ? null : leer(cuerpoClave);
  const claveCabecera = cabeceraClave === undefined ? null : leer(cabeceraClave);
  if (claveCuerpo === null && claveCabecera === null) throw new ErrorHttp(400);
  if (claveCuerpo !== null && claveCabecera !== null && claveCuerpo !== claveCabecera) throw new ErrorHttp(400);
  return claveCuerpo ?? claveCabecera!;
}

export function huellaJson(datos: unknown) {
  return createHash('sha256').update(JSON.stringify(datos)).digest('hex');
}

export function esMedioCaja(valor: unknown): valor is MedioCaja {
  return typeof valor === 'string' && (MEDIOS_CAJA as readonly string[]).includes(valor);
}

export function esTipoMovimientoCaja(valor: unknown): valor is TipoMovimientoCaja {
  return typeof valor === 'string' && (TIPOS_MOVIMIENTO_CAJA as readonly string[]).includes(valor);
}

export function esOrigenMovimientoCaja(valor: unknown): valor is OrigenMovimientoCaja {
  return typeof valor === 'string' && (ORIGENES_MOVIMIENTO_CAJA as readonly string[]).includes(valor);
}

export function esEstadoSesionCaja(valor: unknown): valor is EstadoSesionCaja {
  return typeof valor === 'string' && (ESTADOS_SESION_CAJA as readonly string[]).includes(valor);
}

export function leerMotivoOpcional(valor: unknown) {
  if (valor === undefined || valor === null) return null;
  return texto(valor, 255);
}

export function leerResultadoId(resultado: string | null, campo: string) {
  if (!resultado) return null;
  try {
    const datos = JSON.parse(resultado) as Record<string, unknown> | null;
    const valor = datos?.[campo];
    return esIdPersistente(valor) ? valor : null;
  } catch {
    return null;
  }
}

export async function reservarSolicitudIdempotente(
  consultar: Consultar, contexto: ContextoAuditoria, operacion: OperacionIdempotenciaCaja, clave: string, huella: string,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  try {
    const { insertId } = await consultar<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, UNHEX(?))`,
    [contexto.usuarioId, sucursalId, operacion, clave, huella]);
    return { solicitudId: String(insertId), existente: null };
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const [existente] = await consultar<FilaSolicitudIdempotente[]>(`
      SELECT CAST(id AS CHAR) AS id, HEX(huella) AS huella, CAST(resultado AS CHAR) AS resultado
      FROM solicitudes_idempotentes
      WHERE usuario_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
        AND operacion = ? AND clave = ?
      FOR UPDATE`, [contexto.usuarioId, sucursalId, operacion, clave]);
    if (!existente || existente.huella.toLowerCase() !== huella) throw new ErrorHttp(409);
    return { solicitudId: existente.id, existente };
  }
}
