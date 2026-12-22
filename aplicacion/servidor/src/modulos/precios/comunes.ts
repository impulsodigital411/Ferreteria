import { MAXIMO_DECIMAL, formatearDecimal, formatearDecimalConSigno, leerDecimal, leerDecimalConSigno } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';

export type AmbitoPrecio = 'general' | 'sucursal';

export const MAXIMO_VERSION = 18_446_744_073_709_551_615n;

export type FilaPrecioGuardado = {
  precio: string | null;
  margenObjetivo: string | null;
  version: string;
  actualizadoEn: string;
};

export type FilaDetallePrecio = {
  varianteId: string;
  codigoInterno: string;
  nombre: string;
  varianteActiva: number;
  productoId: string;
  productoNombre: string;
  productoActivo: number;
  categoriaId: string;
  categoriaNombre: string;
  marcaId: string | null;
  marcaNombre: string | null;
  generalPrecio: string | null;
  generalMargen: string | null;
  generalVersion: string | null;
  generalActualizadoEn: string | null;
  sucursalPrecio: string | null;
  sucursalMargen: string | null;
  sucursalVersion: string | null;
  sucursalActualizadoEn: string | null;
};

export function positivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

export function esDuplicado(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY');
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

export function leerVersion(valor: unknown, permitirCero: boolean) {
  if (typeof valor !== 'string' || !/^(0|[1-9][0-9]{0,19})$/.test(valor)) throw new ErrorHttp(400);
  const version = BigInt(valor);
  if (version > MAXIMO_VERSION || (!permitirCero && version === 0n)) throw new ErrorHttp(400);
  return version;
}

export function leerPrecioOpcional(valor: unknown) {
  return valor === null ? null : leerDecimal(valor, 4, false);
}

export function leerPrecioRequerido(valor: unknown) {
  if (valor === null) throw new ErrorHttp(400);
  return leerDecimal(valor, 4, false);
}

export function leerMargenOpcional(valor: unknown) {
  if (valor === null) return null;
  const margen = leerDecimal(valor, 4, true);
  if (margen >= 1_000_000n) throw new ErrorHttp(400);
  return margen;
}

export function leerPrecioGuardado(valor: string | null) {
  return valor === null ? null : leerDecimal(valor, 4, true);
}

export function leerMargenGuardado(valor: string | null) {
  return valor === null ? null : leerDecimal(valor, 4, true);
}

export function formatearPrecio(valor: bigint | null) {
  return valor === null ? null : formatearDecimal(valor, 4);
}

export function formatearMargen(valor: bigint | null) {
  return valor === null ? null : formatearDecimal(valor, 4);
}

export function leerPorcentajeAjuste(valor: unknown) {
  const porcentaje = leerDecimalConSigno(valor, 4, false);
  if (porcentaje <= -1_000_000n) throw new ErrorHttp(400);
  return porcentaje;
}

export function formatearPorcentaje(valor: bigint) {
  return formatearDecimalConSigno(valor, 4);
}

export function aplicarPorcentaje(precio: bigint, porcentaje: bigint) {
  const factor = 1_000_000n + porcentaje;
  if (factor <= 0n) throw new ErrorHttp(400);
  const resultado = (precio * factor + 500_000n) / 1_000_000n;
  if (resultado <= 0n || resultado > MAXIMO_DECIMAL) throw new ErrorHttp(400);
  return resultado;
}

export function calcularPrecioSugerido(costo: bigint, margen: bigint) {
  if (costo <= 0n || margen < 0n || margen >= 1_000_000n) throw new ErrorHttp(409);
  const denominador = 1_000_000n - margen;
  const centavos = (costo * 10_000n + denominador - 1n) / denominador;
  const resultado = centavos * 100n;
  if (resultado <= 0n || resultado > MAXIMO_DECIMAL) throw new ErrorHttp(400);
  return resultado;
}

export function detallePrecioAuditoria(
  varianteId: string, sucursalId: string | null, version: bigint,
  precioAnterior: bigint | null, precioNuevo: bigint | null,
  margenAnterior: bigint | null, margenNuevo: bigint | null,
) {
  return {
    varianteId,
    sucursalId,
    version: version.toString(),
    precioAnterior: formatearPrecio(precioAnterior),
    precioNuevo: formatearPrecio(precioNuevo),
    margenAnterior: formatearMargen(margenAnterior),
    margenNuevo: formatearMargen(margenNuevo),
  };
}

export function presentarDetallePrecio(fila: FilaDetallePrecio, sucursalId: string) {
  const generalPrecio = leerPrecioGuardado(fila.generalPrecio);
  const generalMargen = leerMargenGuardado(fila.generalMargen);
  const sucursalPrecio = leerPrecioGuardado(fila.sucursalPrecio);
  const sucursalMargen = leerMargenGuardado(fila.sucursalMargen);
  const precioEfectivo = sucursalPrecio ?? generalPrecio;
  const margenEfectivo = sucursalMargen ?? generalMargen;
  return {
    varianteId: fila.varianteId,
    codigoInterno: fila.codigoInterno,
    nombre: fila.nombre,
    activo: Number(fila.varianteActiva) === 1 && Number(fila.productoActivo) === 1,
    producto: { id: fila.productoId, nombre: fila.productoNombre, activo: Number(fila.productoActivo) === 1 },
    categoria: { id: fila.categoriaId, nombre: fila.categoriaNombre },
    marca: fila.marcaId === null ? null : { id: fila.marcaId, nombre: fila.marcaNombre },
    general: {
      precio: formatearPrecio(generalPrecio),
      margenObjetivo: formatearMargen(generalMargen),
      version: fila.generalVersion ?? '0',
      actualizadoEn: fila.generalActualizadoEn,
    },
    sucursal: {
      id: sucursalId,
      precio: formatearPrecio(sucursalPrecio),
      margenObjetivo: formatearMargen(sucursalMargen),
      version: fila.sucursalVersion ?? '0',
      actualizadoEn: fila.sucursalActualizadoEn,
      tieneExcepcion: sucursalPrecio !== null,
    },
    efectivo: {
      precio: formatearPrecio(precioEfectivo),
      margenObjetivo: formatearMargen(margenEfectivo),
      origenPrecio: sucursalPrecio !== null ? 'sucursal' : generalPrecio !== null ? 'general' : null,
      origenMargen: sucursalMargen !== null ? 'sucursal' : generalMargen !== null ? 'general' : null,
    },
  };
}
