import type { FastifyInstance } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria } from '../../servicios/auditoria.js';
import type { ServicioSesiones } from '../acceso/sesiones.js';
import { leerTokenSesion } from '../acceso/solicitud-acceso.js';
import {
  cambiarAsignacionSucursal, consultarSucursal, crearSucursal, editarSucursal,
  listarAsignacionesSucursal, listarSucursales, listarSucursalesAutorizadas,
} from './sucursales.js';

const administrar = { permiso: 'sucursales.administrar' } as const;
const reasignar = { permiso: 'sucursales.reasignar' } as const;

export function registrarRutasSucursales(servidor: FastifyInstance, sesiones: ServicioSesiones) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, administrar, consultar => listarSucursales(consultar, solicitud.query)));

  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const sucursal = await servidor.permisos.ejecutar(solicitud, respuesta, administrar,
      (consultar, contexto) => crearSucursal(consultar, contexto, solicitud.body));
    return respuesta.code(201).header('location', `/api/v1/sucursales/${sucursal.id}`).send(sucursal);
  });

  servidor.get('/autorizadas', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, listarSucursalesAutorizadas));

  servidor.patch('/activa', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto) => {
      const destino = identificador(campos(solicitud.body, ['sucursalId']).sucursalId);
      if (destino === contexto.sucursalId) return { sucursalActiva: await consultarSucursal(consultar, destino) };
      const token = leerTokenSesion(solicitud);
      if (!token) throw new ErrorHttp(401);
      const sesion = await sesiones.cambiarSucursal(consultar, token, contexto.usuarioId, destino);
      await registrarEventoAuditoria(consultar, { ...contexto, sucursalId: destino }, {
        tipo: 'sesiones.cambiar_sucursal', entidad: 'usuario', referencia: contexto.usuarioId,
        cambioDatos: { operacion: 'cambio_sucursal', sucursalAnteriorId: contexto.sucursalId ?? undefined },
      });
      return { sucursalActiva: await consultarSucursal(consultar, sesion.sucursalActiva.id) };
    }));

  servidor.get<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, { ...administrar, sucursalId: identificador(solicitud.params.id) },
      (consultar, contexto) => consultarSucursal(consultar, identificador(contexto.sucursalId))));

  servidor.patch<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, { ...administrar, sucursalId: identificador(solicitud.params.id) },
      (consultar, contexto) => editarSucursal(consultar, contexto, identificador(contexto.sucursalId), solicitud.body)));

  servidor.delete<{ Params: { id: string } }>('/:id', async (solicitud, respuesta) => {
    await servidor.permisos.ejecutar(solicitud, respuesta, { ...administrar, sucursalId: identificador(solicitud.params.id) },
      (consultar, contexto) => editarSucursal(consultar, contexto, identificador(contexto.sucursalId), { activa: false }));
    return respuesta.code(204).send();
  });

  servidor.get<{ Params: { id: string } }>('/:id/usuarios', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, reasignar,
      consultar => listarAsignacionesSucursal(consultar, identificador(solicitud.params.id))));

  for (const metodo of ['PUT', 'DELETE'] as const) {
    servidor.route<{ Params: { id: string; usuarioId: string } }>({
      method: metodo, url: '/:id/usuarios/:usuarioId',
      handler: (solicitud, respuesta) => servidor.permisos.ejecutar(solicitud, respuesta, reasignar, async (consultar, contexto) => ({
        cambiado: await cambiarAsignacionSucursal(consultar, contexto,
          identificador(solicitud.params.id), identificador(solicitud.params.usuarioId), metodo === 'PUT'),
      })),
    });
  }
}
