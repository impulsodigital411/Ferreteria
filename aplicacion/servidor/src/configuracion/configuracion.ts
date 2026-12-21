import 'dotenv/config';
import { readFileSync } from 'node:fs';

export const NOMBRE_BASE_DATOS = 'ferreteria_mya';

const clavesBaseDatos = new Set([
  'FERRETERIA_DB_HOST',
  'FERRETERIA_DB_PORT',
  'FERRETERIA_DB_NAME',
  'FERRETERIA_DB_USER',
  'FERRETERIA_DB_PASS',
]);

export type ConfiguracionBaseDatos = {
  host: string;
  puerto: number;
  usuario: string;
  contrasena: string;
  limiteConexiones: number;
  tiempoConexionMs: number;
  tiempoEsperaMs: number;
  tiempoConsultaMs: number;
  tiempoSocketMs: number;
};

export type ConfiguracionServidor = {
  puerto: number;
  host: string;
  origenInterfaz: string;
  version: string;
  commit: string;
  baseDatos: ConfiguracionBaseDatos | null;
  acceso: ConfiguracionAcceso;
};

export type ConfiguracionAcceso = {
  duracionMaximaMinutos: number;
  inactividadMinutos: number;
  cookieSegura: boolean;
};

function leerConfiguracionLocal(archivo: string | URL): NodeJS.ProcessEnv | null {
  let contenido: string;
  try {
    contenido = readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return null;
  }

  const valores: NodeJS.ProcessEnv = {};
  for (const linea of contenido.split(/\r?\n/)) {
    if (linea.trim() === '' || linea.trimStart().startsWith('#')) continue;

    const separador = linea.indexOf('=');
    const clave = linea.slice(0, separador).trim();
    if (separador < 0 || !clavesBaseDatos.has(clave) || Object.hasOwn(valores, clave)) return null;

    // El puente PHP también conserva el valor literal después del primer igual.
    valores[clave] = linea.slice(separador + 1);
  }

  return valores;
}

function leerEnteroPositivo(valor: string, maximo = 2_147_483_647): number {
  const numero = Number(valor);
  return /^\d+$/.test(valor.trim()) && Number.isInteger(numero) && numero >= 1 && numero <= maximo
    ? numero
    : 0;
}

function cargarBaseDatos(entorno: NodeJS.ProcessEnv, archivoLocal: string | URL): ConfiguracionBaseDatos | null {
  const usarEntorno = entorno.FERRETERIA_DB_USER !== undefined || entorno.FERRETERIA_DB_PASS !== undefined;
  const valores = usarEntorno ? entorno : leerConfiguracionLocal(archivoLocal);
  if (!valores) return null;

  const host = (valores.FERRETERIA_DB_HOST ?? '127.0.0.1').trim();
  const usuario = valores.FERRETERIA_DB_USER?.trim();
  const contrasena = valores.FERRETERIA_DB_PASS;
  const base = (valores.FERRETERIA_DB_NAME ?? NOMBRE_BASE_DATOS).trim();
  const puerto = leerEnteroPositivo(valores.FERRETERIA_DB_PORT ?? (usarEntorno ? '3306' : '3307'), 65535);
  const limiteConexiones = leerEnteroPositivo(entorno.FERRETERIA_DB_POOL_MAX ?? '4');
  const tiempoConexionMs = leerEnteroPositivo(entorno.FERRETERIA_DB_TIMEOUT_CONEXION_MS ?? '2000');
  const tiempoEsperaMs = leerEnteroPositivo(entorno.FERRETERIA_DB_TIMEOUT_ESPERA_MS ?? '3000');
  const tiempoConsultaMs = leerEnteroPositivo(entorno.FERRETERIA_DB_TIMEOUT_CONSULTA_MS ?? '2000');
  const tiempoSocketMs = leerEnteroPositivo(entorno.FERRETERIA_DB_TIMEOUT_SOCKET_MS ?? '5000');

  if (!usuario || usuario.toLowerCase() === 'root' || !contrasena || base !== NOMBRE_BASE_DATOS
    || !host || /[;\x00-\x20]/.test(host) || !puerto || !limiteConexiones || !tiempoConexionMs
    || !tiempoEsperaMs || !tiempoConsultaMs || !tiempoSocketMs) {
    return null;
  }

  return { host, puerto, usuario, contrasena, limiteConexiones, tiempoConexionMs, tiempoEsperaMs, tiempoConsultaMs, tiempoSocketMs };
}

function leerVersion(archivo: string | URL): string {
  try {
    return readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '').trim();
  } catch {
    return '0.0.00';
  }
}

export function cargarConfiguracion(
  entorno: NodeJS.ProcessEnv = process.env,
  archivoLocal: string | URL = new URL('../../../../.env.local', import.meta.url),
  archivoVersion: string | URL = new URL('../../../../VERSION', import.meta.url),
): ConfiguracionServidor {
  const puertoTexto = entorno.PUERTO_SERVIDOR ?? '3001';
  const puerto = Number(puertoTexto);
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error('PUERTO_SERVIDOR inválido');
  }

  const origenInterfaz = entorno.ORIGEN_INTERFAZ ?? 'http://127.0.0.1:5173';
  const origen = URL.canParse(origenInterfaz) ? new URL(origenInterfaz) : null;
  if (!origen || !['http:', 'https:'].includes(origen.protocol) || origen.origin !== origenInterfaz) {
    throw new Error('ORIGEN_INTERFAZ debe ser un origen HTTP o HTTPS');
  }

  const duracionMaximaMinutos = leerEnteroPositivo(entorno.ACCESO_DURACION_MAXIMA_MINUTOS ?? '720', 720);
  const inactividadMinutos = leerEnteroPositivo(entorno.ACCESO_INACTIVIDAD_MINUTOS ?? '30', 30);
  const cookieSegura = entorno.ACCESO_COOKIE_SEGURA ?? 'false';
  if (!duracionMaximaMinutos || !inactividadMinutos || !['true', 'false'].includes(cookieSegura)) {
    throw new Error('Configuración de sesiones inválida');
  }

  return {
    puerto,
    host: entorno.HOST_SERVIDOR ?? '127.0.0.1',
    origenInterfaz,
    version: (entorno.FERRETERIA_VERSION ?? leerVersion(archivoVersion)).trim() || '0.0.00',
    commit: (entorno.FERRETERIA_COMMIT ?? '').trim().slice(0, 7),
    baseDatos: cargarBaseDatos(entorno, archivoLocal),
    acceso: { duracionMaximaMinutos, inactividadMinutos, cookieSegura: cookieSegura === 'true' || origen.protocol === 'https:' },
  };
}
