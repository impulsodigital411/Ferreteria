import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { autorizarPermiso, type SolicitudPermiso } from './evaluador.js';

export async function consultarCapacidades(consultar: Consultar, sesion: ContextoSesion) {
  const operaciones = {
    usuarios: { permiso: 'usuarios.administrar' },
    perfiles: { permiso: 'perfiles.administrar' },
    permisos: { permiso: 'permisos.administrar' },
    sucursales: { permiso: 'sucursales.administrar' },
    sucursalActiva: { permiso: 'sucursales.administrar', sucursalId: sesion.sucursalActiva.id },
    asignaciones: { permiso: 'sucursales.reasignar' },
    configuracionGeneral: { permiso: 'configuraciones.editar_general' },
    configuracionSucursal: { permiso: 'configuraciones.editar', sucursalId: sesion.sucursalActiva.id },
  } satisfies Record<string, SolicitudPermiso>;
  const capacidades = {} as Record<keyof typeof operaciones, boolean>;
  for (const clave of Object.keys(operaciones) as (keyof typeof operaciones)[]) {
    try {
      await autorizarPermiso(consultar, sesion, operaciones[clave]);
      capacidades[clave] = true;
    } catch (error) {
      if (!(error instanceof ErrorHttp && error.statusCode === 403)) throw error;
      capacidades[clave] = false;
    }
  }
  return capacidades;
}
