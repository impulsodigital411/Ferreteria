import 'dotenv/config';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const NOMBRE_BASE_DATOS = 'ferreteria_mya';
const RAIZ_SERVIDOR = fileURLToPath(new URL('../../', import.meta.url));
const CARPETA_PUBLICA_INTERFAZ = resolve(RAIZ_SERVIDOR, '../interfaz');
const DIRECTORIO_ADJUNTOS_PREDETERMINADO = 'almacenamiento-privado/adjuntos-compra';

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

export type ConfiguracionAlmacenamientoAdjuntos = {
  directorio: string;
};

export type ConfiguracionInterfaz = {
  directorio: string | null;
};

export type ProcesadorImagenes = 'sharp' | 'imagemagick';

export type ConfiguracionProcesamientoImagenes = {
  procesador: ProcesadorImagenes;
  tiempoMaximoMs: number;
};

export type ConfiguracionServidor = {
  puerto: number;
  host: string;
  origenInterfaz: string;
  version: string;
  commit: string;
  baseDatos: ConfiguracionBaseDatos | null;
  acceso: ConfiguracionAcceso;
  almacenamientoAdjuntos: ConfiguracionAlmacenamientoAdjuntos;
  interfaz: ConfiguracionInterfaz;
  procesamientoImagenes: ConfiguracionProcesamientoImagenes;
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

function estaDentro(directorio: string, ruta: string): boolean {
  const relativa = relative(directorio, ruta);
  return relativa === '' || (!relativa.startsWith(`..${sep}`) && relativa !== '..' && !isAbsolute(relativa));
}

function cargarAlmacenamientoAdjuntos(entorno: NodeJS.ProcessEnv): ConfiguracionAlmacenamientoAdjuntos {
  const valor = (entorno.FERRETERIA_ADJUNTOS_DIR ?? DIRECTORIO_ADJUNTOS_PREDETERMINADO).trim();
  if (!valor || valor.includes('\0')) throw new Error('Directorio de adjuntos inválido');
  const directorio = isAbsolute(valor) ? resolve(valor) : resolve(RAIZ_SERVIDOR, valor);
  if (estaDentro(CARPETA_PUBLICA_INTERFAZ, directorio)) {
    throw new Error('El directorio de adjuntos debe estar fuera de la interfaz pública');
  }
  return { directorio };
}

function cargarInterfaz(entorno: NodeJS.ProcessEnv): ConfiguracionInterfaz {
  const valor = entorno.FERRETERIA_INTERFAZ_DIR;
  if (valor === undefined) return { directorio: null };

  const recortado = valor.trim();
  if (!recortado || recortado.includes('\0')) throw new Error('Directorio de interfaz inválido');

  const directorio = isAbsolute(recortado) ? resolve(recortado) : resolve(RAIZ_SERVIDOR, recortado);
  try {
    if (!statSync(directorio).isDirectory()) throw new Error();
    const indice = join(directorio, 'index.html');
    const raizReal = realpathSync(directorio);
    const indiceReal = realpathSync(indice);
    if (!statSync(indiceReal).isFile() || !estaDentro(raizReal, indiceReal)) throw new Error();
  } catch {
    throw new Error('Directorio de interfaz inválido');
  }

  return { directorio };
}

function leerVersion(archivo: string | URL): string {
  try {
    return readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '').trim();
  } catch {
    return '0.0.00';
  }
}

export function cargarConfiguracionProcesamientoImagenes(
  entorno: NodeJS.ProcessEnv = process.env,
): ConfiguracionProcesamientoImagenes {
  const valorProcesador = entorno.FERRETERIA_PROCESADOR_IMAGENES;
  const procesador = (valorProcesador ?? 'sharp').trim().toLowerCase();
  if (procesador !== 'sharp' && procesador !== 'imagemagick') {
    throw new Error('FERRETERIA_PROCESADOR_IMAGENES debe ser sharp o imagemagick');
  }

  const tiempoMaximoMs = leerEnteroPositivo(entorno.FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS ?? '20000', 60_000);
  if (!tiempoMaximoMs || tiempoMaximoMs < 100) {
    throw new Error('FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS debe estar entre 100 y 60000');
  }

  return { procesador, tiempoMaximoMs };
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

  const interfaz = cargarInterfaz(entorno);
  const almacenamientoAdjuntos = cargarAlmacenamientoAdjuntos(entorno);
  const procesamientoImagenes = cargarConfiguracionProcesamientoImagenes(entorno);
  if (interfaz.directorio && (estaDentro(interfaz.directorio, almacenamientoAdjuntos.directorio)
    || estaDentro(almacenamientoAdjuntos.directorio, interfaz.directorio))) {
    throw new Error('La interfaz pública y el almacenamiento de adjuntos no deben superponerse');
  }

  return {
    puerto,
    host: entorno.HOST_SERVIDOR ?? '127.0.0.1',
    origenInterfaz,
    version: (entorno.FERRETERIA_VERSION ?? leerVersion(archivoVersion)).trim() || '0.0.00',
    commit: (entorno.FERRETERIA_COMMIT ?? '').trim().slice(0, 7),
    baseDatos: cargarBaseDatos(entorno, archivoLocal),
    acceso: { duracionMaximaMinutos, inactividadMinutos, cookieSegura: cookieSegura === 'true' || origen.protocol === 'https:' },
    almacenamientoAdjuntos,
    interfaz,
    procesamientoImagenes,
  };
}
