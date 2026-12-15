import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorHttp } from '../../infraestructura/errores-http.js';

export const CABECERA_CSRF = 'x-proteccion-csrf';
export const NOMBRE_COOKIE_SESION = 'ferreteria_sesion';

export function leerTokenSesion(solicitud: FastifyRequest): string | undefined {
  const prefijo = `${NOMBRE_COOKIE_SESION}=`;
  const cookies = solicitud.headers.cookie?.split(';').map((cookie) => cookie.trim()) ?? [];
  const propias = cookies.filter((cookie) => cookie.startsWith(prefijo));
  if (propias.length !== 1) return undefined;

  const token = propias[0].slice(prefijo.length);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

export function protegerSolicitud(solicitud: FastifyRequest, respuesta: FastifyReply, origenInterfaz: string): void {
  respuesta.header('cache-control', 'no-store');
  const origen = solicitud.headers.origin;
  const origenValido = origen === origenInterfaz || (origen === undefined && solicitud.method === 'GET');
  if (!origenValido || solicitud.headers[CABECERA_CSRF] !== '1') throw new ErrorHttp(403);
}
