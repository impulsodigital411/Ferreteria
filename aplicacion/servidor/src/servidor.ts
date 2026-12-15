import Fastify from 'fastify';
import cors from '@fastify/cors';
import { cargarConfiguracion } from './configuracion/configuracion.js';
import { registrarRutaSalud } from './rutas/ruta-salud.js';

export async function construirServidor() {
  const configuracion = cargarConfiguracion();
  const servidor = Fastify({
    logger: true,
  });

  await servidor.register(cors, {
    origin: configuracion.origenInterfaz,
  });

  registrarRutaSalud(servidor);

  servidor.setNotFoundHandler((solicitud, respuesta) => {
    respuesta.code(404).send({
      ok: false,
      error: 'Ruta no encontrada',
      ruta: solicitud.url,
    });
  });

  servidor.setErrorHandler((error: unknown, _solicitud, respuesta) => {
    servidor.log.error(error);
    const errorTipado = error as { statusCode?: number; message?: string };
    const codigoEstado = typeof errorTipado.statusCode === 'number' ? errorTipado.statusCode : 500;
    const mensaje = codigoEstado >= 500
      ? 'Error interno del servidor'
      : (errorTipado.message || 'Solicitud inválida');
    respuesta.code(codigoEstado).send({
      ok: false,
      error: mensaje,
    });
  });

  return { servidor, configuracion };
}
