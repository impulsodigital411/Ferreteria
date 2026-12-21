import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { autorizarPermiso, tienePermiso } from '../permisos/evaluador.js';
import { crearAjuste, listarMovimientos } from './ajustes.js';
import { listarLotes } from './inventario.js';
import {
  conciliarConteoInicial, consultarConteoInicial, crearConteoInicial, listarConteosIniciales,
} from './conteos-iniciales.js';
import { editarMinimo, leerSucursalSolicitada, listarExistencias } from './existencias.js';

const consultarInventario = { permiso: 'inventario.consultar' } as const;
const ajustarInventario = { permiso: 'inventario.ajustar' } as const;

export function registrarRutasInventario(servidor: FastifyInstance) {
  servidor.get('/lotes', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarInventario, async (transaccion, contexto, sesion) =>
      listarLotes(transaccion, contexto, solicitud.query, await tienePermiso(transaccion, sesion, 'costos.consultar'))));

  servidor.get('/existencias', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarInventario, async (transaccion, contexto, sesion) => {
      const solicitada = leerSucursalSolicitada(solicitud.query);
      let destino = contexto.sucursalId;
      if (solicitada !== null && solicitada !== sesion.sucursalActiva.id) {
        await autorizarPermiso(transaccion, sesion, {
          permiso: 'inventario.consultar_otras_sucursales', sucursalId: solicitada,
        });
        destino = solicitada;
      }
      return listarExistencias(transaccion, contexto, solicitud.query, destino);
    }));

  servidor.put<{ Params: { varianteId: string } }>('/existencias/:varianteId/minimo', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, ajustarInventario, (transaccion, contexto) =>
      editarMinimo(transaccion, contexto, identificador(solicitud.params.varianteId), solicitud.body)));

  servidor.get('/movimientos', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarInventario, (transaccion, contexto) =>
      listarMovimientos(transaccion, contexto, solicitud.query)));

  servidor.post('/ajustes', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const ajuste = await servidor.permisos.ejecutar(solicitud, respuesta, ajustarInventario, (transaccion, contexto) =>
      crearAjuste(transaccion, contexto, solicitud.body, solicitud.headers['idempotency-key']));
    return respuesta.code(201).send(ajuste);
  });

  servidor.get('/conteos-iniciales', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, ajustarInventario, async (transaccion, contexto, sesion) =>
      listarConteosIniciales(transaccion, contexto, solicitud.query,
        await tienePermiso(transaccion, sesion, 'costos.consultar'))));

  servidor.post('/conteos-iniciales', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const conteo = await servidor.permisos.ejecutar(solicitud, respuesta, ajustarInventario, async (transaccion, contexto, sesion) =>
      crearConteoInicial(transaccion, contexto, solicitud.body, solicitud.headers['idempotency-key'],
        await tienePermiso(transaccion, sesion, 'costos.consultar')));
    return respuesta.code(201).header('location', `/api/v1/inventario/conteos-iniciales/${conteo.id}`).send(conteo);
  });

  servidor.get<{ Params: { id: string } }>('/conteos-iniciales/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, ajustarInventario, async (transaccion, contexto, sesion) =>
      consultarConteoInicial(transaccion, contexto, identificador(solicitud.params.id),
        await tienePermiso(transaccion, sesion, 'costos.consultar'))));

  servidor.post<{ Params: { id: string } }>('/conteos-iniciales/:id/conciliar', async (solicitud, respuesta) => {
    const resultado = await servidor.permisos.ejecutar(solicitud, respuesta, ajustarInventario, async (transaccion, contexto, sesion) =>
      conciliarConteoInicial(transaccion, contexto, identificador(solicitud.params.id), solicitud.body,
        solicitud.headers['idempotency-key'], await tienePermiso(transaccion, sesion, 'costos.consultar')));
    return respuesta.code(200).send(resultado);
  });
}
