import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { confirmarAjustePrecios, vistaPreviaAjustePrecios } from './ajustes-masivos.js';
import {
  consultarDetallePrecio, editarPrecioGeneral, editarPrecioSucursal, listarHistorialPrecios, listarPrecios,
  retirarPrecioSucursal,
} from './precios.js';
import { consultarSugerenciaPrecio } from './sugerencias.js';

const consultarPrecios = { permiso: 'catalogo.consultar' } as const;
const editarGeneral = { permiso: 'precios.editar_general' } as const;
const editarSucursal = { permiso: 'precios.editar_sucursal' } as const;
const ajustarMasivo = { permiso: 'precios.ajustar_masivo' } as const;

export function registrarRutasPrecios(servidor: FastifyInstance) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarPrecios, (transaccion, contexto) =>
      listarPrecios(transaccion, contexto, solicitud.query)));

  servidor.post('/ajustes-masivos/vista-previa', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, ajustarMasivo, (transaccion, _contexto, sesion) =>
      vistaPreviaAjustePrecios(transaccion, sesion, solicitud.body)));

  servidor.post('/ajustes-masivos/confirmar', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, ajustarMasivo, (transaccion, contexto, sesion) =>
      confirmarAjustePrecios(transaccion, contexto, sesion, solicitud.body, solicitud.headers['idempotency-key'])));

  servidor.get<{ Params: { varianteId: string } }>('/:varianteId', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarPrecios, (transaccion, contexto) =>
      consultarDetallePrecio(transaccion, contexto.sucursalId!, identificador(solicitud.params.varianteId))));

  servidor.put<{ Params: { varianteId: string } }>('/:varianteId', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, editarGeneral, (transaccion, contexto) =>
      editarPrecioGeneral(transaccion, contexto, identificador(solicitud.params.varianteId), solicitud.body)));

  servidor.put<{ Params: { varianteId: string } }>('/:varianteId/sucursal', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, editarSucursal, (transaccion, contexto) =>
      editarPrecioSucursal(transaccion, contexto, identificador(solicitud.params.varianteId), solicitud.body)));

  servidor.delete<{ Params: { varianteId: string } }>('/:varianteId/sucursal', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, editarSucursal, (transaccion, contexto) =>
      retirarPrecioSucursal(transaccion, contexto, identificador(solicitud.params.varianteId),
        solicitud.body, solicitud.query)));

  servidor.get<{ Params: { varianteId: string } }>('/:varianteId/historial', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarPrecios, (transaccion, contexto) =>
      listarHistorialPrecios(transaccion, contexto, identificador(solicitud.params.varianteId), solicitud.query)));

  servidor.get<{ Params: { varianteId: string } }>('/:varianteId/sugerencia', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, (transaccion, _contexto, sesion) =>
      consultarSugerenciaPrecio(transaccion, sesion, identificador(solicitud.params.varianteId), solicitud.query)));
}
