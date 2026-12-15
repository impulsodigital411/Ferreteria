import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { promisify } from 'node:util';
import mariadb, { type Connection } from 'mariadb';
import { cargarConfiguracion } from '../../configuracion/configuracion.js';

async function reservarPuertoLocal() {
  const reserva = createServer();
  await new Promise<void>((resolver, rechazar) => {
    reserva.once('error', rechazar);
    reserva.listen(0, '127.0.0.1', resolver);
  });
  const { port } = reserva.address() as AddressInfo;
  await new Promise<void>((resolver) => reserva.close(() => resolver()));
  return port;
}

async function conectarAdministrador(puerto: number, contrasena: string, proceso: ChildProcess) {
  const limite = Date.now() + 15_000;
  while (Date.now() < limite && proceso.exitCode === null) {
    try {
      return await mariadb.createConnection({
        host: '127.0.0.1', port: puerto, user: 'root', password: contrasena,
        charset: 'utf8mb4',
        connectTimeout: 300, socketTimeout: 60_000, multipleStatements: true, logParam: false,
      });
    } catch {
      await esperar(100);
    }
  }
  throw new Error('La instancia local de MariaDB no inició');
}

export async function iniciarMariaDbDePruebas(binarios: string) {
  const temporal = await realpath(tmpdir());
  const carpeta = await realpath(await mkdtemp(join(temporal, 'ferreteria-mariadb-pruebas-')));
  const datos = join(carpeta, 'datos');
  const contrasenaAdministrativa = randomBytes(24).toString('hex');
  const contrasenaAplicacion = randomBytes(24).toString('hex');
  let proceso: ChildProcess | undefined;
  let finProceso: Promise<void> | undefined;
  let administrador: Connection | undefined;

  async function cerrar() {
    await administrador?.end().catch(() => administrador?.destroy());
    proceso?.kill();
    await finProceso;
    if (dirname(carpeta) === temporal && basename(carpeta).startsWith('ferreteria-mariadb-pruebas-')) {
      await rm(carpeta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  }

  try {
    const puerto = await reservarPuertoLocal();
    await promisify(execFile)(join(binarios, 'mysql_install_db.exe'), [
      `--datadir=${datos}`, `--port=${puerto}`, `--password=${contrasenaAdministrativa}`, '--silent',
    ], { windowsHide: true, timeout: 30_000 }).catch(() => {
      throw new Error('No se pudo inicializar el directorio temporal de MariaDB');
    });

    proceso = spawn(join(binarios, 'mysqld.exe'), [
      '--no-defaults', `--basedir=${dirname(resolve(binarios))}`, `--datadir=${datos}`,
      '--bind-address=127.0.0.1', `--port=${puerto}`, '--skip-log-bin',
      `--tmpdir=${carpeta}`,
      '--innodb-buffer-pool-size=32M', '--innodb-log-file-size=16M', '--performance-schema=OFF',
      `--log-error=${join(carpeta, 'instancia.log')}`, `--pid-file=${join(carpeta, 'instancia.pid')}`,
    ], { windowsHide: true, stdio: 'ignore' });
    finProceso = new Promise<void>((resolver) => {
      proceso?.once('error', resolver);
      proceso?.once('close', resolver);
    });

    administrador = await conectarAdministrador(puerto, contrasenaAdministrativa, proceso);
    const [instancia] = await administrador.query<{ datos: string; puerto: number }[]>('SELECT @@datadir AS datos, @@port AS puerto');
    if (resolve(instancia.datos).toLowerCase() !== datos.toLowerCase() || Number(instancia.puerto) !== puerto) {
      throw new Error('MariaDB no corresponde a la instancia local temporal');
    }

    const esquema = await readFile(new URL('../../../../../database/schema.sql', import.meta.url), 'utf8');
    await administrador.query('CREATE DATABASE ferreteria_mya CHARACTER SET utf8mb4 COLLATE utf8mb4_spanish_ci');
    await administrador.query('USE ferreteria_mya');
    await administrador.query(esquema);
    await administrador.query("CREATE USER 'acceso_pruebas'@'127.0.0.1' IDENTIFIED BY ?", [contrasenaAplicacion]);
    await administrador.query("GRANT SELECT ON ferreteria_mya.* TO 'acceso_pruebas'@'127.0.0.1'");
    await administrador.query("GRANT INSERT, UPDATE ON ferreteria_mya.sesiones TO 'acceso_pruebas'@'127.0.0.1'");

    const configuracion = cargarConfiguracion({
      FERRETERIA_DB_HOST: '127.0.0.1', FERRETERIA_DB_PORT: String(puerto),
      FERRETERIA_DB_USER: 'acceso_pruebas', FERRETERIA_DB_PASS: contrasenaAplicacion,
    });
    return { administrador, configuracion, cerrar };
  } catch (error) {
    await cerrar();
    throw error;
  }
}
