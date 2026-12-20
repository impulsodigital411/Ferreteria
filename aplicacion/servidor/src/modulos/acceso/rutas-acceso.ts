import type { FastifyInstance, FastifyReply } from 'fastify';
import type { ConfiguracionServidor } from '../../configuracion/configuracion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';
import type { Credenciales, ServicioSesiones } from './sesiones.js';
import { leerTokenSesion, NOMBRE_COOKIE_SESION, protegerSolicitud } from './solicitud-acceso.js';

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

  if (sucursalId !== undefined && !esIdPersistente(sucursalId)) throw new ErrorHttp(400);

  return { nombreUsuario: nombre, contrasena, sucursalId };
}

function escribirCookie(respuesta: FastifyReply, token: string, duracionSegundos: number, segura: boolean) {
  const atributos = [`${NOMBRE_COOKIE_SESION}=${token}`, 'Path=/api/v1', `Max-Age=${duracionSegundos}`, 'HttpOnly', 'SameSite=Strict'];
  if (segura) atributos.push('Secure');
  respuesta.header('set-cookie', atributos.join('; '));
}

export function registrarRutasAcceso(servidor: FastifyInstance, sesiones: ServicioSesiones, configuracion: ConfiguracionServidor) {
  const intentosPorIp = new Map<string, number>();
  let finVentana = 0;
  let ingresosEnCurso = 0;

  servidor.addHook('onRequest', async (solicitud, respuesta) => {
    protegerSolicitud(solicitud, respuesta, configuracion.origenInterfaz);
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
      const resultado = await sesiones.iniciar(credenciales, leerTokenSesion(solicitud));
      if (resultado.requiereSucursal) {
        return respuesta.code(409).send({ ok: false, codigo: 'conflicto', error: 'Seleccioná una sucursal para ingresar.',
          idSolicitud: solicitud.id, sucursales: resultado.sucursales });
      }
      const { token, sesion } = resultado;
      escribirCookie(respuesta, token, configuracion.acceso.duracionMaximaMinutos * 60,
        configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
      return { ok: true, ...sesion };
    } finally {
      ingresosEnCurso--;
    }
  });

  servidor.post('/logout', async (solicitud, respuesta) => {
    const token = leerTokenSesion(solicitud);
    if (token) await sesiones.cerrar(token);

    escribirCookie(respuesta, '', 0, configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
    return respuesta.code(204).send();
  });

  servidor.get('/sesion', { exposeHeadRoute: false }, async (solicitud, respuesta) => {
    const token = leerTokenSesion(solicitud);
    const sesion = token ? await sesiones.obtener(token) : null;
    if (!sesion) {
      escribirCookie(respuesta, '', 0, configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
      throw new ErrorHttp(401);
    }

    return { ok: true, ...sesion };
  });

  servidor.get('/contexto', { exposeHeadRoute: false }, async (solicitud, respuesta) => {
    const token = leerTokenSesion(solicitud);
    const contexto = token ? await sesiones.contextoAdministrativo(token) : null;
    if (!contexto) {
      escribirCookie(respuesta, '', 0, configuracion.acceso.cookieSegura || solicitud.protocol === 'https');
      throw new ErrorHttp(401);
    }
    return { ok: true, ...contexto };
  });
}
