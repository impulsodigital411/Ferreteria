import mariadb from 'mariadb';
import { NOMBRE_BASE_DATOS, type ConfiguracionBaseDatos } from '../configuracion/configuracion.js';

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

  async function consultar<Resultado>(sentencia: string, parametros: readonly unknown[] = []): Promise<Resultado> {
    if (!pool || !configuracion || cierre) throw new Error('Conexión a MariaDB no disponible');

    return pool.query<Resultado>({ sql: sentencia, timeout: configuracion.tiempoConsultaMs }, parametros);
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

  return { consultar, comprobarDisponibilidad, cerrar };
}

export type ConexionBaseDatos = ReturnType<typeof crearConexion>;
