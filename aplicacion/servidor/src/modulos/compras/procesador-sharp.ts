import {
  ErrorProcesamientoImagen,
  MAXIMO_PIXELES_ADJUNTO,
  type FormatoAdjunto,
  type MetadatosImagen,
  type MotorImagenes,
  type RelojProcesamiento,
} from './reglas-imagenes.js';

type Sharp = typeof import('sharp').default;

let sharpConfigurado = false;

function detalleError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.slice(0, 200);
  return 'error desconocido';
}

async function cargarSharp(): Promise<Sharp> {
  try {
    const modulo = await import('sharp');
    const sharp = modulo.default;
    if (!sharpConfigurado) {
      sharp.concurrency(1);
      sharp.cache(false);
      sharpConfigurado = true;
    }
    return sharp;
  } catch (error) {
    throw new ErrorProcesamientoImagen(503, `No se pudo cargar sharp: ${detalleError(error)}`);
  }
}

function opcionesEntrada() {
  return {
    failOn: 'warning' as const,
    limitInputPixels: MAXIMO_PIXELES_ADJUNTO,
    animated: false,
    sequentialRead: true,
  };
}

function normalizarErrorSharp(error: unknown): ErrorProcesamientoImagen {
  if (error instanceof ErrorProcesamientoImagen) return error;
  return new ErrorProcesamientoImagen(400, `sharp rechazó la imagen: ${detalleError(error)}`);
}

export function crearMotorSharp(): MotorImagenes {
  return {
    nombre: 'sharp',
    async inspeccionar(contenido: Buffer, _formatoDeclarado: FormatoAdjunto, _reloj: RelojProcesamiento): Promise<MetadatosImagen> {
      const sharp = await cargarSharp();
      try {
        const metadatos = await sharp(contenido, opcionesEntrada()).metadata();
        return {
          formato: typeof metadatos.format === 'string' ? metadatos.format : '',
          ancho: metadatos.width ?? 0,
          alto: metadatos.height ?? 0,
          paginas: metadatos.pages ?? 1,
        };
      } catch (error) {
        throw normalizarErrorSharp(error);
      }
    },
    async transformar(contenido: Buffer, formato: FormatoAdjunto, _reloj: RelojProcesamiento): Promise<Buffer> {
      const sharp = await cargarSharp();
      try {
        const rotada = sharp(contenido, opcionesEntrada()).rotate();
        if (formato === 'jpeg') {
          return await rotada.flatten({ background: '#ffffff' }).jpeg({
            quality: 80,
            mozjpeg: true,
            progressive: true,
            chromaSubsampling: '4:2:0',
          }).toBuffer();
        }
        if (formato === 'png') {
          return await rotada.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
        }
        return await rotada.webp({ quality: 80, alphaQuality: 80, effort: 4, smartSubsample: true }).toBuffer();
      } catch (error) {
        throw normalizarErrorSharp(error);
      }
    },
  };
}
