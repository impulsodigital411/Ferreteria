import { createServer, type AddressInfo, type Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarConfiguracion } from './configuracion/configuracion.js';
import { construirServidor } from './servidor.js';

describe('ruta de salud', () => {
  let servidor: FastifyInstance;

  beforeAll(async () => {
    ({ servidor } = await construirServidor(cargarConfiguracion({ FERRETERIA_DB_USER: '' })));
    servidor.get<{ Params: { estado: string } }>('/error/:estado', async (solicitud) => {
      throw Object.assign(new Error('Detalle privado de la prueba'), { statusCode: Number(solicitud.params.estado) });
    });
    servidor.post('/documento', async () => ({ ok: true }));
  });

  afterAll(async () => servidor?.close());

  it.each(['/api/salud', '/api/v1/salud'])('mantiene el contrato de servicio en %s', async (url) => {
    const respuesta = await servidor.inject({ url, headers: { 'x-request-id': 'identificador-externo' } });

    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({
      ok: true,
      servicio: 'servidor-ferreteria',
      version: expect.any(String),
      commit: expect.any(String),
      timestamp: expect.any(String),
    });
    expect(respuesta.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/);
  });

  it('responde 503 cuando falta la configuración de MariaDB', async () => {
    const respuesta = await servidor.inject('/api/v1/salud/base-datos');

    expect(respuesta.statusCode).toBe(503);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.json()).toEqual({
      ok: false,
      codigo: 'servicio_no_disponible',
      error: 'Servicio temporalmente no disponible',
      idSolicitud: respuesta.headers['x-request-id'],
    });
  });

  it.each([
    [400, 'solicitud_invalida'],
    [401, 'no_autenticado'],
    [403, 'acceso_denegado'],
    [404, 'no_encontrado'],
    [409, 'conflicto'],
    [500, 'error_interno'],
    [503, 'servicio_no_disponible'],
  ])('normaliza el error HTTP %i', async (estado, codigo) => {
    const respuesta = await servidor.inject(`/error/${estado}`);

    expect(respuesta.statusCode).toBe(estado);
    expect(respuesta.json()).toEqual({
      ok: false,
      codigo,
      error: expect.any(String),
      idSolicitud: respuesta.headers['x-request-id'],
    });
    expect(respuesta.payload).not.toContain('Detalle privado de la prueba');
  });

  it('omite la URL y su consulta en el 404', async () => {
    const respuesta = await servidor.inject('/ausente?dato=privado');

    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toMatchObject({ ok: false, codigo: 'no_encontrado', idSolicitud: respuesta.headers['x-request-id'] });
    expect(respuesta.payload).not.toContain('dato=privado');
  });

  it('normaliza el rechazo de JSON inválido de Fastify', async () => {
    const respuesta = await servidor.inject({
      method: 'POST',
      url: '/documento',
      headers: { 'content-type': 'application/json' },
      payload: '{',
    });

    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toMatchObject({ codigo: 'solicitud_invalida', idSolicitud: respuesta.headers['x-request-id'] });
  });

  it('omite la URL mal codificada en el error de enrutamiento', async () => {
    const respuesta = await servidor.inject('/error/%mal');

    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toMatchObject({ codigo: 'solicitud_invalida', idSolicitud: respuesta.headers['x-request-id'] });
    expect(respuesta.payload).not.toContain('%mal');
  });
});

it('mantiene el servicio operativo si un socket local no inicia el protocolo de MariaDB', async () => {
  const sockets = new Set<Socket>();
  let intentos = 0;
  const receptor = createServer((socket) => {
    intentos++;
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });
  await new Promise<void>((resolver, rechazar) => {
    receptor.once('error', rechazar);
    receptor.listen(0, '127.0.0.1', resolver);
  });

  let servidor: FastifyInstance | undefined;
  try {
    const { port } = receptor.address() as AddressInfo;
    const configuracion = cargarConfiguracion({
      FERRETERIA_DB_HOST: '127.0.0.1',
      FERRETERIA_DB_PORT: String(port),
      FERRETERIA_DB_USER: 'usuario_prueba',
      FERRETERIA_DB_PASS: 'valor_de_prueba',
      FERRETERIA_DB_TIMEOUT_CONEXION_MS: '80',
      FERRETERIA_DB_TIMEOUT_ESPERA_MS: '250',
    });
    ({ servidor } = await construirServidor(configuracion));

    const comprobacion = servidor.inject({ url: '/api/v1/salud/base-datos' });
    expect((await servidor.inject('/api/v1/salud')).statusCode).toBe(200);
    const respuesta = await comprobacion;

    expect(intentos).toBeGreaterThan(0);
    expect(respuesta.statusCode).toBe(503);
    expect(respuesta.json()).toMatchObject({ codigo: 'servicio_no_disponible', idSolicitud: respuesta.headers['x-request-id'] });
    expect(respuesta.payload).not.toContain('usuario_prueba');

    const ingreso = await servidor.inject({
      method: 'POST', url: '/api/v1/acceso/login',
      headers: { origin: configuracion.origenInterfaz, 'x-proteccion-csrf': '1' },
      payload: { nombreUsuario: 'usuario_prueba', contrasena: 'valor_de_prueba' },
    });
    expect(ingreso.statusCode).toBe(503);
    expect(ingreso.json()).toMatchObject({ codigo: 'servicio_no_disponible', idSolicitud: ingreso.headers['x-request-id'] });
  } finally {
    await servidor?.close();
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolver, rechazar) => {
      receptor.close((error) => error ? rechazar(error) : resolver());
    });
  }
});
