import { readFile } from 'node:fs/promises';
import type { Connection } from 'mariadb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { iniciarMariaDbDePruebas } from '../modulos/acceso/mariadb-pruebas.js';
import { CATALOGO_PERMISOS } from '../modulos/permisos/catalogo.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const nombreEstructura = '003_crear_base_operativa.sql';
const nombreDatos = '004_cargar_perfiles_y_permisos.sql';
const nombreAdministracion = '005_habilitar_administracion.sql';
const nombreInventario = '006_crear_inventario.sql';
const nombreVentasCaja = '007_crear_ventas_y_caja.sql';
const historial = 'SELECT id, nombre, CAST(aplicada_en AS CHAR) AS aplicada_en FROM _migraciones ORDER BY id';
const perfilesIniciales = ['administrador', 'deposito', 'encargado', 'vendedor'];
const concesionesIniciales = {
  deposito: ['catalogo.consultar', 'inventario.consultar', 'inventario.consultar_otras_sucursales'],
  encargado: ['auditoria.consultar_simple', 'caja.cobrar', 'catalogo.consultar', 'inventario.ajustar',
    'inventario.consultar', 'inventario.consultar_otras_sucursales', 'ventas.registrar'],
  vendedor: ['caja.cobrar', 'catalogo.consultar', 'inventario.consultar', 'inventario.consultar_otras_sucursales', 'ventas.registrar'],
};

async function leerDatosIniciales(conexion: Connection) {
  const perfiles = await conexion.query<{ codigo: string; nombre: string; activo: number }[]>(
    'SELECT codigo, nombre, activo FROM perfiles ORDER BY codigo');
  const permisos = await conexion.query<{ clave: string; descripcion: string }[]>(
    "SELECT CONCAT(modulo, '.', accion) AS clave, descripcion FROM permisos ORDER BY modulo, accion");
  const concesiones = await conexion.query<{ perfil: string; permiso: string; efecto: string }[]>(`
    SELECT p.codigo AS perfil, CONCAT(c.modulo, '.', c.accion) AS permiso, pp.efecto
    FROM perfil_permisos AS pp JOIN perfiles AS p ON p.id = pp.perfil_id JOIN permisos AS c ON c.id = pp.permiso_id
    ORDER BY p.codigo, c.modulo, c.accion`);
  return { perfiles, permisos, concesiones };
}

async function leerDefiniciones(conexion: Connection) {
  const tablas = await conexion.query<{ nombre: string; motor: string }[]>(`
    SELECT TABLE_NAME AS nombre, ENGINE AS motor FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME`);
  const definiciones = await Promise.all(tablas.map(async ({ nombre, motor }) => {
    const [fila] = await conexion.query<{ 'Create Table': string }[]>(`SHOW CREATE TABLE \`${nombre}\``);
    return { nombre, motor, ddl: fila['Create Table'].replace(/ AUTO_INCREMENT=\d+/g, '') };
  }));
  const disparadores = await conexion.query(`SELECT TRIGGER_NAME, EVENT_MANIPULATION, EVENT_OBJECT_TABLE, ACTION_STATEMENT
    FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() ORDER BY TRIGGER_NAME`);
  return { definiciones, disparadores };
}

describe.runIf(Boolean(binarios))('instalación limpia y migración incremental en MariaDB aislada', () => {
  let base: Awaited<ReturnType<typeof iniciarMariaDbDePruebas>>;
  let estructura: string;
  let datosIniciales: string;
  let administracion: string;
  let inventario: string;
  let ventasCaja: string;

  beforeAll(async () => {
    base = await iniciarMariaDbDePruebas(binarios!);
    [estructura, datosIniciales, administracion, inventario, ventasCaja] = await Promise.all(
      [nombreEstructura, nombreDatos, nombreAdministracion, nombreInventario, nombreVentasCaja].map(nombre =>
        readFile(new URL(`../../../../database/migraciones/${nombre}`, import.meta.url), 'utf8')));
  }, 55_000);
  afterAll(async () => base?.cerrar());

  async function prepararInstalacionAnterior(nombre: 'actualizacion' | 'personalizacion' | 'reversion') {
    const conexion = base.administrador;
    const [registro] = await conexion.query<{ 'Create Table': string }[]>('SHOW CREATE TABLE ferreteria_mya._migraciones');
    await conexion.query(`CREATE DATABASE ${nombre} CHARACTER SET utf8mb4 COLLATE utf8mb4_spanish_ci`);
    await conexion.query(`USE ${nombre}`);
    await conexion.query(registro['Create Table']);
    await conexion.query("INSERT INTO _migraciones (id, nombre, aplicada_en) VALUES (2, '002_crear_base_erp_ferreteria.sql', '2026-12-03 15:08:30')");
    await conexion.query(estructura);
    await conexion.query('INSERT INTO _migraciones (nombre) VALUES (?)', [nombreEstructura]);
    return conexion;
  }

  it('instala las tablas, el catálogo y las 15 concesiones aprobadas en una base vacía', async () => {
    const conexion = base.administrador;
    await conexion.query('USE ferreteria_mya');
    const { perfiles, permisos, concesiones } = await leerDatosIniciales(conexion);
    expect(perfiles.map(({ codigo }) => codigo)).toEqual(perfilesIniciales);
    expect(permisos).toEqual(Object.entries(CATALOGO_PERMISOS).sort(([izquierda], [derecha]) => izquierda.localeCompare(derecha))
      .map(([clave, { descripcion }]) => ({ clave, descripcion })));
    expect(concesiones).toEqual(Object.entries(concesionesIniciales).flatMap(([perfil, claves]) =>
      claves.map(permiso => ({ perfil, permiso, efecto: 'conceder' }))));
    const registros = await conexion.query<{ nombre: string }[]>(historial);
    expect(registros.map(({ nombre }) => nombre)).toEqual([nombreEstructura, nombreDatos, nombreAdministracion, nombreInventario, nombreVentasCaja]);
    const { definiciones, disparadores } = await leerDefiniciones(conexion);
    expect(definiciones).toHaveLength(43);
    expect(definiciones.every(({ motor }) => motor === 'InnoDB')).toBe(true);
    expect(disparadores).toHaveLength(37);
    const [conteos] = await conexion.query<{ usuarios: bigint; excepciones: bigint }[]>(`
      SELECT (SELECT COUNT(*) FROM usuarios) AS usuarios, (SELECT COUNT(*) FROM usuario_permisos) AS excepciones`);
    expect(Number(conteos.usuarios)).toBe(0);
    expect(Number(conteos.excepciones)).toBe(0);
  });

  it('actualiza hasta 007 con la misma estructura y datos y conserva el historial y las excepciones anteriores', async () => {
    const conexion = base.administrador;
    await conexion.query('USE ferreteria_mya');
    const limpia = await leerDatosIniciales(conexion);
    const definiciones = await leerDefiniciones(conexion);
    const unidades = await conexion.query('SELECT codigo, nombre, dimension, escala FROM unidades ORDER BY codigo');
    expect(unidades).toEqual([
      { codigo: 'kg', nombre: 'Kilogramo', dimension: 'masa', escala: 4 },
      { codigo: 'm', nombre: 'Metro', dimension: 'longitud', escala: 4 },
      { codigo: 'u', nombre: 'Unidad', dimension: 'conteo', escala: 0 },
    ]);
    await prepararInstalacionAnterior('actualizacion');

    const previo = await conexion.query<{ nombre: string }[]>(historial);
    await conexion.query(datosIniciales);
    expect(await conexion.query(historial)).toEqual(previo);

    await conexion.query('INSERT INTO _migraciones (nombre) VALUES (?)', [nombreDatos]);
    await conexion.query("INSERT INTO sucursales (codigo, nombre) VALUES ('MIG', 'Migración')");
    await conexion.query("INSERT INTO usuarios (perfil_id, nombre_usuario, nombre, contrasena_hash) SELECT id, 'anterior', 'Anterior', 'huella-prueba' FROM perfiles WHERE codigo = 'vendedor'");
    await conexion.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (1, 1)');
    await conexion.query('INSERT INTO sesiones (usuario_id, sucursal_activa_id, token_hash, expira_en) VALUES (1, 1, UNHEX(REPEAT(\'00\', 32)), UTC_TIMESTAMP(6) + INTERVAL 1 HOUR)');
    await conexion.query(administracion);
    await conexion.query(administracion);
    await conexion.query('INSERT INTO _migraciones (nombre) VALUES (?)', [nombreAdministracion]);
    await conexion.query("INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto) SELECT 1, id, 'denegar' FROM permisos WHERE modulo='inventario' AND accion='ajustar'");
    const excepciones = await conexion.query('SELECT * FROM usuario_permisos');
    const sesiones = await conexion.query('SELECT * FROM sesiones');
    const hastaAdministracion = await conexion.query(historial);
    await conexion.query(inventario);
    await conexion.query(inventario);
    expect(await conexion.query(historial)).toEqual(hastaAdministracion);
    expect(await conexion.query('SELECT * FROM usuario_permisos')).toEqual(excepciones);
    expect(await conexion.query('SELECT * FROM sesiones')).toEqual(sesiones);
    const [sesion] = await conexion.query<{ sucursal_activa_desde: null }[]>('SELECT sucursal_activa_desde FROM sesiones WHERE id = 1');
    expect(sesion.sucursal_activa_desde).toBeNull();
    await conexion.query('INSERT INTO _migraciones (nombre) VALUES (?)', [nombreInventario]);
    const hastaInventario = await conexion.query(historial);
    await conexion.query(ventasCaja);
    await conexion.query(ventasCaja);
    expect(await conexion.query(historial)).toEqual(hastaInventario);
    expect(await leerDatosIniciales(conexion)).toEqual(limpia);
    expect(await leerDefiniciones(conexion)).toEqual(definiciones);
    expect(await conexion.query('SELECT codigo, nombre, dimension, escala FROM unidades ORDER BY codigo')).toEqual(unidades);
    await conexion.query('INSERT INTO _migraciones (nombre) VALUES (?)', [nombreVentasCaja]);
    const actualizado = await conexion.query<{ nombre: string }[]>(historial);
    expect(actualizado.slice(0, -4)).toEqual(previo);
    expect(actualizado.slice(-4).map(({ nombre }) => nombre)).toEqual([
      nombreDatos, nombreAdministracion, nombreInventario, nombreVentasCaja,
    ]);
  });

  it('preserva perfiles, concesiones y excepciones existentes al aplicar y reintentar 004', async () => {
    const conexion = await prepararInstalacionAnterior('personalizacion');
    await conexion.query("INSERT INTO perfiles (id, codigo, nombre, activo) VALUES (100, 'vendedor', 'Mostrador personalizado', 0), (101, 'personalizado', 'Perfil de prueba', 1)");
    await conexion.query("INSERT INTO permisos (id, modulo, accion, descripcion) VALUES (100, 'caja', 'cobrar', 'Cobro personalizado'), (101, 'prueba', 'consultar', 'Regla local')");
    await conexion.query("INSERT INTO perfil_permisos (perfil_id, permiso_id, efecto) VALUES (100, 100, 'denegar'), (101, 101, 'conceder')");
    await conexion.query("INSERT INTO usuarios (perfil_id, nombre_usuario, nombre, contrasena_hash) VALUES (100, 'usuario-prueba', 'Usuario de prueba', 'huella-ficticia')");
    await conexion.query("INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto) SELECT id, 100, 'conceder' FROM usuarios WHERE nombre_usuario = 'usuario-prueba'");
    const excepciones = await conexion.query('SELECT usuario_id, permiso_id, efecto FROM usuario_permisos');
    const previo = await conexion.query(historial);

    await conexion.query(datosIniciales);
    const resultado = await leerDatosIniciales(conexion);
    expect(resultado.perfiles).toContainEqual({ codigo: 'vendedor', nombre: 'Mostrador personalizado', activo: 0 });
    expect(resultado.perfiles).toHaveLength(5);
    expect(resultado.permisos).toContainEqual({ clave: 'caja.cobrar', descripcion: 'Cobro personalizado' });
    expect(resultado.permisos).toHaveLength(17);
    expect(resultado.concesiones).toContainEqual({ perfil: 'vendedor', permiso: 'caja.cobrar', efecto: 'denegar' });
    expect(resultado.concesiones).toContainEqual({ perfil: 'personalizado', permiso: 'prueba.consultar', efecto: 'conceder' });
    expect(resultado.concesiones).toHaveLength(16);

    await conexion.query(datosIniciales);
    expect(await leerDatosIniciales(conexion)).toEqual(resultado);
    expect(await conexion.query('SELECT usuario_id, permiso_id, efecto FROM usuario_permisos')).toEqual(excepciones);
    expect(await conexion.query(historial)).toEqual(previo);
  });

  it('revierte los datos del incremento si falla la carga de una concesión', async () => {
    const conexion = await prepararInstalacionAnterior('reversion');
    const previo = await conexion.query(historial);
    await conexion.query("CREATE TRIGGER rechazar_concesion_prueba BEFORE INSERT ON perfil_permisos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Fallo de prueba'");
    try {
      await expect(conexion.query(datosIniciales)).rejects.toMatchObject({ sqlState: '45000' });
    } finally {
      await conexion.rollback();
    }
    expect(await leerDatosIniciales(conexion)).toEqual({ perfiles: [], permisos: [], concesiones: [] });
    expect(await conexion.query(historial)).toEqual(previo);
  });
});
