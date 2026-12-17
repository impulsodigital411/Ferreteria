import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cargarConfiguracion } from '../../configuracion/configuracion.js';
import { construirServidor } from '../../servidor.js';
import { crearHashContrasena, verificarContrasena } from './contrasenas.js';
import { iniciarMariaDbDePruebas } from './mariadb-pruebas.js';

const contrasenaFicticia = 'frase de prueba local';
const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const origen = 'http://127.0.0.1:5173';
const encabezados = { origin: origen, 'x-proteccion-csrf': '1' };
const ruta = '/api/v1/acceso';

function extraerCookie(cabecera: string | string[] | undefined) {
  if (typeof cabecera !== 'string' || !/^ferreteria_sesion=[A-Za-z0-9_-]{43};/.test(cabecera)) {
    throw new Error('Falta la cookie de sesión esperada');
  }
  return cabecera.split(';', 1)[0];
}

function huellaCookie(cookie: string) {
  return createHash('sha256').update(cookie.slice(cookie.indexOf('=') + 1), 'ascii').digest();
}

it('deriva hashes con sales distintas y verifica la contraseña literal', async () => {
  const primero = await crearHashContrasena(contrasenaFicticia);
  const segundo = await crearHashContrasena(contrasenaFicticia);
  expect(primero !== segundo).toBe(true);
  expect(await verificarContrasena(contrasenaFicticia, primero)).toBe(true);
  expect(await verificarContrasena(`${contrasenaFicticia} `, primero)).toBe(false);
  expect(await verificarContrasena(contrasenaFicticia, 'formato-anterior')).toBe(false);
});

it('valida los límites propuestos de sesión', () => {
  const entorno = { FERRETERIA_DB_USER: '', ACCESO_DURACION_MAXIMA_MINUTOS: '60', ACCESO_INACTIVIDAD_MINUTOS: '10' };
  expect(cargarConfiguracion(entorno).acceso).toMatchObject({ duracionMaximaMinutos: 60, inactividadMinutos: 10 });
  expect(() => cargarConfiguracion({ ...entorno, ACCESO_DURACION_MAXIMA_MINUTOS: '721' })).toThrow();
  expect(() => cargarConfiguracion({ ...entorno, ACCESO_INACTIVIDAD_MINUTOS: '31' })).toThrow();
});

describe.runIf(Boolean(binarios))('autenticación con MariaDB local aislada', () => {
  let base: Awaited<ReturnType<typeof iniciarMariaDbDePruebas>>;
  let servidor: FastifyInstance;

  beforeAll(async () => {
    base = await iniciarMariaDbDePruebas(binarios!);
    const administrador = base.administrador;
    await administrador.query("INSERT INTO perfiles (id, codigo, nombre, activo) VALUES (101, 'VENTA', 'Venta', 1), (102, 'BAJA', 'Baja', 0)");
    await administrador.query("INSERT INTO sucursales (id, codigo, nombre, activa) VALUES (1, 'CENTRO', 'Centro', 1), (2, 'NORTE', 'Norte', 1), (3, 'BAJA', 'Baja', 0)");

    for (const [id, nombre, perfil, activo] of [[1, 'ana', 101, 1], [2, 'inactivo', 101, 0], [3, 'perfil-baja', 102, 1], [4, 'multiple', 101, 1]] as const) {
      await administrador.query('INSERT INTO usuarios (id, nombre_usuario, nombre, perfil_id, activo, contrasena_hash) VALUES (?, ?, ?, ?, ?, ?)',
        [id, nombre, nombre, perfil, activo, await crearHashContrasena(contrasenaFicticia)]);
    }

    await administrador.query(`INSERT INTO usuario_sucursales (usuario_id, sucursal_id, asignada_en) VALUES
      (1, 1, UTC_TIMESTAMP(6) - INTERVAL 2 DAY), (1, 3, UTC_TIMESTAMP(6) - INTERVAL 2 DAY),
      (2, 1, UTC_TIMESTAMP(6) - INTERVAL 2 DAY), (3, 1, UTC_TIMESTAMP(6) - INTERVAL 2 DAY),
      (4, 1, UTC_TIMESTAMP(6) - INTERVAL 2 DAY), (4, 2, UTC_TIMESTAMP(6) - INTERVAL 2 DAY)`);
  }, 55_000);

  beforeEach(async () => { ({ servidor } = await construirServidor(base.configuracion)); });
  afterEach(async () => servidor?.close());
  afterAll(async () => base?.cerrar());

  function ingresar(nombreUsuario = 'ana', opciones: { sucursalId?: string; contrasena?: string; cookie?: string } = {}) {
    const headers = opciones.cookie ? { ...encabezados, cookie: opciones.cookie } : encabezados;
    return servidor.inject({ method: 'POST', url: `${ruta}/login`, headers,
      payload: { nombreUsuario, contrasena: opciones.contrasena ?? contrasenaFicticia, sucursalId: opciones.sucursalId } });
  }

  function consultarSesion(cookie: string) {
    return servidor.inject({ url: `${ruta}/sesion`, headers: { 'x-proteccion-csrf': '1', cookie } });
  }

  function salir(cookie: string) {
    return servidor.inject({ method: 'POST', url: `${ruta}/logout`, headers: { ...encabezados, cookie } });
  }

  it('inicia sesión y guarda únicamente la huella del token', async () => {
    const respuesta = await ingresar();
    expect(respuesta.statusCode).toBe(200);
    const cabecera = respuesta.headers['set-cookie'];
    const cookie = extraerCookie(cabecera);
    expect(typeof cabecera === 'string' && cabecera.includes('HttpOnly') && cabecera.includes('SameSite=Strict')).toBe(true);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.json()).toEqual({
      ok: true,
      usuario: { id: '1', nombreUsuario: 'ana', nombre: 'ana' },
      perfil: { id: '101', codigo: 'VENTA', nombre: 'Venta' },
      sucursalActiva: { id: '1', codigo: 'CENTRO', nombre: 'Centro' },
    });
    const huella = huellaCookie(cookie);
    const [fila] = await base.administrador.query<{ token_hash: Buffer }[]>('SELECT token_hash FROM sesiones WHERE token_hash = ?', [huella]);
    expect(fila?.token_hash.length === 32 && fila.token_hash.equals(huella)).toBe(true);
    expect((await consultarSesion(cookie)).statusCode).toBe(200);
  });

  it('marca la cookie Secure cuando la API se publica por HTTPS', async () => {
    await servidor.close();
    ({ servidor } = await construirServidor({ ...base.configuracion, acceso: { ...base.configuracion.acceso, cookieSegura: true } }));
    const respuesta = await ingresar();
    expect(respuesta.statusCode).toBe(200);
    expect(String(respuesta.headers['set-cookie']).includes('; Secure')).toBe(true);
  });

  it.each([
    ['ana', 'incorrecta'], ['desconocido', contrasenaFicticia], ['inactivo', contrasenaFicticia], ['perfil-baja', contrasenaFicticia],
  ])('rechaza credenciales o cuenta inactiva para %s con 401 genérico', async (nombre, contrasena) => {
    const respuesta = await ingresar(nombre, { contrasena });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(respuesta.json()).toEqual({ ok: false, codigo: 'no_autenticado', error: 'Autenticación requerida', idSolicitud: respuesta.headers['x-request-id'] });
  });

  it('solicita una elección cuando hay varias sedes y rechaza sedes ajenas o inactivas', async () => {
    expect((await ingresar('multiple')).statusCode).toBe(409);
    const autorizada = await ingresar('multiple', { sucursalId: '2' });
    expect(autorizada.statusCode).toBe(200);
    expect(autorizada.json()).toMatchObject({ sucursalActiva: { id: '2' } });
    expect((await ingresar('ana', { sucursalId: '2' })).statusCode).toBe(403);
    expect((await ingresar('ana', { sucursalId: '3' })).statusCode).toBe(403);
  });

  it('revoca una sesión al cerrar y conserva la sesión del otro dispositivo', async () => {
    const primera = extraerCookie((await ingresar()).headers['set-cookie']);
    const segunda = extraerCookie((await ingresar()).headers['set-cookie']);
    expect(primera !== segunda).toBe(true);
    const salida = await salir(primera);
    expect(salida.statusCode).toBe(204);
    expect(String(salida.headers['set-cookie']).includes('Max-Age=0')).toBe(true);
    expect((await consultarSesion(primera)).statusCode).toBe(401);
    expect((await consultarSesion(segunda)).statusCode).toBe(200);
    expect((await salir(primera)).statusCode).toBe(204);
    const [fila] = await base.administrador.query<{ revocada: number }[]>('SELECT revocada_en IS NOT NULL AS revocada FROM sesiones WHERE token_hash = ?', [huellaCookie(primera)]);
    expect(fila.revocada).toBe(1);
  });

  it('rota la sesión anterior del navegador después de un nuevo ingreso válido', async () => {
    const anterior = extraerCookie((await ingresar()).headers['set-cookie']);
    const nueva = extraerCookie((await ingresar('ana', { cookie: anterior })).headers['set-cookie']);
    expect(nueva !== anterior).toBe(true);
    expect((await consultarSesion(anterior)).statusCode).toBe(401);
    expect((await consultarSesion(nueva)).statusCode).toBe(200);
  });

  it('el cierre prevalece sobre una renovación concurrente', async () => {
    const cookie = extraerCookie((await ingresar()).headers['set-cookie']);
    const [consulta, salida] = await Promise.all([consultarSesion(cookie), salir(cookie)]);

    expect([200, 401]).toContain(consulta.statusCode);
    expect(salida.statusCode).toBe(204);
    expect((await consultarSesion(cookie)).statusCode).toBe(401);
  });

  it('renueva la actividad y limita el vencimiento al máximo absoluto', async () => {
    const cookie = extraerCookie((await ingresar()).headers['set-cookie']);
    const huella = huellaCookie(cookie);
    await base.administrador.query('UPDATE sesiones SET expira_en = UTC_TIMESTAMP(6) + INTERVAL 1 MINUTE WHERE token_hash = ?', [huella]);
    expect((await consultarSesion(cookie)).statusCode).toBe(200);
    const [renovada] = await base.administrador.query<{ segundos: bigint }[]>('SELECT TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(6), expira_en) AS segundos FROM sesiones WHERE token_hash = ?', [huella]);
    expect(Number(renovada.segundos)).toBeGreaterThan(1700);

    await base.administrador.query('UPDATE sesiones SET creada_en = UTC_TIMESTAMP(6) - INTERVAL 719 MINUTE WHERE token_hash = ?', [huella]);
    expect((await consultarSesion(cookie)).statusCode).toBe(200);
    const [limitada] = await base.administrador.query<{ al_maximo: number }[]>('SELECT (expira_en = creada_en + INTERVAL 12 HOUR) AS al_maximo FROM sesiones WHERE token_hash = ?', [huella]);
    expect(limitada.al_maximo).toBe(1);
    expect((await consultarSesion(cookie)).statusCode).toBe(200);
  });

  it.each([
    ['inactividad', 'creada_en = UTC_TIMESTAMP(6) - INTERVAL 2 MINUTE, expira_en = UTC_TIMESTAMP(6) - INTERVAL 1 SECOND'],
    ['duración máxima', 'creada_en = UTC_TIMESTAMP(6) - INTERVAL 721 MINUTE'],
    ['revocación', 'revocada_en = UTC_TIMESTAMP(6)'],
  ])('rechaza una sesión existente por %s', async (_caso, cambio) => {
    const cookie = extraerCookie((await ingresar()).headers['set-cookie']);
    await base.administrador.query(`UPDATE sesiones SET ${cambio} WHERE token_hash = ?`, [huellaCookie(cookie)]);
    expect((await consultarSesion(cookie)).statusCode).toBe(401);
  });

  it.each([
    ['usuario', 'UPDATE usuarios SET activo = ? WHERE id = 1', [0, 1]],
    ['perfil', 'UPDATE perfiles SET activo = ? WHERE id = 101', [0, 1]],
    ['sucursal', 'UPDATE sucursales SET activa = ? WHERE id = 1', [0, 1]],
    ['asignación', 'UPDATE usuario_sucursales SET revocada_en = ? WHERE usuario_id = 1 AND sucursal_id = 1', [new Date(), null]],
  ] as const)('revalida %s en cada consulta', async (_caso, cambio, valores) => {
    const cookie = extraerCookie((await ingresar()).headers['set-cookie']);
    await base.administrador.query(cambio, [valores[0]]);
    try {
      expect((await consultarSesion(cookie)).statusCode).toBe(401);
    } finally {
      await base.administrador.query(cambio, [valores[1]]);
    }
  });

  it('protege login, logout y renovación por cabecera y origen y restringe CORS', async () => {
    const cookie = extraerCookie((await ingresar()).headers['set-cookie']);
    const hostil = 'https://otro.example';
    expect((await servidor.inject({ method: 'POST', url: `${ruta}/login`, headers: { origin: origen } })).statusCode).toBe(403);
    expect((await servidor.inject({ method: 'POST', url: `${ruta}/logout`, headers: { 'x-proteccion-csrf': '1', cookie } })).statusCode).toBe(403);
    expect((await servidor.inject({ method: 'POST', url: `${ruta}/logout`, headers: { ...encabezados, origin: hostil, cookie } })).statusCode).toBe(403);
    expect((await servidor.inject({ url: `${ruta}/sesion`, headers: { cookie } })).statusCode).toBe(403);

    const preflight = (solicitado: string) => servidor.inject({ method: 'OPTIONS', url: `${ruta}/login`, headers: {
      origin: solicitado, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-proteccion-csrf',
    } });
    const permitido = await preflight(origen);
    expect(permitido.headers['access-control-allow-origin']).toBe(origen);
    expect(permitido.headers['access-control-allow-credentials']).toBe('true');
    expect((await preflight(hostil)).headers['access-control-allow-origin']).toBeUndefined();
    expect((await consultarSesion(cookie)).statusCode).toBe(200);
  });

  it('permite las escrituras administrativas desde el origen configurado mediante CORS', async () => {
    const preflight = (solicitado: string) => servidor.inject({
      method: 'OPTIONS', url: '/api/v1/sucursales/activa', headers: {
        origin: solicitado, 'access-control-request-method': 'PATCH',
        'access-control-request-headers': 'content-type,x-proteccion-csrf',
      },
    });
    const permitida = await preflight(origen);
    expect(permitida.statusCode).toBe(204);
    expect(permitida.headers['access-control-allow-origin']).toBe(origen);
    expect(permitida.headers['access-control-allow-methods']?.split(',').map(metodo => metodo.trim())).toEqual(
      expect.arrayContaining(['PATCH', 'PUT', 'DELETE']),
    );
    expect(permitida.headers['access-control-expose-headers']).toContain('location');
    expect((await preflight('https://otro.example')).headers['access-control-allow-origin']).toBeUndefined();
  });

  it('limita los intentos repetidos sin iniciar una sesión', async () => {
    for (let intento = 0; intento < 10; intento++) {
      expect((await ingresar('ana', { contrasena: 'incorrecta' })).statusCode).toBe(401);
    }
    const limitada = await ingresar();
    expect(limitada.statusCode).toBe(429);
    expect(Number(limitada.headers['retry-after'])).toBeGreaterThan(0);
    expect(limitada.headers['set-cookie']).toBeUndefined();
  }, 15_000);
});
