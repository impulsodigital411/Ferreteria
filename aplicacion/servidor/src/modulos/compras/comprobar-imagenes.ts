import 'dotenv/config';
import { verificarProcesadorImagenes } from './procesamiento-imagenes.js';

async function main() {
  try {
    const resultado = await verificarProcesadorImagenes();
    console.log(`OK procesador de imágenes: ${resultado.procesador} (límite ${resultado.tiempoMaximoMs} ms)`);
  } catch (error) {
    const detalle = error instanceof Error && error.message ? error.message : 'error desconocido';
    console.error(`ERROR: procesador de imágenes no compatible: ${detalle}`);
    process.exitCode = 1;
  }
}

void main();
