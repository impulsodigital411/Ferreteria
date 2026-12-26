import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  cargarConfiguracionProcesamientoImagenes,
  type ProcesadorImagenes,
} from '../../configuracion/configuracion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { MUESTRAS_IMAGENES } from './muestras-imagenes.js';
import { crearMotorImagemagick } from './procesador-imagemagick.js';
import { crearMotorSharp } from './procesador-sharp.js';
import {
  ErrorProcesamientoImagen,
  MAXIMO_BYTES_ADJUNTO,
  normalizarTipoDeclarado,
  validarMetadatos,
  type FormatoAdjunto,
  type ImagenProcesada,
  type MotorImagenes,
  type RelojProcesamiento,
} from './reglas-imagenes.js';

export * from './reglas-imagenes.js';

export type OpcionesProcesamientoAdjunto = {
  procesador?: ProcesadorImagenes;
  tiempoMaximoMs?: number;
  entorno?: NodeJS.ProcessEnv;
};

type ConfiguracionEfectiva = {
  procesador: ProcesadorImagenes;
  tiempoMaximoMs: number;
  entorno: NodeJS.ProcessEnv;
};

let colaProcesamiento: Promise<void> = Promise.resolve();

async function ejecutarEnCola<T>(tarea: () => Promise<T>): Promise<T> {
  const anterior = colaProcesamiento;
  let liberar!: () => void;
  colaProcesamiento = new Promise<void>((resolver) => {
    liberar = resolver;
  });
  await anterior;
  try {
    return await tarea();
  } finally {
    liberar();
  }
}

function resolverConfiguracion(opciones: OpcionesProcesamientoAdjunto): ConfiguracionEfectiva {
  const entorno = opciones.entorno ?? process.env;
  const configurada = cargarConfiguracionProcesamientoImagenes(entorno);
  const procesador = opciones.procesador ?? configurada.procesador;
  const tiempoMaximoMs = opciones.tiempoMaximoMs ?? configurada.tiempoMaximoMs;
  if (!Number.isInteger(tiempoMaximoMs) || tiempoMaximoMs < 1 || tiempoMaximoMs > 60_000) {
    throw new Error('El tiempo máximo de procesamiento de imágenes debe estar entre 1 y 60000 ms');
  }
  return { procesador, tiempoMaximoMs, entorno };
}

function crearMotor(procesador: ProcesadorImagenes, entorno: NodeJS.ProcessEnv): MotorImagenes {
  return procesador === 'sharp' ? crearMotorSharp() : crearMotorImagemagick(entorno);
}

function ejecutarConTiempo<T>(operacion: () => Promise<T>, reloj: RelojProcesamiento): Promise<T> {
  const restante = Math.floor(reloj.restanteMs());
  if (restante <= 0) {
    return Promise.reject(new ErrorProcesamientoImagen(503, 'Tiempo máximo de procesamiento de imagen excedido'));
  }
  let temporizador: NodeJS.Timeout | undefined;
  const promesa = Promise.resolve().then(operacion);
  return Promise.race([
    promesa,
    new Promise<never>((_resolver, rechazar) => {
      temporizador = setTimeout(() => {
        rechazar(new ErrorProcesamientoImagen(503, 'Tiempo máximo de procesamiento de imagen excedido'));
      }, restante);
      temporizador.unref?.();
    }),
  ]).finally(() => {
    if (temporizador) clearTimeout(temporizador);
  });
}

async function procesarConMotor(
  motor: MotorImagenes,
  contenido: Buffer,
  tipoDeclarado: unknown,
  tiempoMaximoMs: number,
): Promise<ImagenProcesada> {
  const formatoDeclarado = normalizarTipoDeclarado(tipoDeclarado);
  if (!Buffer.isBuffer(contenido) || contenido.length === 0) throw new ErrorHttp(400);
  if (contenido.length > MAXIMO_BYTES_ADJUNTO) throw new ErrorHttp(413);

  const fechaLimite = Date.now() + tiempoMaximoMs;
  const reloj: RelojProcesamiento = { restanteMs: () => fechaLimite - Date.now() };

  let metadatos;
  metadatos = await ejecutarConTiempo(() => motor.inspeccionar(contenido, formatoDeclarado, reloj), reloj);
  const formato = validarMetadatos(metadatos, formatoDeclarado);

  let salida: Buffer;
  salida = await ejecutarConTiempo(() => motor.transformar(contenido, formato, reloj), reloj);
  if (!Buffer.isBuffer(salida) || salida.length === 0) throw new ErrorHttp(400);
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

function aErrorHttp(error: unknown): ErrorHttp {
  if (error instanceof ErrorHttp) return error;
  if (error instanceof ErrorProcesamientoImagen) return new ErrorHttp(error.statusCode);
  return new ErrorHttp(400);
}

export async function procesarAdjunto(
  contenido: Buffer,
  tipoDeclarado: unknown,
  opciones: OpcionesProcesamientoAdjunto = {},
): Promise<ImagenProcesada> {
  const configuracion = resolverConfiguracion(opciones);
  const motor = crearMotor(configuracion.procesador, configuracion.entorno);
  try {
    return await ejecutarEnCola(() =>
      procesarConMotor(motor, contenido, tipoDeclarado, configuracion.tiempoMaximoMs));
  } catch (error) {
    throw aErrorHttp(error);
  }
}

function comprobarCpuSharp(): void {
  if (process.platform !== 'linux' || process.arch !== 'x64') return;
  let cpuinfo: string;
  try {
    cpuinfo = readFileSync('/proc/cpuinfo', 'utf8');
  } catch {
    return;
  }
  const lineasFlags = cpuinfo.split(/\r?\n/).filter((linea) => /^flags\s*:/.test(linea));
  if (lineasFlags.length === 0) return;
  const faltaSse41 = lineasFlags.some((linea) => {
    const marcas = linea.slice(linea.indexOf(':') + 1).trim().split(/\s+/);
    return !marcas.includes('sse4_1');
  });
  if (faltaSse41) {
    throw new ErrorProcesamientoImagen(
      503,
      'El procesador no declara SSE4.1 y sharp puede provocar SIGILL; usar FERRETERIA_PROCESADOR_IMAGENES=imagemagick',
    );
  }
}

function detalleErrorPreflight(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'error desconocido durante la comprobación';
}

export async function verificarProcesadorImagenes(
  entorno: NodeJS.ProcessEnv = process.env,
): Promise<{ procesador: ProcesadorImagenes; tiempoMaximoMs: number }> {
  const configuracion = cargarConfiguracionProcesamientoImagenes(entorno);
  if (configuracion.procesador === 'sharp') comprobarCpuSharp();
  const motor = crearMotor(configuracion.procesador, entorno);

  for (const muestra of MUESTRAS_IMAGENES) {
    try {
      const procesada = await ejecutarEnCola(() =>
        procesarConMotor(motor, muestra.contenido, muestra.tipo, configuracion.tiempoMaximoMs));
      if (procesada.formato !== muestra.formato || procesada.contenido.length === 0) {
        throw new ErrorProcesamientoImagen(400, `La muestra ${muestra.tipo} no conservó su formato`);
      }
    } catch (error) {
      if (error instanceof ErrorHttp) {
        const estado = error.statusCode === 413 ? 413 : error.statusCode >= 500 ? 503 : 400;
        throw new ErrorProcesamientoImagen(
          estado,
          `La muestra ${muestra.tipo} fue rechazada por el procesador: ${detalleErrorPreflight(error)}`,
        );
      }
      if (error instanceof ErrorProcesamientoImagen) throw error;
      throw new ErrorProcesamientoImagen(503, detalleErrorPreflight(error));
    }
  }

  return { procesador: configuracion.procesador, tiempoMaximoMs: configuracion.tiempoMaximoMs };
}
