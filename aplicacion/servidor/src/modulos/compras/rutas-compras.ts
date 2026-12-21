import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { tienePermiso } from '../permisos/evaluador.js';
import { consultarCompra, crearCompra, listarCompras } from './compras.js';

const registrar = { permiso: 'compras.registrar' } as const;
const consultar = { permiso: 'compras.consultar' } as const;

export function registrarRutasCompras(servidor: FastifyInstance) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultar, async (transaccion, contexto, sesion) =>
      listarCompras(transaccion, contexto, solicitud.query, await tienePermiso(transaccion, sesion, 'costos.consultar'))));

  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const compra = await servidor.permisos.ejecutar(solicitud, respuesta, registrar, async (transaccion, contexto, sesion) => {
      const incluirCostos = await tienePermiso(transaccion, sesion, 'costos.consultar');
      return crearCompra(transaccion, contexto, solicitud.body, solicitud.headers['idempotency-key'], incluirCostos);
    });
    return respuesta.code(201).header('location', `/api/v1/compras/${compra.id}`).send(compra);
  });

  servidor.get<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultar, async (transaccion, contexto, sesion) => {
      const id = identificador(solicitud.params.id);
      return consultarCompra(transaccion, contexto, id, await tienePermiso(transaccion, sesion, 'costos.consultar'));
    }));
}
