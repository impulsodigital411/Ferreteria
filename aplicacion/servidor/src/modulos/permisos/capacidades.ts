import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { autorizarPermiso, type SolicitudPermiso } from './evaluador.js';

export async function consultarCapacidades(consultar: Consultar, sesion: ContextoSesion) {
  const sucursalActiva = sesion.sucursalActiva.id;
  const operaciones = {
    usuarios: [{ permiso: 'usuarios.administrar' }],
    perfiles: [{ permiso: 'perfiles.administrar' }],
    permisos: [{ permiso: 'permisos.administrar' }],
    sucursales: [{ permiso: 'sucursales.administrar' }],
    sucursalActiva: [{ permiso: 'sucursales.administrar', sucursalId: sucursalActiva }],
    asignaciones: [{ permiso: 'sucursales.reasignar' }],
    configuracionGeneral: [{ permiso: 'configuraciones.editar_general' }],
    configuracionSucursal: [{ permiso: 'configuraciones.editar', sucursalId: sucursalActiva }],
    proveedores: [{ permiso: 'proveedores.editar' }],
    compras: [{ permiso: 'compras.consultar', sucursalId: sucursalActiva }],
    comprasRegistrar: [{ permiso: 'compras.registrar', sucursalId: sucursalActiva }],
    comprasAdjuntos: [
      { permiso: 'compras.consultar_adjuntos', sucursalId: sucursalActiva },
      { permiso: 'auditoria.consultar_avanzada', sucursalId: sucursalActiva },
    ],
    inventario: [{ permiso: 'inventario.consultar', sucursalId: sucursalActiva }],
    inventarioAjustar: [{ permiso: 'inventario.ajustar', sucursalId: sucursalActiva }],
    inventarioOtrasSucursales: [{ permiso: 'inventario.consultar_otras_sucursales', sucursalId: sucursalActiva }],
  } satisfies Record<string, readonly SolicitudPermiso[]>;
  const capacidades = {} as Record<keyof typeof operaciones, boolean>;
  for (const clave of Object.keys(operaciones) as (keyof typeof operaciones)[]) {
    try {
      for (const solicitud of operaciones[clave]) await autorizarPermiso(consultar, sesion, solicitud);
      capacidades[clave] = true;
    } catch (error) {
      if (!(error instanceof ErrorHttp && error.statusCode === 403)) throw error;
      capacidades[clave] = false;
    }
  }
  return capacidades;
}
