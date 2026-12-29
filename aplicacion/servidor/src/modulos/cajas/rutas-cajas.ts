import type { FastifyInstance } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { identificador } from '../../infraestructura/validaciones.js';
import type { ContextoSesion } from '../acceso/sesiones.js';
import { tienePermiso } from '../permisos/evaluador.js';
import type { Consultar } from '../../infraestructura/conexion.js';
import {
  abrirSesion, cerrarSesion, consultarCaja, consultarSesion, crearCaja, editarCaja, listarCajas, listarMovimientos,
  listarSesiones, obtenerResumen, registrarArqueo, registrarMovimientoManual,
} from './cajas.js';

const administrarCajas = { permiso: 'configuraciones.editar' } as const;
const abrirCaja = { permiso: 'caja.abrir' } as const;
const moverCaja = { permiso: 'caja.registrar_movimiento' } as const;
const cerrarCaja = { permiso: 'caja.cerrar' } as const;

const permisosLecturaCaja = [
  'configuraciones.editar', 'caja.cobrar', 'caja.abrir', 'caja.cerrar', 'caja.registrar_movimiento',
] as const;

async function permitirLecturaCaja(consultar: Consultar, sesion: ContextoSesion) {
  for (const permiso of permisosLecturaCaja) {
    if (await tienePermiso(consultar, sesion, permiso)) return;
  }
  throw new ErrorHttp(403);
}

type ParamsCaja = { Params: { id: string } };
type ParamsCajaSesion = { Params: { cajaId: string; id: string } };

export function registrarRutasCajas(servidor: FastifyInstance) {
  servidor.get('/', { prefixTrailingSlash: 'no-slash' }, (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto, sesion) => {
      await permitirLecturaCaja(consultar, sesion);
      return listarCajas(consultar, contexto, solicitud.query);
    }));

  servidor.post('/', { prefixTrailingSlash: 'no-slash' }, async (solicitud, respuesta) => {
    const caja = await servidor.permisos.ejecutar(solicitud, respuesta, administrarCajas,
      (consultar, contexto) => crearCaja(consultar, contexto, solicitud.body));
    return respuesta.code(201).header('location', `/api/v1/cajas/${caja.id}`).send(caja);
  });

  servidor.get<ParamsCaja>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto, sesion) => {
      await permitirLecturaCaja(consultar, sesion);
      return consultarCaja(consultar, contexto, identificador(solicitud.params.id));
    }));

  servidor.patch<ParamsCaja>('/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, administrarCajas, (consultar, contexto) =>
      editarCaja(consultar, contexto, identificador(solicitud.params.id), solicitud.body)));

  servidor.delete<ParamsCaja>('/:id', async (solicitud, respuesta) => {
    await servidor.permisos.ejecutar(solicitud, respuesta, administrarCajas, (consultar, contexto) =>
      editarCaja(consultar, contexto, identificador(solicitud.params.id), { activa: false }));
    return respuesta.code(204).send();
  });

  servidor.get<{ Params: { cajaId: string } }>('/:cajaId/sesiones', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto, sesion) => {
      await permitirLecturaCaja(consultar, sesion);
      return listarSesiones(consultar, contexto, identificador(solicitud.params.cajaId), solicitud.query);
    }));

  servidor.post<{ Params: { cajaId: string } }>('/:cajaId/sesiones', async (solicitud, respuesta) => {
    const cajaId = identificador(solicitud.params.cajaId);
    const sesion = await servidor.permisos.ejecutar(solicitud, respuesta, abrirCaja, (consultar, contexto) =>
      abrirSesion(consultar, contexto, cajaId, solicitud.body, solicitud.headers['idempotency-key']));
    return respuesta.code(201).header('location', `/api/v1/cajas/${cajaId}/sesiones/${sesion.id}`).send(sesion);
  });

  servidor.get<ParamsCajaSesion>('/:cajaId/sesiones/:id', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto, sesion) => {
      await permitirLecturaCaja(consultar, sesion);
      return consultarSesion(consultar, contexto,
        identificador(solicitud.params.cajaId), identificador(solicitud.params.id));
    }));

  servidor.get<ParamsCajaSesion>('/:cajaId/sesiones/:id/resumen', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto, sesion) => {
      await permitirLecturaCaja(consultar, sesion);
      return obtenerResumen(consultar, contexto,
        identificador(solicitud.params.cajaId), identificador(solicitud.params.id));
    }));

  servidor.get<ParamsCajaSesion>('/:cajaId/sesiones/:id/movimientos', (solicitud, respuesta) =>
    servidor.permisos.ejecutar(solicitud, respuesta, null, async (consultar, contexto, sesion) => {
      await permitirLecturaCaja(consultar, sesion);
      return listarMovimientos(consultar, contexto,
        identificador(solicitud.params.cajaId), identificador(solicitud.params.id), solicitud.query);
    }));

  servidor.post<ParamsCajaSesion>('/:cajaId/sesiones/:id/movimientos', async (solicitud, respuesta) => {
    const cajaId = identificador(solicitud.params.cajaId);
    const sesionId = identificador(solicitud.params.id);
    const movimiento = await servidor.permisos.ejecutar(solicitud, respuesta, moverCaja, (consultar, contexto) =>
      registrarMovimientoManual(consultar, contexto, cajaId, sesionId, solicitud.body, solicitud.headers['idempotency-key']));
    return respuesta.code(201).send(movimiento);
  });

  servidor.post<ParamsCajaSesion>('/:cajaId/sesiones/:id/arqueos', async (solicitud, respuesta) => {
    const cajaId = identificador(solicitud.params.cajaId);
    const sesionId = identificador(solicitud.params.id);
    const arqueo = await servidor.permisos.ejecutar(solicitud, respuesta, cerrarCaja, (consultar, contexto) =>
      registrarArqueo(consultar, contexto, cajaId, sesionId, solicitud.body, solicitud.headers['idempotency-key']));
    return respuesta.code(201).send(arqueo);
  });

  servidor.post<ParamsCajaSesion>('/:cajaId/sesiones/:id/cierre', async (solicitud, respuesta) => {
    const cajaId = identificador(solicitud.params.cajaId);
    const sesionId = identificador(solicitud.params.id);
    const sesion = await servidor.permisos.ejecutar(solicitud, respuesta, cerrarCaja, (consultar, contexto) =>
      cerrarSesion(consultar, contexto, cajaId, sesionId, solicitud.body, solicitud.headers['idempotency-key']));
    return respuesta.code(200).send(sesion);
  });
}
