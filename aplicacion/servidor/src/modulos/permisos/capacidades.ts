import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { autorizarPermiso, type SolicitudPermiso } from './evaluador.js';

type Requisito = readonly SolicitudPermiso[] | { alguna: readonly SolicitudPermiso[] };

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
    cajas: {
      alguna: [
        { permiso: 'configuraciones.editar', sucursalId: sucursalActiva },
        { permiso: 'caja.cobrar', sucursalId: sucursalActiva },
        { permiso: 'caja.abrir', sucursalId: sucursalActiva },
        { permiso: 'caja.cerrar', sucursalId: sucursalActiva },
        { permiso: 'caja.registrar_movimiento', sucursalId: sucursalActiva },
      ],
    },
    cajasAdministrar: [{ permiso: 'configuraciones.editar', sucursalId: sucursalActiva }],
    cajaAbrir: [{ permiso: 'caja.abrir', sucursalId: sucursalActiva }],
    cajaRegistrarMovimiento: [{ permiso: 'caja.registrar_movimiento', sucursalId: sucursalActiva }],
    cajaCerrar: [{ permiso: 'caja.cerrar', sucursalId: sucursalActiva }],
  } satisfies Record<string, Requisito>;
  const capacidades = {} as Record<keyof typeof operaciones, boolean>;
  for (const clave of Object.keys(operaciones) as (keyof typeof operaciones)[]) {
    const requisito = operaciones[clave];
    try {
      if ('alguna' in requisito) {
        let autorizada = false;
        for (const solicitud of requisito.alguna) {
          try {
            await autorizarPermiso(consultar, sesion, solicitud);
            autorizada = true;
            break;
          } catch (error) {
            if (!(error instanceof ErrorHttp && error.statusCode === 403)) throw error;
          }
        }
        if (!autorizada) throw new ErrorHttp(403);
      } else {
        for (const solicitud of requisito) await autorizarPermiso(consultar, sesion, solicitud);
      }
      capacidades[clave] = true;
    } catch (error) {
      if (!(error instanceof ErrorHttp && error.statusCode === 403)) throw error;
      capacidades[clave] = false;
    }
  }
  return capacidades;
}
