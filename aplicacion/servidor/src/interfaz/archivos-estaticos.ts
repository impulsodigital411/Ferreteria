import type { FastifyInstance, FastifyReply } from 'fastify';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { ErrorHttp } from '../infraestructura/errores-http.js';

const CACHE_INDICE = 'no-store';
const CACHE_ASSETS = 'public, max-age=31536000, immutable';
const CACHE_REVALIDAR = 'no-cache';

const tiposPorExtension: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function estaDentro(directorio: string, ruta: string): boolean {
  const relativa = relative(directorio, ruta);
  return relativa === '' || (!relativa.startsWith(`..${sep}`) && relativa !== '..' && !isAbsolute(relativa));
}

function esRutaApi(ruta: string): boolean {
  return ruta === '/api' || ruta.startsWith('/api/');
}

function esArchivoDeAsset(ruta: string): boolean {
  return ruta === '/assets' || ruta.startsWith('/assets/');
}

function tipoMime(ruta: string): string {
  return tiposPorExtension[extname(ruta).toLowerCase()] ?? 'application/octet-stream';
}

function cacheDeArchivo(ruta: string): string {
  if (ruta === '/' || ruta.endsWith('.html')) return CACHE_INDICE;
  if (esArchivoDeAsset(ruta)) return CACHE_ASSETS;
  return CACHE_REVALIDAR;
}

function decodificarRuta(url: string): string {
  const fin = url.search(/[?#]/);
  const crudo = fin === -1 ? url : url.slice(0, fin);
  if (!crudo.startsWith('/') || crudo.startsWith('//')) throw new ErrorHttp(404);

  let ruta: string;
  try {
    ruta = decodeURIComponent(crudo);
  } catch {
    throw new ErrorHttp(404);
  }

  if (ruta.includes('\0') || ruta.includes('\\') || ruta.startsWith('//')) throw new ErrorHttp(404);
  for (const segmento of ruta.split('/').slice(1)) {
    if (segmento.startsWith('.') || segmento.includes(':')) throw new ErrorHttp(404);
  }
  return ruta;
}

async function resolverArchivo(raiz: string, ruta: string): Promise<string | null> {
  const candidato = resolve(raiz, `.${ruta}`);
  if (!estaDentro(raiz, candidato)) return null;

  try {
    const real = await realpath(candidato);
    if (!estaDentro(raiz, real)) return null;
    return (await stat(real)).isFile() ? real : null;
  } catch (error) {
    const codigo = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (codigo === 'ENOENT' || codigo === 'ENOTDIR') return null;
    throw error;
  }
}

function enviarArchivo(
  respuesta: FastifyReply,
  archivo: string,
  cache: string,
  tamano: number,
  esHead: boolean,
) {
  respuesta.header('content-type', tipoMime(archivo));
  respuesta.header('content-length', String(tamano));
  respuesta.header('cache-control', cache);
  respuesta.header('x-content-type-options', 'nosniff');
  if (esHead) return respuesta.code(200).send();
  return respuesta.code(200).send(createReadStream(archivo));
}

export async function registrarInterfazEstatica(servidor: FastifyInstance, directorio: string): Promise<void> {
  let raiz: string;
  let indice: { ruta: string; tamano: number };
  try {
    raiz = await realpath(directorio);
    if (!(await stat(raiz)).isDirectory()) throw new Error();
    const rutaIndice = await realpath(resolve(raiz, 'index.html'));
    if (!estaDentro(raiz, rutaIndice)) throw new Error();
    const informacionIndice = await stat(rutaIndice);
    if (!informacionIndice.isFile()) throw new Error();
    indice = { ruta: rutaIndice, tamano: informacionIndice.size };
  } catch {
    throw new Error('Directorio de interfaz inválido');
  }

  servidor.get('/*', async (solicitud, respuesta) => {
    const ruta = decodificarRuta(solicitud.raw.url ?? '/');
    if (esRutaApi(ruta)) throw new ErrorHttp(404);

    const esHead = solicitud.method === 'HEAD';
    const archivo = await resolverArchivo(raiz, ruta);
    if (archivo) {
      const informacion = await stat(archivo);
      return enviarArchivo(respuesta, archivo, cacheDeArchivo(ruta), informacion.size, esHead);
    }

    if (esArchivoDeAsset(ruta) || extname(ruta) !== '') throw new ErrorHttp(404);
    return enviarArchivo(respuesta, indice.ruta, CACHE_INDICE, indice.tamano, esHead);
  });
}
