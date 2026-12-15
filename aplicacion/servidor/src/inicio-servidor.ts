import { construirServidor } from './servidor.js';

async function iniciar() {
  const { servidor, configuracion } = await construirServidor();
  try {
    await servidor.listen({ port: configuracion.puerto, host: configuracion.host });
  } catch (error) {
    servidor.log.error(error);
    process.exit(1);
  }
}

iniciar();
