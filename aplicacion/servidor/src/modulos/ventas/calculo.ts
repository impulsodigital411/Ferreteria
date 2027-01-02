import type { Consultar } from '../../infraestructura/conexion.js';
import { convertirCantidadBase, formatearDecimal, leerDecimal } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import {
  MAXIMO_IMPORTE_CENTAVOS, leerAjusteVenta, presentarAjusteVenta, redondearCentavos,
  type AjusteVentaSolicitado, type TipoAjusteVenta,
} from './comunes.js';

export type LoteSolicitadoVenta = {
  loteId: string;
  cantidad: bigint;
};

export type LineaSolicitadaVenta = {
  presentacionId: string;
  cantidad: bigint;
  lotes: LoteSolicitadoVenta[];
};

export type SolicitudCalculoVenta = {
  lineas: LineaSolicitadaVenta[];
  descuento: AjusteVentaSolicitado | null;
  recargo: AjusteVentaSolicitado | null;
};

export type LoteCalculadoVenta = {
  id: string;
  codigo: string;
  ubicacion: string | null;
  cantidad: bigint;
  costoUnitarioBase: bigint;
};

export type LineaCalculadaVenta = {
  presentacionId: string;
  presentacionCodigo: string;
  presentacionNombre: string;
  varianteId: string;
  varianteCodigo: string;
  varianteNombre: string;
  productoId: string;
  productoNombre: string;
  escala: number;
  factor: bigint;
  cantidadPresentacion: bigint;
  cantidadBase: bigint;
  precioUnitarioBase: bigint;
  precioOrigen: 'general' | 'sucursal';
  importeBruto: bigint;
  descuento: bigint;
  recargo: bigint;
  total: bigint;
  lotes: LoteCalculadoVenta[];
};

export type AjusteCalculadoVenta = AjusteVentaSolicitado & {
  importe: bigint;
};

export type CalculoVenta = {
  sucursalId: string;
  lineas: LineaCalculadaVenta[];
  subtotal: bigint;
  descuento: AjusteCalculadoVenta | null;
  recargo: AjusteCalculadoVenta | null;
  total: bigint;
};

type FilaPresentacion = {
  presentacionId: string;
  presentacionCodigo: string;
  presentacionNombre: string;
  presentacionActiva: number;
  varianteId: string;
  varianteCodigo: string;
  varianteNombre: string;
  varianteActiva: number;
  productoId: string;
  productoNombre: string;
  productoActivo: number;
  escala: number;
  factor: string;
  precioGeneral: string | null;
  precioSucursal: string | null;
};

type FilaLote = {
  id: string;
  codigo: string;
  ubicacion: string | null;
  varianteId: string;
  escala: number;
  saldo: string;
  costoUnitarioBase: string;
};

const MAXIMO_LINEAS = 500;
const MAXIMO_LOTES_POR_LINEA = 500;
const MAXIMO_LOTES = 2_000;

function marcas(cantidad: number) {
  return Array.from({ length: cantidad }, () => 'CAST(? AS UNSIGNED)').join(', ');
}

function precioEfectivo(fila: FilaPresentacion) {
  const general = fila.precioGeneral === null ? null : leerDecimal(fila.precioGeneral, 4, false);
  const sucursal = fila.precioSucursal === null ? null : leerDecimal(fila.precioSucursal, 4, false);
  if (sucursal !== null) return { precio: sucursal, origen: 'sucursal' as const };
  if (general !== null) return { precio: general, origen: 'general' as const };
  throw new ErrorHttp(409);
}

export function leerSolicitudCalculoVenta(cuerpo: unknown): SolicitudCalculoVenta {
  const datos = campos(cuerpo, ['lineas', 'descuento', 'recargo']);
  if (!Array.isArray(datos.lineas) || datos.lineas.length === 0 || datos.lineas.length > MAXIMO_LINEAS) {
    throw new ErrorHttp(400);
  }
  let lotesTotales = 0;
  const lineas = datos.lineas.map(item => {
    const linea = campos(item, ['presentacionId', 'cantidad', 'lotes']);
    if (!Array.isArray(linea.lotes) || linea.lotes.length === 0
      || linea.lotes.length > MAXIMO_LOTES_POR_LINEA) throw new ErrorHttp(400);
    lotesTotales += linea.lotes.length;
    if (lotesTotales > MAXIMO_LOTES) throw new ErrorHttp(400);
    const idsLotes = new Set<string>();
    const lotes = linea.lotes.map(itemLote => {
      const lote = campos(itemLote, ['loteId', 'cantidad']);
      const loteId = identificador(lote.loteId);
      if (idsLotes.has(loteId)) throw new ErrorHttp(400);
      idsLotes.add(loteId);
      return { loteId, cantidad: leerDecimal(lote.cantidad, 4, false) };
    });
    return {
      presentacionId: identificador(linea.presentacionId),
      cantidad: leerDecimal(linea.cantidad, 4, false),
      lotes,
    };
  });
  return {
    lineas,
    descuento: leerAjusteVenta(datos.descuento, true),
    recargo: leerAjusteVenta(datos.recargo, false),
  };
}

async function consultarPresentaciones(consultar: Consultar, sucursalId: string, ids: readonly string[]) {
  const filas = await consultar<FilaPresentacion[]>(`
    SELECT CAST(pr.id AS CHAR) AS presentacionId, pr.codigo AS presentacionCodigo,
      pr.nombre AS presentacionNombre, pr.activa AS presentacionActiva,
      CAST(v.id AS CHAR) AS varianteId, v.codigo_interno AS varianteCodigo, v.nombre AS varianteNombre,
      v.activa AS varianteActiva, CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
      p.activo AS productoActivo, pr.escala, CAST(pr.factor AS CHAR) AS factor,
      CAST(pg.precio AS CHAR) AS precioGeneral, CAST(ps.precio AS CHAR) AS precioSucursal
    FROM presentaciones AS pr
    JOIN variantes AS v ON v.id = pr.variante_id AND v.unidad_id = pr.unidad_id AND v.escala = pr.escala
    JOIN productos AS p ON p.id = v.producto_id
    LEFT JOIN precios AS pg ON pg.variante_id = v.id
    LEFT JOIN precios_sucursal AS ps ON ps.variante_id = v.id AND ps.sucursal_id = CAST(? AS UNSIGNED)
    WHERE pr.id IN (${marcas(ids.length)})`, [sucursalId, ...ids]);
  const mapa = new Map(filas.map(fila => [fila.presentacionId, fila]));
  if (ids.some(id => !mapa.has(id))) throw new ErrorHttp(404);
  return mapa;
}

async function consultarLotes(
  consultar: Consultar, sucursalId: string, ids: readonly string[], bloquear = false,
) {
  const filas = await consultar<FilaLote[]>(`
    SELECT CAST(l.id AS CHAR) AS id, l.codigo, l.ubicacion, CAST(l.variante_id AS CHAR) AS varianteId,
      l.escala, CAST(l.saldo AS CHAR) AS saldo, CAST(d.costo_unitario_base AS CHAR) AS costoUnitarioBase
    FROM lotes AS l
    JOIN detalle_compra AS d ON d.id = l.detalle_compra_id AND d.sucursal_id = l.sucursal_id
      AND d.variante_id = l.variante_id AND d.escala = l.escala
    WHERE l.sucursal_id = CAST(? AS UNSIGNED) AND l.id IN (${marcas(ids.length)})
    ORDER BY l.id${bloquear ? ' FOR UPDATE' : ''}`, [sucursalId, ...ids]);
  const mapa = new Map(filas.map(fila => [fila.id, fila]));
  if (ids.some(id => !mapa.has(id))) throw new ErrorHttp(404);
  return mapa;
}

async function consultarExistencias(
  consultar: Consultar, sucursalId: string, varianteIds: readonly string[], bloquear = false,
) {
  const filas = await consultar<{ varianteId: string; saldo: string }[]>(`
    SELECT CAST(variante_id AS CHAR) AS varianteId, CAST(saldo AS CHAR) AS saldo
    FROM existencias
    WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id IN (${marcas(varianteIds.length)})
    ORDER BY variante_id${bloquear ? ' FOR UPDATE' : ''}`,
  [sucursalId, ...varianteIds]);
  return new Map(filas.map(fila => [fila.varianteId, leerDecimal(fila.saldo, 4, true)]));
}

function montoAjuste(ajuste: AjusteVentaSolicitado | null, subtotal: bigint) {
  if (ajuste === null) return 0n;
  if (ajuste.tipo === 'fijo') {
    if (ajuste.valor % 100n !== 0n) throw new Error('El importe fijo no está expresado en centavos');
    return ajuste.valor / 100n;
  }
  return redondearCentavos(subtotal * ajuste.valor, 1_000_000n);
}

function distribuirImporte(importe: bigint, importesBrutos: readonly bigint[]) {
  if (importe === 0n) return importesBrutos.map(() => 0n);
  const total = importesBrutos.reduce((suma, valor) => suma + valor, 0n);
  if (total === 0n) throw new ErrorHttp(409);
  const asignaciones = importesBrutos.map((importeBruto, indice) => {
    const producto = importe * importeBruto;
    return { indice, base: producto / total, resto: producto % total };
  });
  let restante = importe - asignaciones.reduce((suma, asignacion) => suma + asignacion.base, 0n);
  const orden = [...asignaciones].sort((a, b) => {
    if (a.resto === b.resto) return a.indice - b.indice;
    return a.resto > b.resto ? -1 : 1;
  });
  for (let indice = 0; restante > 0n; indice += 1, restante -= 1n) orden[indice].base += 1n;
  return asignaciones.map(asignacion => asignacion.base);
}

export async function calcularVenta(
  consultar: Consultar, sucursalId: string, solicitud: SolicitudCalculoVenta, bloquear = false,
): Promise<CalculoVenta> {
  const presentaciones = await consultarPresentaciones(
    consultar, sucursalId, [...new Set(solicitud.lineas.map(linea => linea.presentacionId))]);
  const varianteIds = [...new Set([...presentaciones.values()].map(fila => fila.varianteId))];
  const existencias = await consultarExistencias(consultar, sucursalId, varianteIds, bloquear);
  const lotes = await consultarLotes(
    consultar, sucursalId,
    [...new Set(solicitud.lineas.flatMap(linea => linea.lotes.map(lote => lote.loteId)))], bloquear);
  const lotesUtilizados = new Map<string, bigint>();
  const basePorVariante = new Map<string, bigint>();

  const lineasBase = solicitud.lineas.map(linea => {
    const presentacion = presentaciones.get(linea.presentacionId)!;
    if (Number(presentacion.presentacionActiva) !== 1 || Number(presentacion.varianteActiva) !== 1
      || Number(presentacion.productoActivo) !== 1) throw new ErrorHttp(409);
    const factor = leerDecimal(presentacion.factor, 4, false);
    const escala = Number(presentacion.escala);
    const cantidadBase = convertirCantidadBase(linea.cantidad, factor, escala);
    const { precio, origen } = precioEfectivo(presentacion);
    const importeBruto = redondearCentavos(cantidadBase * precio, 1_000_000n);
    if (importeBruto > MAXIMO_IMPORTE_CENTAVOS) throw new ErrorHttp(409);

    let cantidadLotes = 0n;
    const lotesCalculados = linea.lotes.map(loteSolicitado => {
      const lote = lotes.get(loteSolicitado.loteId)!;
      if (lote.varianteId !== presentacion.varianteId || Number(lote.escala) !== escala) throw new ErrorHttp(409);
      const utilizado = (lotesUtilizados.get(lote.id) ?? 0n) + loteSolicitado.cantidad;
      if (utilizado > leerDecimal(lote.saldo, 4, true)) throw new ErrorHttp(409);
      lotesUtilizados.set(lote.id, utilizado);
      cantidadLotes += loteSolicitado.cantidad;
      return {
        id: lote.id,
        codigo: lote.codigo,
        ubicacion: lote.ubicacion,
        cantidad: loteSolicitado.cantidad,
        costoUnitarioBase: leerDecimal(lote.costoUnitarioBase, 4, true),
      };
    });
    if (cantidadLotes !== cantidadBase) throw new ErrorHttp(409);
    basePorVariante.set(presentacion.varianteId,
      (basePorVariante.get(presentacion.varianteId) ?? 0n) + cantidadBase);
    return {
      presentacionId: presentacion.presentacionId,
      presentacionCodigo: presentacion.presentacionCodigo,
      presentacionNombre: presentacion.presentacionNombre,
      varianteId: presentacion.varianteId,
      varianteCodigo: presentacion.varianteCodigo,
      varianteNombre: presentacion.varianteNombre,
      productoId: presentacion.productoId,
      productoNombre: presentacion.productoNombre,
      escala,
      factor,
      cantidadPresentacion: linea.cantidad,
      cantidadBase,
      precioUnitarioBase: precio,
      precioOrigen: origen,
      importeBruto,
      lotes: lotesCalculados,
    };
  });

  for (const [varianteId, cantidad] of basePorVariante) {
    if (cantidad > (existencias.get(varianteId) ?? 0n)) throw new ErrorHttp(409);
  }

  const subtotal = lineasBase.reduce((suma, linea) => suma + linea.importeBruto, 0n);
  if (subtotal > MAXIMO_IMPORTE_CENTAVOS) throw new ErrorHttp(409);
  if ((solicitud.descuento || solicitud.recargo) && subtotal === 0n) throw new ErrorHttp(409);

  const importeDescuento = montoAjuste(solicitud.descuento, subtotal);
  if (solicitud.descuento && importeDescuento === 0n) throw new ErrorHttp(409);
  if (solicitud.descuento && importeDescuento > subtotal) throw new ErrorHttp(400);
  const importeRecargo = montoAjuste(solicitud.recargo, subtotal);
  if (solicitud.recargo && importeRecargo === 0n) throw new ErrorHttp(409);
  const total = subtotal - importeDescuento + importeRecargo;
  if (total > MAXIMO_IMPORTE_CENTAVOS) throw new ErrorHttp(409);

  const importesBrutos = lineasBase.map(linea => linea.importeBruto);
  const descuentos = distribuirImporte(importeDescuento, importesBrutos);
  const recargos = distribuirImporte(importeRecargo, importesBrutos);
  const lineas: LineaCalculadaVenta[] = lineasBase.map((linea, indice) => {
    const totalLinea = linea.importeBruto - descuentos[indice] + recargos[indice];
    if (totalLinea > MAXIMO_IMPORTE_CENTAVOS) throw new ErrorHttp(409);
    return {
      ...linea,
      descuento: descuentos[indice],
      recargo: recargos[indice],
      total: totalLinea,
    };
  });

  return {
    sucursalId,
    lineas,
    subtotal,
    descuento: solicitud.descuento === null ? null : { ...solicitud.descuento, importe: importeDescuento },
    recargo: solicitud.recargo === null ? null : { ...solicitud.recargo, importe: importeRecargo },
    total,
  };
}

export function presentarCalculoVenta(calculo: CalculoVenta, incluirCostos: boolean) {
  return {
    sucursalId: calculo.sucursalId,
    cantidadLineas: calculo.lineas.length,
    lineas: calculo.lineas.map(linea => ({
      presentacionId: linea.presentacionId,
      presentacionCodigo: linea.presentacionCodigo,
      presentacionNombre: linea.presentacionNombre,
      varianteId: linea.varianteId,
      varianteCodigo: linea.varianteCodigo,
      varianteNombre: linea.varianteNombre,
      productoId: linea.productoId,
      productoNombre: linea.productoNombre,
      escala: linea.escala,
      factor: formatearDecimal(linea.factor, 4),
      cantidadPresentacion: formatearDecimal(linea.cantidadPresentacion, 4),
      cantidadBase: formatearDecimal(linea.cantidadBase, 4),
      precioUnitarioBase: formatearDecimal(linea.precioUnitarioBase, 4),
      precioOrigen: linea.precioOrigen,
      importeBruto: formatearDecimal(linea.importeBruto, 2),
      descuento: formatearDecimal(linea.descuento, 2),
      recargo: formatearDecimal(linea.recargo, 2),
      total: formatearDecimal(linea.total, 2),
      lotes: linea.lotes.map(lote => ({
        id: lote.id,
        codigo: lote.codigo,
        ubicacion: lote.ubicacion,
        cantidad: formatearDecimal(lote.cantidad, 4),
        ...(incluirCostos ? { costoUnitarioBase: formatearDecimal(lote.costoUnitarioBase, 4) } : {}),
      })),
    })),
    subtotal: formatearDecimal(calculo.subtotal, 2),
    descuento: presentarAjusteVenta(calculo.descuento),
    recargo: presentarAjusteVenta(calculo.recargo),
    total: formatearDecimal(calculo.total, 2),
  };
}
