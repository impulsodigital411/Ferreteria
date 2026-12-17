import type { FastifyInstance } from 'fastify';
import { identificador } from '../../infraestructura/validaciones.js';
import { editarConfiguracionStock } from './configuraciones.js';
import { exigirClaveConfiguracion, leerConfiguracionStock } from './valores.js';

export function registrarRutasConfiguraciones(servidor: FastifyInstance) {
  for (const metodo of ['GET', 'PUT'] as const) {
    servidor.route<{ Params: { clave: string } }>({
      method: metodo, url: '/general/:clave',
      handler: (solicitud, respuesta) => servidor.permisos.ejecutar(solicitud, respuesta,
        { permiso: 'configuraciones.editar_general' }, (consultar, contexto) => {
          exigirClaveConfiguracion(solicitud.params.clave);
          return metodo === 'GET' ? leerConfiguracionStock(consultar, null) : editarConfiguracionStock(consultar, contexto, solicitud.body);
        }),
    });
    servidor.route<{ Params: { id: string; clave: string } }>({
      method: metodo, url: '/sucursales/:id/:clave',
      handler: (solicitud, respuesta) => servidor.permisos.ejecutar(solicitud, respuesta,
        { permiso: 'configuraciones.editar', sucursalId: identificador(solicitud.params.id) }, (consultar, contexto) => {
          exigirClaveConfiguracion(solicitud.params.clave);
          return metodo === 'GET'
            ? leerConfiguracionStock(consultar, contexto.sucursalId)
            : editarConfiguracionStock(consultar, contexto, solicitud.body);
        }),
    });
  }
}
