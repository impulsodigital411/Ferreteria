import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarConfiguracion } from './configuracion.js';

describe('configuración de MariaDB', () => {
  let carpeta: string;
  let archivo: string;
  let interfaz: string;
  const literal = 'valor=con#literal;$';

  beforeAll(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'ferreteria-configuracion-'));
    archivo = join(carpeta, '.env.local');
    writeFileSync(archivo, `\uFEFF# Configuración de prueba\r\nFERRETERIA_DB_USER=local_prueba\r\nFERRETERIA_DB_PASS=${literal}\r\n`);
    interfaz = join(carpeta, 'interfaz');
    mkdirSync(interfaz);
    writeFileSync(join(interfaz, 'index.html'), '<!doctype html>');
  });

  afterAll(() => {
    rmSync(carpeta, { recursive: true, force: true });
  });

  it('lee valores literales del archivo local y aplica los valores predeterminados', () => {
    const { baseDatos } = cargarConfiguracion({}, archivo);

    expect(baseDatos).toMatchObject({
      host: '127.0.0.1', puerto: 3307, usuario: 'local_prueba', contrasena: literal, limiteConexiones: 4,
    });
  });

  it('aplica el tamaño configurado del pool y las credenciales completas del entorno', () => {
    const { baseDatos } = cargarConfiguracion({
      FERRETERIA_DB_USER: 'entorno_prueba', FERRETERIA_DB_PASS: 'valor_entorno', FERRETERIA_DB_POOL_MAX: '2',
    }, archivo);

    expect(baseDatos).toMatchObject({ puerto: 3306, usuario: 'entorno_prueba', contrasena: 'valor_entorno', limiteConexiones: 2 });
  });

  it('mantiene la base inactiva si una configuración del entorno está incompleta', () => {
    expect(cargarConfiguracion({ FERRETERIA_DB_USER: 'entorno_prueba' }, archivo).baseDatos).toBeNull();
  });

  it.each([{ FERRETERIA_DB_NAME: 'otra_base' }, { FERRETERIA_DB_USER: 'root' }, { FERRETERIA_DB_POOL_MAX: '0' }])(
    'rechaza los valores no admitidos en la configuración %j',
    (valores) => {
      expect(cargarConfiguracion({
        FERRETERIA_DB_USER: 'entorno_prueba', FERRETERIA_DB_PASS: 'valor_entorno', ...valores,
      }, archivo).baseDatos).toBeNull();
    },
  );

  it('ubica los adjuntos en un directorio privado configurable fuera de la interfaz', () => {
    const predeterminada = cargarConfiguracion({}, archivo).almacenamientoAdjuntos;
    expect(basename(predeterminada.directorio)).toBe('adjuntos-compra');
    expect(predeterminada.directorio).not.toContain(`${join('aplicacion', 'interfaz')}`);

    const personalizada = resolve(carpeta, 'adjuntos-privados');
    expect(cargarConfiguracion({ FERRETERIA_ADJUNTOS_DIR: personalizada }, archivo).almacenamientoAdjuntos)
      .toEqual({ directorio: personalizada });
    expect(() => cargarConfiguracion({ FERRETERIA_ADJUNTOS_DIR: '../interfaz/public/adjuntos' }, archivo))
      .toThrow('fuera de la interfaz pública');
  });

  it('habilita la interfaz estática solo cuando se configura un directorio con índice', () => {
    expect(cargarConfiguracion({}, archivo).interfaz).toEqual({ directorio: null });
    expect(cargarConfiguracion({ FERRETERIA_INTERFAZ_DIR: interfaz }, archivo).interfaz)
      .toEqual({ directorio: resolve(interfaz) });
  });

  it.each(['', '  ', '.', 'interfaz\0invalida', 'ausente', 'sin-indice'])(
    'rechaza el directorio de interfaz inválido %j',
    (valor) => {
      const ruta = valor === 'sin-indice' ? join(carpeta, 'sin-indice') : valor;
      if (valor === 'sin-indice') mkdirSync(ruta);
      expect(() => cargarConfiguracion({ FERRETERIA_INTERFAZ_DIR: ruta }, archivo))
        .toThrow('Directorio de interfaz inválido');
    },
  );

  it('configura el procesador de imágenes y su tiempo máximo', () => {
    expect(cargarConfiguracion({}, archivo).procesamientoImagenes)
      .toEqual({ procesador: 'sharp', tiempoMaximoMs: 20000 });
    expect(cargarConfiguracion({
      FERRETERIA_PROCESADOR_IMAGENES: ' ImageMagick ',
      FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS: '15000',
    }, archivo).procesamientoImagenes).toEqual({ procesador: 'imagemagick', tiempoMaximoMs: 15000 });
  });

  it.each([
    { FERRETERIA_PROCESADOR_IMAGENES: 'vips' },
    { FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS: '99' },
    { FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS: '60001' },
    { FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS: 'invalido' },
  ])('rechaza la configuración de imágenes %j', (valores) => {
    expect(() => cargarConfiguracion(valores, archivo)).toThrow();
  });

  it('rechaza la superposición entre la interfaz pública y los adjuntos privados', () => {
    expect(() => cargarConfiguracion({
      FERRETERIA_INTERFAZ_DIR: interfaz,
      FERRETERIA_ADJUNTOS_DIR: join(interfaz, 'privado'),
    }, archivo)).toThrow('no deben superponerse');

    const adjuntos = join(carpeta, 'adjuntos');
    const interfazContenida = join(adjuntos, 'publica');
    mkdirSync(interfazContenida, { recursive: true });
    writeFileSync(join(interfazContenida, 'index.html'), '<!doctype html>');
    expect(() => cargarConfiguracion({
      FERRETERIA_INTERFAZ_DIR: interfazContenida,
      FERRETERIA_ADJUNTOS_DIR: adjuntos,
    }, archivo)).toThrow('no deben superponerse');
  });
});
