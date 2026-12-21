import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { tienePermiso } from '../permisos/evaluador.js';
import {
  consultarProveedor, crearProveedor, editarProveedor, listarIngresosProveedor, listarProveedores,
} from './proveedores.js';

const administrar = { permiso: 'proveedores.editar' } as const;
const consultarIngresos = { permiso: 'compras.consultar' } as const;

export function registrarRutasProveedores(servidor: FastifyInstance) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, administrar, consultar => listarProveedores(consultar, solicitud.query)));

  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const proveedor = await servidor.permisos.ejecutar(solicitud, respuesta, administrar,
      (consultar, contexto) => crearProveedor(consultar, contexto, solicitud.body));
    return respuesta.code(201).header('location', `/api/v1/proveedores/${proveedor.id}`).send(proveedor);
  });

  servidor.get<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, administrar,
      consultar => consultarProveedor(consultar, identificador(solicitud.params.id))));

  servidor.patch<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, administrar,
      (consultar, contexto) => editarProveedor(consultar, contexto, identificador(solicitud.params.id), solicitud.body)));

  servidor.delete<{ Params: { id: string } }>('/:id', async (solicitud, respuesta) => {
    await servidor.permisos.ejecutar(solicitud, respuesta, administrar,
      (consultar, contexto) => editarProveedor(consultar, contexto, identificador(solicitud.params.id), { activo: false }));
    return respuesta.code(204).send();
  });

  servidor.get<{ Params: { id: string } }>('/:id/ingresos', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, consultarIngresos, async (consultar, contexto, sesion) =>
      listarIngresosProveedor(consultar, contexto, identificador(solicitud.params.id), solicitud.query,
        await tienePermiso(consultar, sesion, 'costos.consultar'))));
}
