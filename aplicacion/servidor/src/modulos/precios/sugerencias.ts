import type { Consultar } from '../../infraestructura/conexion.js';
import { formatearDecimal, leerDecimal } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { autorizarPermiso, tienePermiso } from '../permisos/evaluador.js';
import {
  calcularPrecioSugerido, formatearMargen, leerMargenGuardado,
} from './comunes.js';
import { verificarVarianteActiva } from './precios.js';

type FilaCosto = {
  compraId: string;
  detalleCompraId: string;
  costo: string;
  recibidaEn: string;
};

type FilaMargen = {
  generalMargen: string | null;
  sucursalMargen: string | null;
};

async function autorizarSucursalReferencia(consultar: Consultar, sesion: ContextoSesion, sucursalId: string) {
  const [asignacion] = await consultar<{ autorizada: number }[]>(`
    SELECT 1 AS autorizada FROM usuario_sucursales AS a
    INNER JOIN sucursales AS s ON s.id = a.sucursal_id AND s.activa = 1
    WHERE a.usuario_id = CAST(? AS UNSIGNED) AND a.sucursal_id = CAST(? AS UNSIGNED)
      AND a.revocada_en IS NULL AND a.asignada_en <= UTC_TIMESTAMP(6)
    LOCK IN SHARE MODE`, [sesion.usuario.id, sucursalId]);
  if (!asignacion) throw new ErrorHttp(403);
}

export async function consultarSugerenciaPrecio(
  consultar: Consultar, sesion: ContextoSesion, varianteId: string, consulta: unknown,
) {
  const parametros = campos(consulta, ['ambito', 'sucursalReferenciaId']);
  if (parametros.ambito !== 'general' && parametros.ambito !== 'sucursal') throw new ErrorHttp(400);
  const ambito = parametros.ambito;
  let sucursalReferenciaId: string;
  if (ambito === 'general') {
    if (parametros.sucursalReferenciaId === undefined) throw new ErrorHttp(400);
    sucursalReferenciaId = identificador(parametros.sucursalReferenciaId);
    await autorizarPermiso(consultar, sesion, { permiso: 'precios.editar_general' });
    await autorizarSucursalReferencia(consultar, sesion, sucursalReferenciaId);
  } else {
    if (parametros.sucursalReferenciaId !== undefined
      && identificador(parametros.sucursalReferenciaId) !== sesion.sucursalActiva.id) {
      throw new ErrorHttp(403);
    }
    const destino = await autorizarPermiso(consultar, sesion, { permiso: 'precios.editar_sucursal' });
    if (destino === null) throw new ErrorHttp(403);
    sucursalReferenciaId = destino;
  }
  if (!(await tienePermiso(consultar, sesion, 'costos.consultar'))
    || !(await tienePermiso(consultar, sesion, 'ganancias.consultar'))) {
    throw new ErrorHttp(403);
  }

  await verificarVarianteActiva(consultar, varianteId);

  let margen: bigint | null;
  let margenOrigen: 'general' | 'sucursal';
  if (ambito === 'general') {
    const [fila] = await consultar<{ margen: string | null }[]>(`
      SELECT CAST(margen_objetivo AS CHAR) AS margen FROM precios
      WHERE variante_id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [varianteId]);
    margen = leerMargenGuardado(fila?.margen ?? null);
    margenOrigen = 'general';
  } else {
    const [fila] = await consultar<FilaMargen[]>(`
      SELECT CAST(g.margen_objetivo AS CHAR) AS generalMargen,
        CAST(ps.margen_objetivo AS CHAR) AS sucursalMargen
      FROM variantes AS v
      LEFT JOIN precios AS g ON g.variante_id = v.id
      LEFT JOIN precios_sucursal AS ps ON ps.variante_id = v.id AND ps.sucursal_id = CAST(? AS UNSIGNED)
      WHERE v.id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [sucursalReferenciaId, varianteId]);
    const general = leerMargenGuardado(fila?.generalMargen ?? null);
    const local = leerMargenGuardado(fila?.sucursalMargen ?? null);
    margen = local ?? general;
    margenOrigen = local !== null ? 'sucursal' : 'general';
  }
  if (margen === null) throw new ErrorHttp(409);

  const [referencia] = await consultar<FilaCosto[]>(`
    SELECT CAST(c.id AS CHAR) AS compraId, CAST(d.id AS CHAR) AS detalleCompraId,
      CAST(d.costo_unitario_base AS CHAR) AS costo,
      DATE_FORMAT(c.recibida_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS recibidaEn
    FROM detalle_compra AS d
    JOIN compras AS c ON c.id = d.compra_id AND c.sucursal_id = d.sucursal_id
    WHERE d.variante_id = CAST(? AS UNSIGNED) AND d.sucursal_id = CAST(? AS UNSIGNED)
      AND d.costo_unitario_base > 0
    ORDER BY c.recibida_en DESC, c.id DESC, d.id DESC
    LIMIT 1 LOCK IN SHARE MODE`, [varianteId, sucursalReferenciaId]);
  if (!referencia) throw new ErrorHttp(409);

  const costo = leerDecimal(referencia.costo, 4, false);
  const precioSugerido = calcularPrecioSugerido(costo, margen);
  return {
    varianteId,
    ambito,
    sucursalReferenciaId,
    margenObjetivo: formatearMargen(margen),
    margenOrigen,
    costoReferencia: formatearDecimal(costo, 4),
    precioSugerido: formatearDecimal(precioSugerido, 4),
    costoReferenciaOrigen: {
      compraId: referencia.compraId,
      detalleCompraId: referencia.detalleCompraId,
      recibidaEn: referencia.recibidaEn,
    },
  };
}
