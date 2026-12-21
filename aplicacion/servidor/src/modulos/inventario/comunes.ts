import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';

export function positivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

export function marcas(cantidad: number) {
  return Array.from({ length: cantidad }, () => 'CAST(? AS UNSIGNED)').join(', ');
}

export function compararIdentificadores(a: string, b: string) {
  const primero = BigInt(a);
  const segundo = BigInt(b);
  return primero < segundo ? -1 : primero > segundo ? 1 : 0;
}

export function esDuplicado(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY');
}

export function esFueraDeRango(error: unknown) {
  return Boolean(error && typeof error === 'object'
    && (('code' in error && error.code === 'ER_WARN_DATA_OUT_OF_RANGE')
      || ('errno' in error && error.errno === 1264)));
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

export function leerResultadoId(resultado: string | null, campo: string) {
  if (!resultado) return null;
  try {
    const datos = JSON.parse(resultado);
    return esIdPersistente(datos?.[campo]) ? datos[campo] as string : null;
  } catch {
    return null;
  }
}
