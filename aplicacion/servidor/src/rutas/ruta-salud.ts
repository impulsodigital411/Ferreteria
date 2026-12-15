import type { FastifyInstance } from 'fastify';
import type { ConexionBaseDatos } from '../infraestructura/conexion.js';
import { ErrorHttp } from '../infraestructura/errores-http.js';

function estadoServicio() {
  return {
    ok: true,
    servicio: 'servidor-ferreteria',
    timestamp: new Date().toISOString(),
  };
}

export function registrarRutaSalud(servidor: FastifyInstance, conexion: ConexionBaseDatos): void {
  servidor.get('/api/salud', estadoServicio);
  servidor.get('/api/v1/salud', estadoServicio);

  servidor.get('/api/v1/salud/base-datos', async (_solicitud, respuesta) => {
    respuesta.header('cache-control', 'no-store');

    const disponible = await conexion.comprobarDisponibilidad().catch(() => false);
    if (!disponible) throw new ErrorHttp(503);

    return { ...estadoServicio(), dependencia: 'base-datos' };
  });
}
