import type { FastifyInstance } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { identificador } from '../../infraestructura/validaciones.js';
import { tienePermiso } from '../permisos/evaluador.js';
import { MAXIMO_BYTES_ADJUNTO, TIPOS_ADJUNTO } from './adjuntos-almacenamiento.js';
import { consultarContenidoAdjunto, crearAdjuntoCompra, listarAdjuntosCompra } from './adjuntos.js';
import { consultarCompra, crearCompra, listarCompras } from './compras.js';

const registrar = { permiso: 'compras.registrar' } as const;
const consultar = { permiso: 'compras.consultar' } as const;
const consultarAdjuntos = { permiso: 'compras.consultar_adjuntos' } as const;

export function registrarRutasCompras(servidor: FastifyInstance, directorioAdjuntos: string) {
  servidor.addContentTypeParser([...TIPOS_ADJUNTO], { parseAs: 'buffer' }, (_solicitud, cuerpo, listo) => {
    listo(null, cuerpo);
  });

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

  servidor.post<{ Params: { id: string } }>('/:id/adjuntos', { bodyLimit: MAXIMO_BYTES_ADJUNTO }, async (solicitud, respuesta) => {
    const adjunto = await servidor.permisos.ejecutar(solicitud, respuesta, registrar, async (transaccion, contexto) => {
      if (!Buffer.isBuffer(solicitud.body)) throw new ErrorHttp(400);
      return crearAdjuntoCompra(
        transaccion, contexto, solicitud.params.id, solicitud.body, solicitud.headers['content-type'], directorioAdjuntos,
      );
    });
    return respuesta.code(201)
      .header('location', `/api/v1/compras/${adjunto.compraId}/adjuntos/${adjunto.id}/contenido`)
      .send(adjunto);
  });

  servidor.get<{ Params: { id: string } }>('/:id/adjuntos', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarAdjuntos, async (transaccion, contexto, sesion) => {
      if (!await tienePermiso(transaccion, sesion, 'auditoria.consultar_avanzada')) throw new ErrorHttp(403);
      return listarAdjuntosCompra(transaccion, contexto, solicitud.params.id);
    }));

  servidor.get<{ Params: { id: string; adjuntoId: string } }>('/:id/adjuntos/:adjuntoId/contenido', async (solicitud, respuesta) => {
    const resultado = await servidor.permisos.ejecutar(
      solicitud, respuesta, consultarAdjuntos, async (transaccion, contexto, sesion) => {
        if (!await tienePermiso(transaccion, sesion, 'auditoria.consultar_avanzada')) throw new ErrorHttp(403);
        return consultarContenidoAdjunto(
          transaccion, contexto, solicitud.params.id, solicitud.params.adjuntoId, directorioAdjuntos,
        );
      });
    const nombre = `compra-${resultado.adjunto.compraId}-adjunto-${resultado.adjunto.id}.${resultado.extension}`;
    return respuesta
      .header('content-disposition', `inline; filename="${nombre}"`)
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'private, no-store')
      .type(resultado.tipoContenido)
      .send(resultado.contenido);
  });
}
