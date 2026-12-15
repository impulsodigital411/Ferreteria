import type { FastifyInstance } from 'fastify';

export function registrarRutaSalud(servidor: FastifyInstance): void {
  servidor.get('/api/salud', async () => {
    return {
      ok: true,
      servicio: 'servidor-ferreteria',
      timestamp: new Date().toISOString(),
    };
  });
}
