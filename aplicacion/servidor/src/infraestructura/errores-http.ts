import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

const errores = {
  400: { codigo: 'solicitud_invalida', mensaje: 'Solicitud inválida' },
  401: { codigo: 'no_autenticado', mensaje: 'Autenticación requerida' },
  403: { codigo: 'acceso_denegado', mensaje: 'Acceso denegado' },
  404: { codigo: 'no_encontrado', mensaje: 'Ruta no encontrada' },
  409: { codigo: 'conflicto', mensaje: 'La solicitud produjo un conflicto' },
  413: { codigo: 'archivo_demasiado_grande', mensaje: 'Archivo demasiado grande' },
  415: { codigo: 'formato_no_admitido', mensaje: 'Formato no admitido' },
  429: { codigo: 'demasiados_intentos', mensaje: 'Demasiados intentos de ingreso' },
  500: { codigo: 'error_interno', mensaje: 'Error interno del servidor' },
  503: { codigo: 'servicio_no_disponible', mensaje: 'Servicio temporalmente no disponible' },
};

const catalogo: Partial<Record<number, { codigo: string; mensaje: string }>> = errores;

export class ErrorHttp extends Error {
  constructor(readonly statusCode: keyof typeof errores) {
    super(errores[statusCode].mensaje);
  }
}

function responderError(estado: number, solicitud: FastifyRequest, respuesta: FastifyReply) {
  const error = catalogo[estado] ?? (estado < 500 ? errores[400] : errores[500]);

  return respuesta.header('x-request-id', solicitud.id).code(estado).send({
    ok: false,
    codigo: error.codigo,
    error: error.mensaje,
    idSolicitud: solicitud.id,
  });
}

export function responderErrorHttp(error: unknown, solicitud: FastifyRequest, respuesta: FastifyReply) {
  const estado = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined;
  const estadoValido = typeof estado === 'number' && Number.isInteger(estado) && estado >= 400 && estado < 600;
  return responderError(estadoValido ? estado : 500, solicitud, respuesta);
}

export function registrarErroresHttp(servidor: FastifyInstance): void {
  servidor.setNotFoundHandler((solicitud, respuesta) => responderError(404, solicitud, respuesta));
  servidor.setErrorHandler(responderErrorHttp);
}
