import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ConfiguracionServidor } from '../../configuracion/configuracion.js';
import type { ConexionBaseDatos, Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import type { ContextoAuditoria } from '../../servicios/auditoria.js';
import { bloquearAdministracion } from '../../servicios/administrador-operativo.js';
import type { ContextoSesion, ServicioSesiones } from '../acceso/sesiones.js';
import { leerTokenSesion, protegerSolicitud } from '../acceso/solicitud-acceso.js';
import { guardarCambioPermiso, type CambioPermiso } from './asignaciones.js';
import { CATALOGO_PERMISOS } from './catalogo.js';
import { autorizarPermiso, type PermisoOrdinario, type SolicitudPermiso } from './evaluador.js';

export function crearGuardasPermisos(conexion: ConexionBaseDatos, sesiones: ServicioSesiones, configuracion: ConfiguracionServidor) {
  async function ejecutar<Resultado>(
    solicitud: FastifyRequest, respuesta: FastifyReply, permiso: SolicitudPermiso | null,
    operacion: (consultar: Consultar, contexto: ContextoAuditoria, sesion: ContextoSesion) => Promise<Resultado>,
  ): Promise<Resultado> {
    protegerSolicitud(solicitud, respuesta, configuracion.origenInterfaz);
    const token = leerTokenSesion(solicitud);
    if (!token) throw new ErrorHttp(401);

    return conexion.enTransaccion(async (consultar) => {
      const alcance = permiso && CATALOGO_PERMISOS[permiso.permiso]?.alcance;
      if (solicitud.method !== 'GET' && (alcance === 'administrativo' || alcance === 'administracion_sucursal')) {
        await bloquearAdministracion(consultar);
      }
      const sesion = await sesiones.obtenerEnTransaccion(consultar, token);
      if (!sesion) throw new ErrorHttp(401);

      const sucursalId = permiso ? await autorizarPermiso(consultar, sesion, permiso) : sesion.sucursalActiva.id;
      return operacion(consultar, Object.freeze({ usuarioId: sesion.usuario.id, sucursalId, idSolicitud: solicitud.id }), sesion);
    });
  }

  function exigir(permiso: PermisoOrdinario | SolicitudPermiso): (solicitud: FastifyRequest, respuesta: FastifyReply) => Promise<void>;
  function exigir<Solicitud extends FastifyRequest>(
    permiso: PermisoOrdinario, resolverSucursal: (solicitud: Solicitud) => string | undefined,
  ): (solicitud: Solicitud, respuesta: FastifyReply) => Promise<void>;
  function exigir<Solicitud extends FastifyRequest>(
    permiso: PermisoOrdinario | SolicitudPermiso, resolverSucursal?: (solicitud: Solicitud) => string | undefined,
  ) {
    return async (solicitud: Solicitud, respuesta: FastifyReply) => {
      const alcance = typeof permiso === 'string' ? { permiso, sucursalId: resolverSucursal?.(solicitud) } : permiso;
      await ejecutar(solicitud, respuesta, alcance, async () => {});
    };
  }

  function cambiarPermiso(solicitud: FastifyRequest, respuesta: FastifyReply, cambio: CambioPermiso) {
    return ejecutar(solicitud, respuesta, { permiso: 'permisos.administrar' },
      (consultar, contexto) => guardarCambioPermiso(consultar, contexto, cambio));
  }

  return { exigir, ejecutar, cambiarPermiso };
}

declare module 'fastify' {
  interface FastifyInstance {
    permisos: ReturnType<typeof crearGuardasPermisos>;
  }
}
