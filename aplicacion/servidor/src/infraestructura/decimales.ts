import { ErrorHttp } from './errores-http.js';

export const MAXIMO_DECIMAL = 10n ** 18n - 1n;

export type Decimales = 2 | 4;

function escala(decimales: Decimales) {
  return 10n ** BigInt(decimales);
}

export function leerDecimal(valor: unknown, decimales: Decimales, permitirCero: boolean): bigint {
  let contenido: string;
  if (typeof valor === 'string') contenido = valor.trim();
  else if (typeof valor === 'number' && Number.isFinite(valor)) contenido = String(valor);
  else throw new ErrorHttp(400);
  const coincidencia = /^(0|[1-9][0-9]*)(?:\.([0-9]+))?$/.exec(contenido);
  if (!coincidencia) throw new ErrorHttp(400);
  const [, entero, fraccion = ''] = coincidencia;
  if (fraccion.length > decimales || entero.length > 18 - decimales) throw new ErrorHttp(400);
  const factor = escala(decimales);
  const resultado = BigInt(entero) * factor + BigInt((fraccion + '0'.repeat(decimales)).slice(0, decimales));
  if (resultado > MAXIMO_DECIMAL || (!permitirCero && resultado === 0n)) throw new ErrorHttp(400);
  return resultado;
}

export function leerDecimalConSigno(valor: unknown, decimales: Decimales, permitirCero: boolean) {
  let contenido: string;
  if (typeof valor === 'string') contenido = valor.trim();
  else if (typeof valor === 'number' && Number.isFinite(valor)) contenido = String(valor);
  else throw new ErrorHttp(400);
  const negativo = contenido.startsWith('-');
  const magnitud = negativo ? contenido.slice(1) : contenido;
  if (!magnitud) throw new ErrorHttp(400);
  const resultado = leerDecimal(magnitud, decimales, permitirCero);
  return resultado === 0n || !negativo ? resultado : -resultado;
}

export function formatearDecimal(valor: bigint, decimales: Decimales) {
  const factor = escala(decimales);
  return `${valor / factor}.${(valor % factor).toString().padStart(decimales, '0')}`;
}

export function formatearDecimalConSigno(valor: bigint, decimales: Decimales) {
  return valor < 0n ? `-${formatearDecimal(-valor, decimales)}` : formatearDecimal(valor, decimales);
}

export function convertirCantidadBase(cantidad: bigint, factor: bigint, escalaUnidad: number) {
  const producto = cantidad * factor;
  if (producto % 10_000n !== 0n) throw new ErrorHttp(400);
  const base = producto / 10_000n;
  if (base <= 0n || base > MAXIMO_DECIMAL || (escalaUnidad === 0 && base % 10_000n !== 0n)) throw new ErrorHttp(400);
  return base;
}

export function calcularCostoUnitario(importe: bigint, cantidadBase: bigint) {
  const costo = (importe * 2_000_000n + cantidadBase) / (2n * cantidadBase);
  if (costo > MAXIMO_DECIMAL) throw new ErrorHttp(400);
  return costo;
}
