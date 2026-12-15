import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ConfiguracionServidor } from '../../configuracion/configuracion.js';
import type { ConexionBaseDatos } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { crearServicioSesiones, type Credenciales } from './sesiones.js';

export const CABECERA_CSRF = 'x-proteccion-csrf';
const nombreCookie = 'ferreteria_sesion';
const ventanaIntentosMs = 5 * 60 * 1000;
const limiteIntentos = 10;
const limiteOrigenes = 1024;
const limiteVerificacionesConcurrentes = 2;

function leerCredenciales(cuerpo: unknown): Credenciales {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) throw new ErrorHttp(400);

  const { nombreUsuario, contrasena, sucursalId } = cuerpo as Record<string, unknown>;
  const nombre = typeof nombreUsuario === 'string' ? nombreUsuario.trim() : '';
  if (!nombre || [...nombre].length > 100 || typeof contrasena !== 'string'
    || !contrasena || Buffer.byteLength(contrasena, 'utf8') > 1024) throw new ErrorHttp(400);

  if (sucursalId !== undefined && (typeof sucursalId !== 'string' || !/^[1-9][0-9]{0,19}$/.test(sucursalId)
    || BigInt(sucursalId) > 18_446_744_073_709_551_615n)) throw new ErrorHttp(400);

  return { nombreUsuario: nombre, contrasena, sucursalId };
}

function leerToken(solicitud: FastifyRequest): string | undefined {
  const cookies = solicitud.headers.cookie?.split(';').map((cookie) => cookie.trim()) ?? [];
  const propias = cookies.filter((cookie) => cookie.startsWith(`${nombreCookie}=`));
  if (propias.length !== 1) return undefined;

  const token = propias[0].slice(nombreCookie.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

function escribirCookie(respuesta: FastifyReply, token: string, duracionSegundos: number, segura: boolean) {
  const atributos = [`${nombreCookie}=${token}`, 'Path=/api/v1', `Max-Age=${duracionSegundos}`, 'HttpOnly', 'SameSite=Strict'];
  if (segura) atributos.push('Secure');
  respuesta.header('set-cookie', atributos.join('; '));
}

export function registrarRutasAcceso(servidor: FastifyInstance, conexion: ConexionBaseDatos, configuracion: ConfiguracionServidor) {
  const sesiones = crearServicioSesiones(conexion, configuracion.acceso);
  const intentosPorIp = new Map<string, number>();
  let finVentana = 0;
  let ingresosEnCurso = 0;

  servidor.addHook('onRequest', async (solicitud, respuesta) => {
    respuesta.header('cache-control', 'no-store');
    const origen = solicitud.headers.origin;
    const origenValido = origen === configuracion.origenInterfaz || (origen === undefined && solicitud.method === 'GET');
    if (!origenValido || solicitud.headers[CABECERA_CSRF] !== '1') throw new ErrorHttp(403);
  });

  servidor.post<{ Body: unknown }>('/login', { bodyLimit: 8192 }, async (solicitud, respuesta) => {
    const credenciales = leerCredenciales(solicitud.body);
    const ahora = Date.now();
    if (ahora >= finVentana) {
      intentosPorIp.clear();
      finVentana = ahora + ventanaIntentosMs;
    }

    const intentos = intentosPorIp.get(solicitud.ip);
    if ((intentos ?? 0) >= limiteIntentos || (intentos === undefined && intentosPorIp.size >= limiteOrigenes)) {
      respuesta.header('retry-after', Math.ceil((finVentana - ahora) / 1000));
      throw new ErrorHttp(429);
    }
    if (ingresosEnCurso >= limiteVerificacionesConcurrentes) {
      respuesta.header('retry-after', 1);
      throw new ErrorHttp(429);
    }

    intentosPorIp.set(solicitud.ip, (intentos ?? 0) + 1);
    ingresosEnCurso++;
    try {
      const { token, sesion } = await sesiones.iniciar(credenciales, leerToken(solicitud));
      escribirCookie(respuesta, token, configuracion.acceso.duracionMaximaMinutos * 60,
        configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
      return { ok: true, ...sesion };
    } finally {
      ingresosEnCurso--;
    }
  });

  servidor.post('/logout', async (solicitud, respuesta) => {
    const token = leerToken(solicitud);
    if (token) await sesiones.cerrar(token);

    escribirCookie(respuesta, '', 0, configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
    return respuesta.code(204).send();
  });

  servidor.get('/sesion', { exposeHeadRoute: false }, async (solicitud, respuesta) => {
    const token = leerToken(solicitud);
    const sesion = token ? await sesiones.obtener(token) : null;
    if (!sesion) {
      escribirCookie(respuesta, '', 0, configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
      throw new ErrorHttp(401);
    }

    return { ok: true, ...sesion };
  });
}
