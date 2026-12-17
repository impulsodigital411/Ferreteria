import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { registrarRutasAsignaciones } from '../permisos/rutas-asignaciones.js';
import { consultarUsuario, crearUsuario, editarUsuario, listarUsuarios } from './usuarios.js';

const permiso = { permiso: 'usuarios.administrar' } as const;

export function registrarRutasUsuarios(servidor: FastifyInstance) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso, consultar => listarUsuarios(consultar, solicitud.query)));

  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const usuario = await servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      (consultar, contexto) => crearUsuario(consultar, contexto, solicitud.body));
    return respuesta.code(201).header('location', `/api/v1/usuarios/${usuario.id}`).send(usuario);
  });

  servidor.get<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      consultar => consultarUsuario(consultar, identificador(solicitud.params.id))));

  servidor.patch<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      (consultar, contexto) => editarUsuario(consultar, contexto, identificador(solicitud.params.id), solicitud.body)));

  servidor.delete<{ Params: { id: string } }>('/:id', async (solicitud, respuesta) => {
    await servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      (consultar, contexto) => editarUsuario(consultar, contexto, identificador(solicitud.params.id), { activo: false }));
    return respuesta.code(204).send();
  });

  registrarRutasAsignaciones(servidor, 'usuario');
}
