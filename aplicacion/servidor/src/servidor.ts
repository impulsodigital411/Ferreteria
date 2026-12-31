import Fastify, { LogController } from 'fastify';
import cors from '@fastify/cors';
import { randomUUID } from 'node:crypto';
import { cargarConfiguracion } from './configuracion/configuracion.js';
import { crearConexion } from './infraestructura/conexion.js';
import { registrarErroresHttp, responderErrorHttp } from './infraestructura/errores-http.js';
import { registrarRutaSalud } from './rutas/ruta-salud.js';
import { registrarRutasAcceso } from './modulos/acceso/rutas-acceso.js';
import { crearServicioSesiones } from './modulos/acceso/sesiones.js';
import { CABECERA_CSRF } from './modulos/acceso/solicitud-acceso.js';
import { crearGuardasPermisos } from './modulos/permisos/guardas.js';
import { registrarRutasPerfiles } from './modulos/perfiles/rutas-perfiles.js';
import { registrarRutasUsuarios } from './modulos/usuarios/rutas-usuarios.js';
import { registrarRutasSucursales } from './modulos/sucursales/rutas-sucursales.js';
import { registrarRutasConfiguraciones } from './modulos/configuraciones/rutas-configuraciones.js';
import { registrarRutasProveedores } from './modulos/proveedores/rutas-proveedores.js';
import { registrarRutasCompras } from './modulos/compras/rutas-compras.js';
import { registrarRutasInventario } from './modulos/inventario/rutas-inventario.js';
import { registrarRutasPrecios } from './modulos/precios/rutas-precios.js';
import { registrarRutasCajas } from './modulos/cajas/rutas-cajas.js';
import { registrarRutasVentas } from './modulos/ventas/rutas-ventas.js';
import { registrarInterfazEstatica } from './interfaz/archivos-estaticos.js';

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
  const sesiones = crearServicioSesiones(conexion, configuracion.acceso);
  servidor.decorate('permisos', crearGuardasPermisos(conexion, sesiones, configuracion));

  await servidor.register(cors, {
    origin: [configuracion.origenInterfaz],
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['content-type', CABECERA_CSRF, 'idempotency-key'],
    exposedHeaders: ['x-request-id', 'location', 'content-disposition'],
  });

  registrarErroresHttp(servidor);
  registrarRutaSalud(servidor, conexion, configuracion);
  await servidor.register(async (modulo) => {
    registrarRutasAcceso(modulo, sesiones, configuracion);
  }, { prefix: '/api/v1/acceso' });
  await servidor.register(async modulo => registrarRutasUsuarios(modulo), { prefix: '/api/v1/usuarios' });
  await servidor.register(async modulo => registrarRutasPerfiles(modulo), { prefix: '/api/v1/perfiles' });
  await servidor.register(async modulo => registrarRutasSucursales(modulo, sesiones), { prefix: '/api/v1/sucursales' });
  await servidor.register(async modulo => registrarRutasConfiguraciones(modulo), { prefix: '/api/v1/configuraciones' });
  await servidor.register(async modulo => registrarRutasProveedores(modulo), { prefix: '/api/v1/proveedores' });
  await servidor.register(async modulo => registrarRutasCompras(modulo, configuracion.almacenamientoAdjuntos.directorio),
    { prefix: '/api/v1/compras' });
  await servidor.register(async modulo => registrarRutasInventario(modulo), { prefix: '/api/v1/inventario' });
  await servidor.register(async modulo => registrarRutasPrecios(modulo), { prefix: '/api/v1/precios' });
  await servidor.register(async modulo => registrarRutasCajas(modulo), { prefix: '/api/v1/cajas' });
  await servidor.register(async modulo => registrarRutasVentas(modulo), { prefix: '/api/v1/ventas' });
  if (configuracion.interfaz.directorio) {
    await registrarInterfazEstatica(servidor, configuracion.interfaz.directorio);
  }

  return { servidor, configuracion };
}
