import 'dotenv/config';

export type ConfiguracionServidor = {
  puerto: number;
  host: string;
  origenInterfaz: string;
};

export function cargarConfiguracion(entorno: NodeJS.ProcessEnv = process.env): ConfiguracionServidor {
  const puertoTexto = entorno.PUERTO_SERVIDOR ?? '3001';
  const puerto = Number(puertoTexto);
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error(`PUERTO_SERVIDOR inválido: ${puertoTexto}`);
  }

  return {
    puerto,
    host: entorno.HOST_SERVIDOR ?? '127.0.0.1',
    origenInterfaz: entorno.ORIGEN_INTERFAZ ?? 'http://127.0.0.1:5173',
  };
}
