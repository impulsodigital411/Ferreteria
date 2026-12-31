#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const PATRON_MIGRACION = /^[0-9]{3}_[a-z0-9_]+\.sql$/;
const HISTORICAS_PERMITIDAS = new Set(['002_crear_base_erp_ferreteria.sql']);
const PERMISOS_007 = [
  'ventas.anular',
  'ventas.devolver',
  'ventas.ajustar_total',
  'caja.abrir',
  'caja.cerrar',
  'caja.registrar_movimiento',
];

class ErrorVerificacion extends Error {}

function fallar(mensaje) {
  throw new ErrorVerificacion(mensaje);
}

function leerOpciones(argumentos) {
  const opciones = { soloCambios: false };
  for (let indice = 0; indice < argumentos.length; indice += 1) {
    const argumento = argumentos[indice];
    if (argumento === '--solo-cambios') {
      opciones.soloCambios = true;
      continue;
    }
    if (!argumento.startsWith('--') || indice + 1 >= argumentos.length) {
      fallar('Argumentos de verificación de migraciones inválidos');
    }
    opciones[argumento.slice(2)] = argumentos[indice + 1];
    indice += 1;
  }

  const requeridas = opciones.soloCambios
    ? ['repo', 'actual']
    : ['repo', 'actual', 'entorno', 'paquete'];
  for (const nombre of requeridas) {
    if (!opciones[nombre]) fallar(`Falta el argumento --${nombre}`);
  }
  if (opciones.anterior === undefined) fallar('Falta el argumento --anterior');
  return opciones;
}

function ejecutarGit(repo, argumentos) {
  try {
    return execFileSync('git', ['-C', repo, ...argumentos], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).replace(/\r\n/g, '\n');
  } catch {
    fallar('No se pudo consultar el historial de migraciones en el repositorio');
  }
}

function validarCambiosMigraciones(repo, anterior, actual) {
  if (!anterior) return;

  const salida = ejecutarGit(repo, [
    'diff', '--name-status', '--no-renames', anterior, actual, '--', 'database/migraciones',
  ]);
  for (const linea of salida.split('\n').filter(Boolean)) {
    const [estado, ruta] = linea.split('\t');
    if (estado !== 'A') {
      fallar(`La revisión modifica, elimina o renombra una migración existente (${estado} ${ruta})`);
    }
    const prefijo = 'database/migraciones/';
    const nombre = ruta?.startsWith(prefijo) ? ruta.slice(prefijo.length) : '';
    if (!nombre || nombre.includes('/') || !PATRON_MIGRACION.test(nombre)) {
      fallar(`La migración incorporada no tiene un nombre válido: ${ruta}`);
    }
  }
}

function listarMigracionesObjetivo(repo, actual) {
  const salida = ejecutarGit(repo, ['ls-tree', '-r', '--name-only', actual, '--', 'database/migraciones']);
  const prefijo = 'database/migraciones/';
  const nombres = [];
  for (const ruta of salida.split('\n').filter(Boolean)) {
    const nombre = ruta.startsWith(prefijo) ? ruta.slice(prefijo.length) : '';
    if (!nombre || nombre.includes('/') || !PATRON_MIGRACION.test(nombre)) {
      fallar(`La revisión contiene un archivo de migración no reconocido: ${ruta}`);
    }
    nombres.push(nombre);
  }
  return nombres.sort();
}

function leerEsquema(repo, actual) {
  const esquema = ejecutarGit(repo, ['show', `${actual}:database/schema.sql`]);
  if (!esquema.trim()) fallar('La revisión no contiene database/schema.sql');
  return esquema;
}

function extraerNombres(esquema, expresion) {
  return new Set([...esquema.matchAll(expresion)].map((coincidencia) => coincidencia[1]));
}

function extraerPermisos(esquema) {
  const permisos = new Set();
  const bloques = esquema.matchAll(
    /INSERT\s+INTO\s+permisos\s*\(modulo,\s*accion,\s*descripcion\)\s*VALUES([\s\S]*?)ON\s+DUPLICATE\s+KEY\s+UPDATE[^;]*;/gi,
  );
  for (const bloque of bloques) {
    for (const fila of bloque[1].matchAll(/\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,/g)) {
      permisos.add(`${fila[1]}.${fila[2]}`);
    }
  }
  return permisos;
}

function leerConfiguracionBaseDatos(entorno, requerir) {
  let valores;
  try {
    const dotenv = requerir('dotenv');
    const contenido = readFileSync(entorno, 'utf8').replace(/^\uFEFF/, '');
    valores = dotenv.parse(contenido);
  } catch {
    fallar('No se pudo leer la configuración de MariaDB del archivo de entorno');
  }

  const host = (valores.FERRETERIA_DB_HOST ?? '127.0.0.1').trim();
  const usuario = (valores.FERRETERIA_DB_USER ?? '').trim();
  const contrasena = valores.FERRETERIA_DB_PASS ?? '';
  const base = (valores.FERRETERIA_DB_NAME ?? 'ferreteria_mya').trim();
  const puertoTexto = (valores.FERRETERIA_DB_PORT ?? '3306').trim();
  const puerto = /^\d+$/.test(puertoTexto) ? Number(puertoTexto) : 0;

  if (!usuario || usuario.toLowerCase() === 'root' || !contrasena || base !== 'ferreteria_mya'
    || !host || /[;\x00-\x20]/.test(host) || !Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    fallar('El archivo de entorno no contiene una configuración válida de MariaDB para verificar migraciones');
  }

  return { host, port: puerto, user: usuario, password: contrasena, database: base };
}

function codigoError(error) {
  return error && typeof error === 'object' && 'code' in error ? String(error.code) : 'sin código';
}

async function conBaseDatos(configuracion, mariadb, operacion) {
  let conexion;
  try {
    conexion = await mariadb.createConnection({
      ...configuracion,
      connectTimeout: 5000,
      socketTimeout: 10_000,
      multipleStatements: false,
      logParam: false,
    });
  } catch (error) {
    fallar(`No se pudo conectar a MariaDB para verificar migraciones (${codigoError(error)})`);
  }

  try {
    await conexion.query('START TRANSACTION READ ONLY');
    return await operacion(async (consulta, parametros = []) => conexion.query(consulta, parametros));
  } catch (error) {
    if (error instanceof ErrorVerificacion) throw error;
    fallar(`No se pudo verificar el estado de MariaDB (${codigoError(error)})`);
  } finally {
    await conexion.query('ROLLBACK').catch(() => {});
    await conexion.end().catch(() => {});
  }
}

function compararConjuntos(esperados, reales, descripcion) {
  const faltantes = [...esperados].filter((nombre) => !reales.has(nombre)).sort();
  const sobrantes = [...reales].filter((nombre) => !esperados.has(nombre)).sort();
  if (faltantes.length > 0) {
    fallar(`Faltan ${descripcion} en MariaDB: ${faltantes.join(', ')}`);
  }
  if (sobrantes.length > 0) {
    fallar(`MariaDB contiene ${descripcion} no incluidas en la revisión: ${sobrantes.join(', ')}`);
  }
}

async function verificarEstructurasEspecificas(migraciones, consultar) {
  if (migraciones.includes('005_habilitar_administracion.sql')) {
    const columnas = await consultar(`
      SELECT COLUMN_NAME AS nombre
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sesiones'
        AND COLUMN_NAME = 'sucursal_activa_desde'
    `);
    if (columnas.length !== 1) {
      fallar('Falta la columna sesiones.sucursal_activa_desde requerida por la migración 005');
    }
  }

  if (migraciones.includes('006_crear_inventario.sql')) {
    const unidades = await consultar("SELECT codigo FROM unidades WHERE codigo IN ('u', 'kg', 'm')");
    const codigos = new Set(unidades.map((fila) => String(fila.codigo)));
    const faltantes = ['u', 'kg', 'm'].filter((codigo) => !codigos.has(codigo));
    if (faltantes.length > 0) {
      fallar(`Faltan unidades base requeridas por la migración 006: ${faltantes.join(', ')}`);
    }
  }

  if (migraciones.includes('007_crear_ventas_y_caja.sql')) {
    const [filaTabla] = await consultar('SHOW CREATE TABLE movimientos_stock');
    const ddl = Object.values(filaTabla ?? {}).find((valor) => typeof valor === 'string' && valor.includes('CREATE TABLE')) ?? '';
    if (!/`?devolucion_lote_id`?\s+bigint(?:\(\d+\))?\s+unsigned/i.test(ddl)) {
      fallar('Falta la columna movimientos_stock.devolucion_lote_id requerida por la migración 007');
    }
    if (!/`?tipo`?\s+enum\([^)]*'salida'[^)]*'reingreso'/i.test(ddl)) {
      fallar('La columna movimientos_stock.tipo no admite salida y reingreso requeridos por la migración 007');
    }
    if (!/UNIQUE KEY `?uq_movimientos_stock_devolucion_lote`?\s*\(`?devolucion_lote_id`?\)/i.test(ddl)) {
      fallar('Falta el índice único uq_movimientos_stock_devolucion_lote requerido por la migración 007');
    }
    if (!/CONSTRAINT `?ck_movimientos_stock_tipo`?\s+CHECK/i.test(ddl)
      || !ddl.toLowerCase().includes('salida') || !ddl.toLowerCase().includes('reingreso')
      || !ddl.includes('devolucion_lote_id')) {
      fallar('Falta o no coincide la restricción ck_movimientos_stock_tipo requerida por la migración 007');
    }
    if (!/CONSTRAINT `?fk_movimientos_stock_devolucion_lote`?\s+FOREIGN KEY/i.test(ddl)
      || !/REFERENCES `?devolucion_lotes`?/i.test(ddl)) {
      fallar('Falta la clave foránea fk_movimientos_stock_devolucion_lote requerida por la migración 007');
    }

    const permisos = await consultar('SELECT CONCAT(modulo, \'.\', accion) AS clave FROM permisos');
    const claves = new Set(permisos.map((fila) => String(fila.clave)));
    const faltantes = PERMISOS_007.filter((clave) => !claves.has(clave));
    if (faltantes.length > 0) {
      fallar(`Faltan permisos requeridos por la migración 007: ${faltantes.join(', ')}`);
    }
  }
}

async function verificarBaseDatos(opciones, migraciones, esquema, requerir) {
  const tablasEsperadas = extraerNombres(
    esquema,
    /^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([A-Za-z0-9_]+)`?/gim,
  );
  const disparadoresEsperados = extraerNombres(
    esquema,
    /^\s*CREATE\s+TRIGGER\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([A-Za-z0-9_]+)`?/gim,
  );
  const permisosEsperados = extraerPermisos(esquema);
  const configuracion = leerConfiguracionBaseDatos(opciones.entorno, requerir);
  const mariadb = requerir('mariadb');

  return conBaseDatos(configuracion, mariadb, async (consultar) => {
    const historial = await consultar('SELECT nombre FROM _migraciones');
    const aplicadas = new Set(historial.map((fila) => String(fila.nombre)));
    const pendientes = migraciones.filter((nombre) => !aplicadas.has(nombre));
    if (pendientes.length > 0) {
      fallar(`Migraciones pendientes en MariaDB: ${pendientes.join(', ')}`);
    }
    const objetivo = new Set(migraciones);
    const noReconocidas = [...aplicadas]
      .filter((nombre) => !objetivo.has(nombre) && !HISTORICAS_PERMITIDAS.has(nombre))
      .sort();
    if (noReconocidas.length > 0) {
      fallar(`MariaDB registra migraciones no incluidas en la revisión: ${noReconocidas.join(', ')}`);
    }

    const tablas = await consultar(`
      SELECT TABLE_NAME AS nombre, ENGINE AS motor
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
    `);
    const nombresTablas = new Set(tablas.map((fila) => String(fila.nombre)));
    compararConjuntos(tablasEsperadas, nombresTablas, 'tablas');
    const noInnodb = tablas.filter((fila) => String(fila.motor) !== 'InnoDB').map((fila) => String(fila.nombre));
    if (noInnodb.length > 0) {
      fallar(`Tablas que no usan InnoDB: ${noInnodb.sort().join(', ')}`);
    }

    const disparadores = await consultar(`
      SELECT TRIGGER_NAME AS nombre
      FROM information_schema.TRIGGERS
      WHERE TRIGGER_SCHEMA = DATABASE()
    `);
    const nombresDisparadores = new Set(disparadores.map((fila) => String(fila.nombre)));
    let disparadoresVerificados = true;
    if (disparadores.length === 0 && disparadoresEsperados.size > 0) {
      const concesiones = await consultar('SHOW GRANTS FOR CURRENT_USER()');
      const textoConcesiones = concesiones.map((fila) => Object.values(fila).join(' ')).join('\n');
      if (!/\bALL\s+PRIVILEGES\b|\bTRIGGER\b/i.test(textoConcesiones)) {
        disparadoresVerificados = false;
      }
    }
    if (disparadoresVerificados) {
      compararConjuntos(disparadoresEsperados, nombresDisparadores, 'disparadores');
    }

    const permisos = await consultar('SELECT CONCAT(modulo, \'.\', accion) AS clave FROM permisos');
    const clavesPermisos = new Set(permisos.map((fila) => String(fila.clave)));
    const faltantesPermisos = [...permisosEsperados].filter((clave) => !clavesPermisos.has(clave)).sort();
    if (faltantesPermisos.length > 0) {
      fallar(`Faltan permisos del catálogo en MariaDB: ${faltantesPermisos.join(', ')}`);
    }

    await verificarEstructurasEspecificas(migraciones, consultar);

    return {
      migraciones: migraciones.length,
      tablas: nombresTablas.size,
      disparadores: disparadoresVerificados ? nombresDisparadores.size : null,
      permisosRequeridos: permisosEsperados.size,
      permisosRegistrados: clavesPermisos.size,
    };
  });
}

async function main() {
  const opciones = leerOpciones(process.argv.slice(2));
  validarCambiosMigraciones(opciones.repo, opciones.anterior, opciones.actual);
  if (opciones.soloCambios) return;

  const migraciones = listarMigracionesObjetivo(opciones.repo, opciones.actual);
  const esquema = leerEsquema(opciones.repo, opciones.actual);
  const requerir = createRequire(resolve(opciones.paquete));
  const resultado = await verificarBaseDatos(opciones, migraciones, esquema, requerir);
  const disparadores = resultado.disparadores === null
    ? 'disparadores no verificables con los privilegios de la cuenta'
    : `${resultado.disparadores} disparadores`;
  console.log(
    `OK migraciones: ${resultado.migraciones} registradas, ${resultado.tablas} tablas InnoDB, `
    + `${disparadores}, ${resultado.permisosRequeridos} permisos requeridos `
    + `(${resultado.permisosRegistrados} en catálogo)`,
  );
}

main().catch((error) => {
  const mensaje = error instanceof Error ? error.message : 'Falló la verificación de migraciones';
  console.error(`ERROR: ${mensaje}`);
  process.exitCode = 1;
});
