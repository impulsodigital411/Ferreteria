import type { FastifyInstance } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import { guardarCambioPermiso, type CambioPermiso } from './asignaciones.js';
import { esClavePermiso, esEfectoPermiso } from './catalogo.js';

export function registrarRutasAsignaciones(servidor: FastifyInstance, destino: CambioPermiso['destino']) {
  servidor.get<{ Params: { id: string } }>('/:id/permisos', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, { permiso: 'permisos.administrar' }, async (consultar) => {
      const id = identificador(solicitud.params.id);
      const entidad = destino === 'perfil' ? 'perfiles' : 'usuarios';
      const [existe] = await consultar<{ existe: number }[]>(`SELECT 1 AS existe FROM ${entidad} WHERE id = CAST(? AS UNSIGNED)`, [id]);
      if (!existe) throw new ErrorHttp(404);
      const tabla = destino === 'perfil' ? 'perfil_permisos' : 'usuario_permisos';
      const columna = destino === 'perfil' ? 'perfil_id' : 'usuario_id';
      const permisos = await consultar(`SELECT CONCAT(p.modulo, '.', p.accion) AS permiso, asignacion.efecto
        FROM ${tabla} AS asignacion JOIN permisos AS p ON p.id = asignacion.permiso_id
        WHERE asignacion.${columna} = CAST(? AS UNSIGNED) ORDER BY p.modulo, p.accion`, [id]);
      return { permisos };
    }));

  servidor.put<{ Params: { id: string; permiso: string } }>('/:id/permisos/:permiso', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, { permiso: 'permisos.administrar' }, async (consultar, contexto) => {
      const id = identificador(solicitud.params.id);
      const permiso = solicitud.params.permiso;
      const { efecto } = campos(solicitud.body, ['efecto']);
      if (!esClavePermiso(permiso) || (efecto !== null && !esEfectoPermiso(efecto))) throw new ErrorHttp(400);
      return { cambiado: await guardarCambioPermiso(consultar, contexto, { destino, id, permiso, efecto }) };
    }));
}
