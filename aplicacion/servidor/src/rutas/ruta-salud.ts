import type { FastifyInstance } from 'fastify';
import type { ConexionBaseDatos } from '../infraestructura/conexion.js';
import { ErrorHttp } from '../infraestructura/errores-http.js';
import type { ConfiguracionServidor } from '../configuracion/configuracion.js';

function estadoServicio(configuracion: ConfiguracionServidor) {
  return {
    ok: true,
    servicio: 'servidor-ferreteria',
    version: configuracion.version,
    commit: configuracion.commit,
    timestamp: new Date().toISOString(),
  };
}

export function registrarRutaSalud(
  servidor: FastifyInstance,
  conexion: ConexionBaseDatos,
  configuracion: ConfiguracionServidor,
): void {
  const estado = () => estadoServicio(configuracion);
  servidor.get('/api/salud', estado);
  servidor.get('/api/v1/salud', estado);

  servidor.get('/api/v1/salud/base-datos', async (_solicitud, respuesta) => {
    respuesta.header('cache-control', 'no-store');

    const disponible = await conexion.comprobarDisponibilidad().catch(() => false);
    if (!disponible) throw new ErrorHttp(503);

    return { ...estado(), dependencia: 'base-datos' };
  });
}
