import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarConfiguracion } from './configuracion.js';

describe('configuración de MariaDB', () => {
  let carpeta: string;
  let archivo: string;
  const literal = 'valor=con#literal;$';

  beforeAll(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'ferreteria-configuracion-'));
    archivo = join(carpeta, '.env.local');
    writeFileSync(archivo, `\uFEFF# Configuración de prueba\r\nFERRETERIA_DB_USER=local_prueba\r\nFERRETERIA_DB_PASS=${literal}\r\n`);
  });

  afterAll(() => {
    unlinkSync(archivo);
    rmdirSync(carpeta);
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
});
