import mariadb from 'mariadb';
import { NOMBRE_BASE_DATOS, type ConfiguracionBaseDatos } from '../configuracion/configuracion.js';

export type Consultar = <Resultado>(sentencia: string, parametros?: readonly unknown[]) => Promise<Resultado>;

const transaccionesActivas = new WeakSet<Consultar>();

export function esTransaccionActiva(consultar: Consultar): boolean {
  return transaccionesActivas.has(consultar);
}

class ConexionNoDisponible extends Error {
  readonly statusCode = 503;

  constructor() {
    super('Conexión a MariaDB no disponible');
  }
}

function propagarErrorConexion(error: unknown): never {
  if (error && typeof error === 'object' && (('fatal' in error && error.fatal === true)
    || ('code' in error && error.code === 'ER_GET_CONNECTION_TIMEOUT'))) {
    throw new ConexionNoDisponible();
  }
  throw error;
}

export function crearConexion(configuracion: ConfiguracionBaseDatos | null, registrarFallo: () => void) {
  const pool = configuracion && mariadb.createPool({
    host: configuracion.host,
    port: configuracion.puerto,
    database: NOMBRE_BASE_DATOS,
    user: configuracion.usuario,
    password: configuracion.contrasena,
    connectionLimit: configuracion.limiteConexiones,
    minimumIdle: 0,
    connectTimeout: configuracion.tiempoConexionMs,
    acquireTimeout: configuracion.tiempoEsperaMs,
    socketTimeout: configuracion.tiempoSocketMs,
    logParam: false,
    multipleStatements: false,
  });

  pool?.on('error', registrarFallo);
  let cierre: Promise<void> | undefined;

  function obtenerPool() {
    if (!pool || cierre) throw new ConexionNoDisponible();
    return pool;
  }

  const tiempoConsulta = configuracion?.tiempoConsultaMs;

  async function consultar<Resultado>(sentencia: string, parametros: readonly unknown[] = []): Promise<Resultado> {
    return obtenerPool().query<Resultado>({ sql: sentencia, timeout: tiempoConsulta }, parametros).catch(propagarErrorConexion);
  }

  async function enTransaccion<Resultado>(operacion: (consultarEnTransaccion: Consultar) => Promise<Resultado>): Promise<Resultado> {
    const conexion = await obtenerPool().getConnection().catch(() => { throw new ConexionNoDisponible(); });
    const consultarEnTransaccion: Consultar = (sentencia, parametros = []) => {
      return conexion.query({ sql: sentencia, timeout: tiempoConsulta }, parametros);
    };

    try {
      await conexion.beginTransaction();
      transaccionesActivas.add(consultarEnTransaccion);
      const resultado = await operacion(consultarEnTransaccion);
      transaccionesActivas.delete(consultarEnTransaccion);
      await conexion.commit();
      return resultado;
    } catch (error) {
      await conexion.rollback().catch(() => conexion.destroy());
      propagarErrorConexion(error);
    } finally {
      transaccionesActivas.delete(consultarEnTransaccion);
      await conexion.release().catch(() => conexion.destroy());
    }
  }

  async function comprobarDisponibilidad(): Promise<boolean> {
    const filas = await consultar<{ disponible: number }[]>(
      'SELECT 1 AS disponible WHERE DATABASE() = ?',
      [NOMBRE_BASE_DATOS],
    );
    return filas.length === 1;
  }

  function cerrar(): Promise<void> {
    return cierre ??= pool?.end() ?? Promise.resolve();
  }

  return { consultar, enTransaccion, comprobarDisponibilidad, cerrar };
}

export type ConexionBaseDatos = ReturnType<typeof crearConexion>;
