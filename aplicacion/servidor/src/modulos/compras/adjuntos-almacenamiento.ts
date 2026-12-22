import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type Metadata } from 'sharp';
import { ErrorHttp } from '../../infraestructura/errores-http.js';

export const MAXIMO_BYTES_ADJUNTO = 10 * 1024 * 1024;
export const MAXIMO_LADO_ADJUNTO = 8192;
export const MAXIMO_PIXELES_ADJUNTO = 40_000_000;
export const TIPOS_ADJUNTO = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type FormatoAdjunto = 'jpeg' | 'png' | 'webp';
export type ImagenProcesada = {
  contenido: Buffer;
  formato: FormatoAdjunto;
  bytes: number;
  huella: Buffer;
  huellaHex: string;
};

const formatoPorTipo: Record<string, FormatoAdjunto> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const tipoPorFormato: Record<FormatoAdjunto, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
const extensionPorFormato: Record<FormatoAdjunto, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' };
const formatoHabilitado = new Set<FormatoAdjunto>(['jpeg', 'png', 'webp']);
const patronClave = /^[A-Za-z0-9_-]{32}$/;

export function tipoDeAdjunto(formato: FormatoAdjunto) {
  return tipoPorFormato[formato];
}

export function extensionDeAdjunto(formato: FormatoAdjunto) {
  return extensionPorFormato[formato];
}

export function generarClaveAdjunto() {
  return randomBytes(24).toString('base64url');
}

function normalizarTipoDeclarado(valor: unknown) {
  if (typeof valor !== 'string') throw new ErrorHttp(415);
  const tipo = valor.split(';', 1)[0].trim().toLowerCase();
  const formato = formatoPorTipo[tipo];
  if (!formato) throw new ErrorHttp(415);
  return formato;
}

function validarMetadatos(metadatos: Metadata, formatoDeclarado: FormatoAdjunto): FormatoAdjunto {
  if (typeof metadatos.format !== 'string' || !formatoHabilitado.has(metadatos.format as FormatoAdjunto)) {
    throw new ErrorHttp(415);
  }
  const formato = metadatos.format as FormatoAdjunto;
  if (formato !== formatoDeclarado) throw new ErrorHttp(400);
  if ((metadatos.pages ?? 1) > 1) throw new ErrorHttp(400);
  const ancho = metadatos.width;
  const alto = metadatos.height;
  if (!ancho || !alto || ancho < 1 || alto < 1 || ancho > MAXIMO_LADO_ADJUNTO || alto > MAXIMO_LADO_ADJUNTO
    || ancho * alto > MAXIMO_PIXELES_ADJUNTO) {
    throw new ErrorHttp(400);
  }
  return formato;
}

function transformarImagen(contenido: Buffer, formato: FormatoAdjunto) {
  const rotada = sharp(contenido, {
    failOn: 'warning',
    limitInputPixels: MAXIMO_PIXELES_ADJUNTO,
    animated: false,
    sequentialRead: true,
  }).rotate();
  if (formato === 'jpeg') {
    return rotada.flatten({ background: '#ffffff' }).jpeg({
      quality: 80,
      mozjpeg: true,
      progressive: true,
      chromaSubsampling: '4:2:0',
    });
  }
  if (formato === 'png') {
    return rotada.png({ compressionLevel: 9, adaptiveFiltering: true });
  }
  return rotada.webp({ quality: 80, alphaQuality: 80, effort: 4, smartSubsample: true });
}

export async function procesarAdjunto(contenido: Buffer, tipoDeclarado: unknown): Promise<ImagenProcesada> {
  const formatoDeclarado = normalizarTipoDeclarado(tipoDeclarado);
  if (!Buffer.isBuffer(contenido) || contenido.length === 0) throw new ErrorHttp(400);
  if (contenido.length > MAXIMO_BYTES_ADJUNTO) throw new ErrorHttp(413);

  let formato: FormatoAdjunto;
  try {
    const metadatos = await sharp(contenido, {
      failOn: 'warning',
      limitInputPixels: MAXIMO_PIXELES_ADJUNTO,
      animated: false,
      sequentialRead: true,
    }).metadata();
    formato = validarMetadatos(metadatos, formatoDeclarado);
  } catch (error) {
    if (error instanceof ErrorHttp) throw error;
    throw new ErrorHttp(400);
  }

  let salida: Buffer;
  try {
    const resultado = await transformarImagen(contenido, formato).toBuffer({ resolveWithObject: true });
    salida = resultado.data;
  } catch {
    throw new ErrorHttp(400);
  }
  if (salida.length === 0) throw new ErrorHttp(400);
  if (salida.length > MAXIMO_BYTES_ADJUNTO) throw new ErrorHttp(413);

  const huella = createHash('sha256').update(salida).digest();
  return {
    contenido: salida,
    formato,
    bytes: salida.length,
    huella,
    huellaHex: huella.toString('hex'),
  };
}

function rutaSegura(directorio: string, clave: string) {
  if (!patronClave.test(clave)) throw new Error('Clave de almacenamiento inválida');
  return join(directorio, clave);
}

export async function guardarAdjuntoAlmacenado(directorio: string, clave: string, contenido: Buffer) {
  const destino = rutaSegura(directorio, clave);
  await mkdir(directorio, { recursive: true, mode: 0o700 });
  const temporal = join(directorio, `.temporal-${randomUUID()}`);
  try {
    const archivo = await open(temporal, 'wx', 0o600);
    try {
      await archivo.writeFile(contenido);
      await archivo.sync();
    } finally {
      await archivo.close();
    }
    await rename(temporal, destino);
  } catch (error) {
    await unlink(temporal).catch(() => undefined);
    throw error;
  }
}

export async function leerAdjuntoAlmacenado(directorio: string, clave: string) {
  return readFile(rutaSegura(directorio, clave));
}

export async function eliminarAdjuntoAlmacenado(directorio: string, clave: string) {
  await unlink(rutaSegura(directorio, clave)).catch((error: unknown) => {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error;
  });
}
