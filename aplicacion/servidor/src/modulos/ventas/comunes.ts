import { formatearDecimal, leerDecimal } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos } from '../../infraestructura/validaciones.js';

export const TIPOS_AJUSTE_VENTA = ['porcentaje', 'fijo'] as const;

export type TipoAjusteVenta = typeof TIPOS_AJUSTE_VENTA[number];

export type AjusteVentaSolicitado = {
  tipo: TipoAjusteVenta;
  valor: bigint;
};

export const MAXIMO_IMPORTE_CENTAVOS = 10n ** 18n - 1n;

export function leerAjusteVenta(valor: unknown, esDescuento: boolean): AjusteVentaSolicitado | null {
  if (valor === undefined) return null;
  const datos = campos(valor, ['tipo', 'valor']);
  if (datos.tipo === 'porcentaje') {
    const porcentaje = leerDecimal(datos.valor, 4, false);
    if (esDescuento && porcentaje > 1_000_000n) throw new ErrorHttp(400);
    return { tipo: 'porcentaje', valor: porcentaje };
  }
  if (datos.tipo === 'fijo') {
    const importe = leerDecimal(datos.valor, 2, false);
    return { tipo: 'fijo', valor: importe * 100n };
  }
  throw new ErrorHttp(400);
}

export function redondearCentavos(numerador: bigint, denominador: bigint) {
  return (numerador + denominador / 2n) / denominador;
}

export function presentarAjusteVenta(ajuste: AjusteVentaSolicitado & { importe: bigint } | null) {
  return ajuste === null ? null : {
    tipo: ajuste.tipo,
    valor: formatearDecimal(ajuste.valor, 4),
    importe: formatearDecimal(ajuste.importe, 2),
  };
}

export function enteroPositivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}
