import type { FastifyInstance } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { identificador } from '../../infraestructura/validaciones.js';
import { tienePermiso } from '../permisos/evaluador.js';
import { listarArticulosVenta } from './articulos.js';
import { calcularVenta, presentarCalculoVenta, leerSolicitudCalculoVenta } from './calculo.js';
import { confirmarVenta, consultarVenta, leerSolicitudConfirmacionVenta } from './confirmacion.js';

const prepararVenta = { permiso: 'ventas.registrar' } as const;

export function registrarRutasVentas(servidor: FastifyInstance) {
  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const venta = await servidor.permisos.ejecutar(
      solicitud, respuesta, prepararVenta, async (transaccion, contexto, sesion) => {
        if (contexto.sucursalId === null) throw new ErrorHttp(403);
        const datos = leerSolicitudConfirmacionVenta(solicitud.body, solicitud.headers['idempotency-key']);
        if ((datos.calculo.descuento || datos.calculo.recargo)
          && !await tienePermiso(transaccion, sesion, 'ventas.ajustar_total')) throw new ErrorHttp(403);
        if (!await tienePermiso(transaccion, sesion, 'caja.cobrar')) throw new ErrorHttp(403);
        return confirmarVenta(
          transaccion, contexto, datos, await tienePermiso(transaccion, sesion, 'costos.consultar'));
      });
    return respuesta.code(201).header('location', `/api/v1/ventas/${venta.id}`).send(venta);
  });

  servidor.get('/articulos', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, prepararVenta, async (transaccion, contexto, sesion) =>
      listarArticulosVenta(transaccion, contexto, solicitud.query,
        await tienePermiso(transaccion, sesion, 'costos.consultar'))));

  servidor.get('/:id', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, prepararVenta, async (transaccion, contexto, sesion) => {
      if (contexto.sucursalId === null) throw new ErrorHttp(403);
      return consultarVenta(transaccion, contexto.sucursalId,
        identificador((solicitud.params as { id?: unknown }).id),
        await tienePermiso(transaccion, sesion, 'costos.consultar'));
    }));

  servidor.post('/calculo-previo', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, prepararVenta, async (transaccion, contexto, sesion) => {
      if (contexto.sucursalId === null) throw new ErrorHttp(403);
      const datos = leerSolicitudCalculoVenta(solicitud.body);
      if ((datos.descuento || datos.recargo)
        && !await tienePermiso(transaccion, sesion, 'ventas.ajustar_total')) throw new ErrorHttp(403);
      const calculo = await calcularVenta(transaccion, contexto.sucursalId, datos);
      return presentarCalculoVenta(calculo, await tienePermiso(transaccion, sesion, 'costos.consultar'));
    }));
}
