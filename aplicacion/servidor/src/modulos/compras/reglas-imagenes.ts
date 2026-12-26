import { ErrorHttp } from '../../infraestructura/errores-http.js';
import type { ProcesadorImagenes } from '../../configuracion/configuracion.js';

export const MAXIMO_BYTES_ADJUNTO = 10 * 1024 * 1024;
export const MAXIMO_LADO_ADJUNTO = 8192;
export const MAXIMO_PIXELES_ADJUNTO = 40_000_000;
export const TIPOS_ADJUNTO = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const LIMITE_MEMORIA_IMAGEMAGICK_MB = 256;
export const LIMITE_MAPA_IMAGEMAGICK_MB = 512;
export const LIMITE_DISCO_IMAGEMAGICK_MB = 256;

export type FormatoAdjunto = 'jpeg' | 'png' | 'webp';

export type ImagenProcesada = {
  contenido: Buffer;
  formato: FormatoAdjunto;
  bytes: number;
  huella: Buffer;
  huellaHex: string;
};

export type MetadatosImagen = {
  formato: string;
  ancho: number;
  alto: number;
  paginas: number;
};

export type RelojProcesamiento = {
  restanteMs: () => number;
};

export type MotorImagenes = {
  nombre: ProcesadorImagenes;
  inspeccionar: (contenido: Buffer, formatoDeclarado: FormatoAdjunto, reloj: RelojProcesamiento) => Promise<MetadatosImagen>;
  transformar: (contenido: Buffer, formato: FormatoAdjunto, reloj: RelojProcesamiento) => Promise<Buffer>;
};

export class ErrorProcesamientoImagen extends Error {
  constructor(readonly statusCode: 400 | 413 | 503, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorProcesamientoImagen';
  }
}

const formatoPorTipo: Record<string, FormatoAdjunto> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const formatoHabilitado = new Set<FormatoAdjunto>(['jpeg', 'png', 'webp']);

export function normalizarTipoDeclarado(valor: unknown): FormatoAdjunto {
  if (typeof valor !== 'string') throw new ErrorHttp(415);
  const tipo = valor.split(';', 1)[0].trim().toLowerCase();
  const formato = formatoPorTipo[tipo];
  if (!formato) throw new ErrorHttp(415);
  return formato;
}

export function validarMetadatos(metadatos: MetadatosImagen, formatoDeclarado: FormatoAdjunto): FormatoAdjunto {
  if (typeof metadatos.formato !== 'string' || !formatoHabilitado.has(metadatos.formato as FormatoAdjunto)) {
    throw new ErrorHttp(415);
  }
  const formato = metadatos.formato as FormatoAdjunto;
  if (formato !== formatoDeclarado) throw new ErrorHttp(400);
  if (!Number.isInteger(metadatos.paginas) || metadatos.paginas !== 1) throw new ErrorHttp(400);
  const ancho = metadatos.ancho;
  const alto = metadatos.alto;
  if (!Number.isInteger(ancho) || !Number.isInteger(alto) || ancho < 1 || alto < 1
    || ancho > MAXIMO_LADO_ADJUNTO || alto > MAXIMO_LADO_ADJUNTO
    || ancho * alto > MAXIMO_PIXELES_ADJUNTO) {
    throw new ErrorHttp(400);
  }
  return formato;
}
