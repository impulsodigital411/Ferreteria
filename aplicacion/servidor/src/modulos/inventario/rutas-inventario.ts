import type { FastifyInstance } from 'fastify';
import { tienePermiso } from '../permisos/evaluador.js';
import { listarLotes } from './inventario.js';

const consultarInventario = { permiso: 'inventario.consultar' } as const;

export function registrarRutasInventario(servidor: FastifyInstance) {
  servidor.get('/lotes', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarInventario, async (transaccion, contexto, sesion) =>
      listarLotes(transaccion, contexto, solicitud.query, await tienePermiso(transaccion, sesion, 'costos.consultar'))));
}
