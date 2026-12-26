import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import {
  MAXIMO_BYTES_ADJUNTO,
  MAXIMO_LADO_ADJUNTO,
  MAXIMO_PIXELES_ADJUNTO,
  TIPOS_ADJUNTO,
  procesarAdjunto,
  verificarProcesadorImagenes,
  type FormatoAdjunto,
  type ImagenProcesada,
} from './procesamiento-imagenes.js';

export {
  MAXIMO_BYTES_ADJUNTO,
  MAXIMO_LADO_ADJUNTO,
  MAXIMO_PIXELES_ADJUNTO,
  TIPOS_ADJUNTO,
  procesarAdjunto,
  verificarProcesadorImagenes,
};
export type { FormatoAdjunto, ImagenProcesada };

const tipoPorFormato: Record<FormatoAdjunto, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
const extensionPorFormato: Record<FormatoAdjunto, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' };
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
