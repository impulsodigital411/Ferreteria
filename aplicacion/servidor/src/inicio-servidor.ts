import { construirServidor } from './servidor.js';

async function iniciar() {
  const { servidor, configuracion } = await construirServidor();
  let cierre: Promise<void> | undefined;

  function cerrar() {
    return cierre ??= servidor.close().catch(() => {
      servidor.log.error('No se pudo completar el cierre del servidor');
      process.exitCode = 1;
    });
  }

  process.once('SIGINT', cerrar);
  process.once('SIGTERM', cerrar);

  try {
    await servidor.listen({ port: configuracion.puerto, host: configuracion.host });
  } catch {
    servidor.log.error('No se pudo abrir el puerto del servidor HTTP');
    process.exitCode = 1;
    await cerrar();
  }
}

void iniciar().catch(() => {
  console.error('No se pudo configurar el servidor');
  process.exitCode = 1;
});
