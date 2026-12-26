import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import {
  ErrorProcesamientoImagen,
  LIMITE_DISCO_IMAGEMAGICK_MB,
  LIMITE_MAPA_IMAGEMAGICK_MB,
  LIMITE_MEMORIA_IMAGEMAGICK_MB,
  MAXIMO_BYTES_ADJUNTO,
  MAXIMO_LADO_ADJUNTO,
  MAXIMO_PIXELES_ADJUNTO,
  type FormatoAdjunto,
  type MetadatosImagen,
  type MotorImagenes,
  type RelojProcesamiento,
} from './reglas-imagenes.js';

type VarianteImagemagick = {
  tipo: 'magick' | 'imagemagick-6';
  version: string;
};

type OpcionesEjecucion = {
  tiempoMaximoMs: number;
  maximoSalida: number;
  entorno: NodeJS.ProcessEnv;
};

let cacheDeteccion: { clave: string; promesa: Promise<VarianteImagemagick> } | null = null;

function limitarTexto(texto: string, maximo: number): string {
  return texto.replace(/\s+/g, ' ').trim().slice(0, maximo);
}

function primeraLinea(texto: string): string {
  return texto.split(/\r?\n/, 1)[0]?.trim().slice(0, 200) || 'ImageMagick';
}

function entornoEjecucion(entorno: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const temporal = entorno.TMPDIR || entorno.TMP || entorno.TEMP || tmpdir();
  const resultado: NodeJS.ProcessEnv = {
    PATH: entorno.PATH ?? '',
    LANG: 'C',
    LC_ALL: 'C',
    TMPDIR: temporal,
    TMP: temporal,
    TEMP: temporal,
    MAGICK_TEMPORARY_PATH: temporal,
    MAGICK_THREAD_LIMIT: '1',
    OMP_NUM_THREADS: '1',
  };
  for (const clave of ['SystemRoot', 'WINDIR'] as const) {
    const valor = entorno[clave];
    if (valor) resultado[clave] = valor;
  }
  return resultado;
}

function ejecutar(
  comando: string,
  argumentos: string[],
  entrada: Buffer,
  opciones: OpcionesEjecucion,
): Promise<Buffer> {
  const tiempoMaximoMs = Math.floor(opciones.tiempoMaximoMs);
  if (tiempoMaximoMs <= 0) {
    return Promise.reject(new ErrorProcesamientoImagen(503, 'Tiempo máximo de procesamiento de imagen excedido'));
  }

  return new Promise((resolve, reject) => {
    let proceso;
    try {
      proceso = spawn(comando, argumentos, {
        env: entornoEjecucion(opciones.entorno),
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (error) {
      reject(new ErrorProcesamientoImagen(503, `No se pudo ejecutar ImageMagick: ${limitarTexto(String(error), 200)}`));
      return;
    }

    const partesSalida: Buffer[] = [];
    let totalSalida = 0;
    let salidaExcedida = false;
    let tiempoExcedido = false;
    let errorStderr = '';
    let finalizado = false;

    const terminar = (accion: () => void) => {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(temporizador);
      accion();
    };

    const temporizador = setTimeout(() => {
      tiempoExcedido = true;
      try {
        proceso.kill('SIGKILL');
      } catch {
        // El proceso ya terminó; el evento close resolverá el resultado.
      }
    }, tiempoMaximoMs);
    temporizador.unref?.();

    proceso.on('error', (error) => {
      terminar(() => reject(new ErrorProcesamientoImagen(503, `No se pudo ejecutar ImageMagick: ${limitarTexto(error.message, 200)}`)));
    });
    proceso.stdout.on('data', (bloque: Buffer) => {
      if (salidaExcedida) return;
      totalSalida += bloque.length;
      if (totalSalida > opciones.maximoSalida) {
        salidaExcedida = true;
        try {
          proceso.kill('SIGKILL');
        } catch {
          // El proceso ya terminó; el evento close resolverá el resultado.
        }
        return;
      }
      partesSalida.push(bloque);
    });
    proceso.stderr.on('data', (bloque: Buffer) => {
      if (errorStderr.length >= 4096) return;
      errorStderr += bloque.toString('utf8').slice(0, 4096 - errorStderr.length);
    });
    proceso.stdin.on('error', () => undefined);
    try {
      proceso.stdin.end(entrada);
    } catch {
      // El error de escritura se refleja en el evento error o close del proceso.
    }
    proceso.on('close', (codigo, senal) => {
      terminar(() => {
        if (tiempoExcedido) {
          reject(new ErrorProcesamientoImagen(503, 'Tiempo máximo de procesamiento de imagen excedido'));
          return;
        }
        if (salidaExcedida) {
          reject(new ErrorProcesamientoImagen(413, 'La imagen procesada supera el tamaño máximo'));
          return;
        }
        if (codigo !== 0) {
          const detalle = limitarTexto(errorStderr, 240);
          reject(new ErrorProcesamientoImagen(
            400,
            `ImageMagick rechazó la imagen${senal ? ` (${senal})` : ''}${detalle ? `: ${detalle}` : ''}`,
          ));
          return;
        }
        if (senal) {
          reject(new ErrorProcesamientoImagen(400, `ImageMagick terminó con la señal ${senal}`));
          return;
        }
        resolve(Buffer.concat(partesSalida, totalSalida));
      });
    });
  });
}

async function leerVersion(comando: string, entorno: NodeJS.ProcessEnv): Promise<string | null> {
  try {
    const salida = await ejecutar(comando, ['-version'], Buffer.alloc(0), {
      tiempoMaximoMs: 3000,
      maximoSalida: 16 * 1024,
      entorno,
    });
    const texto = salida.toString('utf8');
    return /ImageMagick/i.test(texto) ? texto : null;
  } catch {
    return null;
  }
}

async function detectarImagemagick(entorno: NodeJS.ProcessEnv): Promise<VarianteImagemagick> {
  const clave = `${entorno.PATH ?? ''}\0${entorno.TMPDIR ?? ''}\0${entorno.TMP ?? ''}\0${entorno.TEMP ?? ''}`;
  if (cacheDeteccion?.clave === clave) return cacheDeteccion.promesa;

  const promesa = (async (): Promise<VarianteImagemagick> => {
    const imagenMagick7 = await leerVersion('magick', entorno);
    if (imagenMagick7) return { tipo: 'magick', version: primeraLinea(imagenMagick7) };

    const identificar = await leerVersion('identify', entorno);
    const convertir = identificar ? await leerVersion('convert', entorno) : null;
    if (identificar && convertir) return { tipo: 'imagemagick-6', version: primeraLinea(identificar) };

    throw new ErrorProcesamientoImagen(
      503,
      'No se encontró ImageMagick utilizable: instalar el paquete imagemagick o configurar FERRETERIA_PROCESADOR_IMAGENES=sharp en un equipo compatible',
    );
  })();

  cacheDeteccion = { clave, promesa };
  promesa.catch(() => {
    if (cacheDeteccion?.promesa === promesa) cacheDeteccion = null;
  });
  return promesa;
}

function argumentosLimite(tiempoMaximoMs: number): string[] {
  const segundos = Math.max(1, Math.ceil(tiempoMaximoMs / 1000));
  return [
    '-limit', 'memory', `${LIMITE_MEMORIA_IMAGEMAGICK_MB}MiB`,
    '-limit', 'map', `${LIMITE_MAPA_IMAGEMAGICK_MB}MiB`,
    '-limit', 'disk', `${LIMITE_DISCO_IMAGEMAGICK_MB}MiB`,
    '-limit', 'area', String(MAXIMO_PIXELES_ADJUNTO),
    '-limit', 'width', String(MAXIMO_LADO_ADJUNTO),
    '-limit', 'height', String(MAXIMO_LADO_ADJUNTO),
    '-limit', 'time', String(segundos),
  ];
}

function restantePositivo(reloj: RelojProcesamiento): number {
  const restante = Math.floor(reloj.restanteMs());
  if (restante <= 0) throw new ErrorProcesamientoImagen(503, 'Tiempo máximo de procesamiento de imagen excedido');
  return restante;
}

function interpretarMetadatos(salida: Buffer): MetadatosImagen {
  const lineas = salida.toString('utf8').trim().split(/\r?\n/).filter((linea) => linea.trim() !== '');
  if (lineas.length !== 1) throw new ErrorProcesamientoImagen(400, 'ImageMagick no devolvió una única imagen');
  const [formato, ancho, alto, paginas] = lineas[0].split('|');
  const formatoNormalizado = (formato ?? '').toLowerCase();
  return {
    formato: formatoNormalizado,
    ancho: Number(ancho),
    alto: Number(alto),
    paginas: Number(paginas),
  };
}

export function crearMotorImagemagick(entorno: NodeJS.ProcessEnv = process.env): MotorImagenes {
  return {
    nombre: 'imagemagick',
    async inspeccionar(
      contenido: Buffer,
      formatoDeclarado: FormatoAdjunto,
      reloj: RelojProcesamiento,
    ): Promise<MetadatosImagen> {
      const variante = await detectarImagemagick(entorno);
      const restante = restantePositivo(reloj);
      const comando = variante.tipo === 'magick' ? 'magick' : 'identify';
      const argumentos = [
        ...argumentosLimite(restante),
        ...(variante.tipo === 'magick' ? ['identify'] : []),
        '-regard-warnings',
        '-format', '%m|%w|%h|%n\\n',
        `${formatoDeclarado}:-`,
      ];
      const salida = await ejecutar(comando, argumentos, contenido, {
        tiempoMaximoMs: restante,
        maximoSalida: 16 * 1024,
        entorno,
      });
      return interpretarMetadatos(salida);
    },
    async transformar(contenido: Buffer, formato: FormatoAdjunto, reloj: RelojProcesamiento): Promise<Buffer> {
      const variante = await detectarImagemagick(entorno);
      const restante = restantePositivo(reloj);
      const comando = variante.tipo === 'magick' ? 'magick' : 'convert';
      const argumentos = [
        ...argumentosLimite(restante),
        '-regard-warnings',
        `${formato}:-`,
        '-auto-orient',
        '-strip',
        ...(formato === 'jpeg'
          ? ['-background', '#ffffff', '-alpha', 'remove', '-alpha', 'off', '-sampling-factor', '2x2', '-interlace', 'Plane']
          : []),
        ...(formato === 'png' ? ['-define', 'png:compression-level=9'] : []),
        ...(formato === 'webp' ? ['-define', 'webp:alpha-quality=80', '-define', 'webp:method=4'] : []),
        '-quality', '80',
        `${formato}:-`,
      ];
      return ejecutar(comando, argumentos, contenido, {
        tiempoMaximoMs: restante,
        maximoSalida: MAXIMO_BYTES_ADJUNTO,
        entorno,
      });
    },
  };
}
