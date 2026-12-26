import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarConfiguracion } from '../configuracion/configuracion.js';
import { construirServidor } from '../servidor.js';

const html = '<!doctype html><html><body><div id="raiz"></div><script type="module" src="/assets/app-abc123.js"></script></body></html>';
const javascript = 'console.log("interfaz");\n';

describe('publicación de la interfaz compilada', () => {
  let carpeta: string;
  let interfaz: string;
  let servidor: FastifyInstance;
  let enlaceCreado = false;

  beforeAll(async () => {
    carpeta = mkdtempSync(join(tmpdir(), 'ferreteria-interfaz-'));
    interfaz = join(carpeta, 'interfaz');
    mkdirSync(join(interfaz, 'assets'), { recursive: true });
    writeFileSync(join(interfaz, 'index.html'), html);
    writeFileSync(join(interfaz, 'assets', 'app-abc123.js'), javascript);
    writeFileSync(join(interfaz, 'assets', 'app-abc123.css'), 'body { color: black; }\n');
    writeFileSync(join(interfaz, 'favicon.svg'), '<svg></svg>');
    writeFileSync(join(interfaz, '.env'), 'CONTENIDO_PRIVADO=no-servir');
    const secreto = join(carpeta, 'secreto.txt');
    writeFileSync(secreto, 'contenido fuera de la interfaz');
    try {
      symlinkSync(secreto, join(interfaz, 'assets', 'enlace.js'), 'file');
      enlaceCreado = true;
    } catch {
      enlaceCreado = false;
    }

    ({ servidor } = await construirServidor(cargarConfiguracion({
      FERRETERIA_DB_USER: '',
      FERRETERIA_INTERFAZ_DIR: interfaz,
    })));
  });

  afterAll(async () => {
    await servidor?.close();
    rmSync(carpeta, { recursive: true, force: true });
  });

  it('sirve el índice sin caché y los assets con caché inmutable', async () => {
    const raiz = await servidor.inject('/');
    expect(raiz.statusCode).toBe(200);
    expect(raiz.body).toBe(html);
    expect(raiz.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(raiz.headers['cache-control']).toBe('no-store');
    expect(raiz.headers['x-content-type-options']).toBe('nosniff');

    const indice = await servidor.inject('/index.html');
    expect(indice.statusCode).toBe(200);
    expect(indice.headers['cache-control']).toBe('no-store');

    const script = await servidor.inject('/assets/app-abc123.js');
    expect(script.statusCode).toBe(200);
    expect(script.body).toBe(javascript);
    expect(script.headers['content-type']).toBe('text/javascript; charset=utf-8');
    expect(script.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    const estilo = await servidor.inject('/assets/app-abc123.css');
    expect(estilo.statusCode).toBe(200);
    expect(estilo.headers['content-type']).toBe('text/css; charset=utf-8');

    const icono = await servidor.inject('/favicon.svg');
    expect(icono.statusCode).toBe(200);
    expect(icono.headers['cache-control']).toBe('no-cache');
  });

  it('responde HEAD sin cuerpo y conserva las cabeceras del archivo', async () => {
    const respuesta = await servidor.inject({ method: 'HEAD', url: '/' });

    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.body).toBe('');
    expect(respuesta.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });

  it('aplica el respaldo de la aplicación a rutas de navegación sin extensión', async () => {
    const respuesta = await servidor.inject('/productos/123?filtro=activo');

    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.body).toBe(html);
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });

  it('mantiene los 404 JSON para API y assets ausentes sin devolver el índice', async () => {
    for (const url of ['/api/inexistente', '/api', '/assets/ausente.js', '/assets', '/assets/', '/archivo.json']) {
      const respuesta = await servidor.inject(url);
      expect(respuesta.statusCode, url).toBe(404);
      expect(respuesta.json(), url).toMatchObject({ ok: false, codigo: 'no_encontrado' });
      expect(respuesta.body, url).not.toContain('<div id="raiz">');
    }

    const metodo = await servidor.inject({ method: 'POST', url: '/productos', payload: {} });
    expect(metodo.statusCode).toBe(404);
    expect(metodo.json()).toMatchObject({ codigo: 'no_encontrado' });
  });

  it.each([
    '/.env',
    '/assets/%2e%2e/.env',
    '/..%2fsecreto.txt',
    '/%2e%2e/secreto.txt',
    '/assets/..%5csecreto.txt',
    '/assets/%00.js',
    '//secreto.txt',
    '/assets/secreto%3Astream.js',
  ])('rechaza rutas fuera del directorio o archivos ocultos: %s', async (url) => {
    const respuesta = await servidor.inject(url);

    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.body).not.toContain('CONTENIDO_PRIVADO');
    expect(respuesta.body).not.toContain('contenido fuera de la interfaz');
  });

  it('rechaza enlaces simbólicos que salen de la interfaz', async (contexto) => {
    if (!enlaceCreado) return contexto.skip();

    const respuesta = await servidor.inject('/assets/enlace.js');

    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.body).not.toContain('contenido fuera de la interfaz');
  });

  it('conserva las rutas de salud de la API en el mismo proceso', async () => {
    const respuesta = await servidor.inject('/api/v1/salud');

    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toMatchObject({ ok: true, servicio: 'servidor-ferreteria' });
  });
});
