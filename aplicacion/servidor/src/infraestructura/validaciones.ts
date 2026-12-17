import { ErrorHttp } from './errores-http.js';
import { esIdPersistente } from './identificadores.js';

export function campos(valor: unknown, permitidos: readonly string[]) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)
    || Object.keys(valor).some(campo => !permitidos.includes(campo))) throw new ErrorHttp(400);
  return valor as Record<string, unknown>;
}

export function texto(valor: unknown, maximo: number, literal = false) {
  if (typeof valor !== 'string') throw new ErrorHttp(400);
  const contenido = literal ? valor : valor.trim();
  if (!contenido || [...contenido].length > maximo || contenido.includes('\0')) throw new ErrorHttp(400);
  return contenido;
}

export function codigo(valor: unknown, maximo: number) {
  const resultado = texto(valor, maximo);
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(resultado)) throw new ErrorHttp(400);
  return resultado;
}

export function identificador(valor: unknown) {
  if (!esIdPersistente(valor)) throw new ErrorHttp(400);
  return valor;
}

export function booleano(valor: unknown) {
  if (typeof valor !== 'boolean') throw new ErrorHttp(400);
  return valor;
}

function entero(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

export function filtrosListado(consulta: unknown, filtros: readonly string[] = []) {
  const parametros = campos(consulta, ['busqueda', 'activo', 'pagina', 'limite', ...filtros]);
  const limite = parametros.limite === undefined ? 20 : entero(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : entero(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const busqueda = parametros.busqueda === undefined ? null : texto(parametros.busqueda, 120);
  if (parametros.activo !== undefined && parametros.activo !== 'true' && parametros.activo !== 'false') throw new ErrorHttp(400);
  const activo = parametros.activo === undefined ? null : Number(parametros.activo === 'true');
  return { parametros, pagina, limite, desde: (pagina - 1) * limite, busqueda, activo };
}

export function propagarDuplicado(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY') throw new ErrorHttp(409);
  throw error;
}
