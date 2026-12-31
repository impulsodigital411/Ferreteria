import type { FastifyInstance } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { tienePermiso } from '../permisos/evaluador.js';
import { listarArticulosVenta } from './articulos.js';
import { calcularVenta, presentarCalculoVenta, leerSolicitudCalculoVenta } from './calculo.js';

const prepararVenta = { permiso: 'ventas.registrar' } as const;

export function registrarRutasVentas(servidor: FastifyInstance) {
  servidor.get('/articulos', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, prepararVenta, async (transaccion, contexto, sesion) =>
      listarArticulosVenta(transaccion, contexto, solicitud.query,
        await tienePermiso(transaccion, sesion, 'costos.consultar'))));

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
