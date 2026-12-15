import Fastify, { LogController } from 'fastify';
import cors from '@fastify/cors';
import { randomUUID } from 'node:crypto';
import { cargarConfiguracion } from './configuracion/configuracion.js';
import { crearConexion } from './infraestructura/conexion.js';
import { registrarErroresHttp, responderErrorHttp } from './infraestructura/errores-http.js';
import { registrarRutaSalud } from './rutas/ruta-salud.js';

export async function construirServidor(configuracion = cargarConfiguracion()) {
  const servidor = Fastify({
    logger: true,
    logController: new LogController({ disableRequestLogging: true }),
    requestIdHeader: false,
    genReqId: () => randomUUID(),
    frameworkErrors: responderErrorHttp,
  });

  servidor.addHook('onRequest', async (solicitud, respuesta) => {
    respuesta.header('x-request-id', solicitud.id);
  });

  servidor.addHook('onResponse', async (solicitud, respuesta) => {
    const nivel = respuesta.statusCode >= 500 ? 'error' : 'info';
    solicitud.log[nivel]({ metodo: solicitud.method, estado: respuesta.statusCode }, 'Solicitud procesada');
  });

  const conexion = crearConexion(configuracion.baseDatos, () => {
    servidor.log.warn('No se pudo abrir una conexión del pool de MariaDB');
  });
  if (!configuracion.baseDatos) servidor.log.warn('Configuración de MariaDB ausente o inválida');
  servidor.addHook('onClose', () => conexion.cerrar());

  await servidor.register(cors, {
    origin: configuracion.origenInterfaz,
    exposedHeaders: ['x-request-id'],
  });

  registrarErroresHttp(servidor);
  registrarRutaSalud(servidor, conexion);

  return { servidor, configuracion };
}
