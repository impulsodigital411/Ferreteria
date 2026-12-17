import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { CATALOGO_PERMISOS } from '../permisos/catalogo.js';
import { registrarRutasAsignaciones } from '../permisos/rutas-asignaciones.js';
import { consultarPerfil, crearPerfil, editarPerfil, listarPerfiles } from './perfiles.js';

const permiso = { permiso: 'perfiles.administrar' } as const;

export function registrarRutasPerfiles(servidor: FastifyInstance) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso, consultar => listarPerfiles(consultar, solicitud.query)));

  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const perfil = await servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      (consultar, contexto) => crearPerfil(consultar, contexto, solicitud.body));
    return respuesta.code(201).header('location', `/api/v1/perfiles/${perfil.id}`).send(perfil);
  });

  servidor.get('/catalogo-permisos', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso, async () => ({
      permisos: Object.entries(CATALOGO_PERMISOS).map(([clave, definicion]) => ({ clave, ...definicion })),
    })));

  servidor.get<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      consultar => consultarPerfil(consultar, identificador(solicitud.params.id))));

  servidor.patch<{ Params: { id: string } }>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      (consultar, contexto) => editarPerfil(consultar, contexto, identificador(solicitud.params.id), solicitud.body)));

  servidor.delete<{ Params: { id: string } }>('/:id', async (solicitud, respuesta) => {
    await servidor.permisos.ejecutar(solicitud, respuesta, permiso,
      (consultar, contexto) => editarPerfil(consultar, contexto, identificador(solicitud.params.id), { activo: false }));
    return respuesta.code(204).send();
  });

  registrarRutasAsignaciones(servidor, 'perfil');
}
