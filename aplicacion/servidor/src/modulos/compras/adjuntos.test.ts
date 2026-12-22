import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';
import {
  MAXIMO_BYTES_ADJUNTO,
  MAXIMO_LADO_ADJUNTO,
  MAXIMO_PIXELES_ADJUNTO,
  procesarAdjunto,
} from './adjuntos-almacenamiento.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

function pixeles(ancho: number, alto: number, canales = 3) {
  const datos = Buffer.alloc(ancho * alto * canales);
  for (let i = 0; i < datos.length; i++) datos[i] = (i * 31 + (i >> 3) * 17) % 256;
  return datos;
}

async function jpegPrivado(ancho = 200, alto = 100, orientacion?: number) {
  let imagen = sharp(pixeles(ancho, alto), { raw: { width: ancho, height: alto, channels: 3 } }).jpeg({ quality: 92 });
  if (orientacion) imagen = imagen.withMetadata({ orientation: orientacion });
  return imagen.toBuffer();
}

async function pngConMetadatos() {
  const ancho = 32;
  const alto = 24;
  return sharp(pixeles(ancho, alto, 4), { raw: { width: ancho, height: alto, channels: 4 } })
    .png()
    .withExif({ IFD0: { Copyright: 'Prueba privada' } })
    .toBuffer();
}

async function webpPrivado() {
  return sharp(pixeles(40, 30), { raw: { width: 40, height: 30, channels: 3 } }).webp({ quality: 90 }).toBuffer();
}

async function webpAnimado() {
  const ancho = 8;
  const alto = 8;
  return sharp(pixeles(ancho, alto * 2), {
    raw: { width: ancho, height: alto * 2, channels: 3, pageHeight: alto },
    animated: true,
  }).webp({ quality: 70, loop: 0, delay: [100, 100] }).toBuffer();
}

function jpegRelleno(imagen: Buffer, tamano: number) {
  const restante = tamano - imagen.length;
  if (restante < 0) throw new Error('La imagen supera el tamaño solicitado');
  const cantidad = Math.ceil(restante / 65537);
  if (cantidad > 0 && cantidad * 4 > restante) throw new Error('No se puede rellenar el tamaño solicitado');
  const partes = [imagen.subarray(0, 2)];
  let excedente = restante - cantidad * 4;
  for (let i = 0; i < cantidad; i++) {
    const carga = Math.min(excedente, 65533);
    excedente -= carga;
    const segmento = Buffer.alloc(4 + carga);
    segmento[0] = 0xff;
    segmento[1] = 0xfe;
    segmento.writeUInt16BE(carga + 2, 2);
    partes.push(segmento);
  }
  partes.push(imagen.subarray(2));
  return Buffer.concat(partes);
}

describe('procesamiento privado de adjuntos de compras', () => {
  it('conserva el formato, corrige orientación y elimina metadatos', async () => {
    const originalJpeg = await jpegPrivado(200, 100, 6);
    const jpeg = await procesarAdjunto(originalJpeg, 'image/jpeg');
    expect(jpeg.formato).toBe('jpeg');
    expect(jpeg.huella).toEqual(createHash('sha256').update(jpeg.contenido).digest());
    const metadatosJpeg = await sharp(jpeg.contenido, { failOn: 'warning' }).metadata();
    expect(metadatosJpeg).toMatchObject({ format: 'jpeg', width: 100, height: 200 });
    expect(metadatosJpeg.orientation).toBeUndefined();
    expect(metadatosJpeg.exif).toBeUndefined();

    const originalPng = await pngConMetadatos();
    expect((await sharp(originalPng).metadata()).exif).toBeDefined();
    const png = await procesarAdjunto(originalPng, 'image/png');
    expect(png.formato).toBe('png');
    const metadatosPng = await sharp(png.contenido, { failOn: 'warning' }).metadata();
    expect(metadatosPng).toMatchObject({ format: 'png', width: 32, height: 24, hasAlpha: true });
    expect(metadatosPng.exif).toBeUndefined();

    const webp = await procesarAdjunto(await webpPrivado(), 'image/webp');
    expect(webp.formato).toBe('webp');
    expect((await sharp(webp.contenido).metadata()).format).toBe('webp');
  });

  it('rechaza formatos incoherentes, archivos dañados, animados y dimensiones excesivas', async () => {
    const jpeg = await jpegPrivado();
    const png = await pngConMetadatos();
    const rechazos: Array<[Buffer, string, number]> = [
      [Buffer.alloc(0), 'image/jpeg', 400],
      [jpeg.subarray(0, jpeg.length - 20), 'image/jpeg', 400],
      [png, 'image/jpeg', 400],
      [jpeg, 'image/webp', 400],
      [await webpAnimado(), 'image/webp', 400],
      [await sharp({ create: { width: MAXIMO_LADO_ADJUNTO + 1, height: 1, channels: 3, background: '#ffffff' } }).webp().toBuffer(),
        'image/webp', 400],
      [await sharp({ create: { width: 8000, height: 5001, channels: 3, background: '#ffffff' } }).webp().toBuffer(),
        'image/webp', 400],
      [Buffer.alloc(MAXIMO_BYTES_ADJUNTO + 1), 'image/jpeg', 413],
    ];
    for (const [contenido, tipo, estado] of rechazos) {
      const error = await procesarAdjunto(contenido, tipo).catch((capturado: unknown) => capturado);
      expect(error).toBeInstanceOf(ErrorHttp);
      expect((error as ErrorHttp).statusCode, `${tipo}/${contenido.length}`).toBe(estado);
    }
    expect(MAXIMO_PIXELES_ADJUNTO).toBe(40_000_000);
  });
});

describe.runIf(Boolean(binarios))('adjuntos privados de compras con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let raizTemporal: string;
  let directorioAdjuntos: string;
  let adminCentro: string;
  let adminNorte: string;
  let operador: string;
  let compraId: string;
  let adjuntoJpeg: { id: string; compraId: string; formato: string; bytes: number; huella: string };
  let adjuntoPng: { id: string; compraId: string; formato: string; bytes: number; huella: string };
  let adjuntoWebp: { id: string; compraId: string; formato: string; bytes: number; huella: string };

  beforeAll(async () => {
    raizTemporal = mkdtempSync(join(tmpdir(), 'ferreteria-adjuntos-'));
    directorioAdjuntos = join(raizTemporal, 'privados');
    prueba = await iniciarAdministracionDePruebas(binarios!, { directorioAdjuntos });
    adminCentro = await prueba.ingresar('admin-centro');
    adminNorte = await prueba.ingresar('admin-norte');
    operador = await prueba.ingresar('operador');

    const proveedor = (await prueba.pedir('POST', '/proveedores', adminCentro, { nombre: 'Proveedor Adjuntos' })).json();
    const [unidad] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'u'");
    const categoria = await prueba.db.query<{ insertId: bigint }>('INSERT INTO categorias (nombre) VALUES (?)', ['Adjuntos de prueba']);
    const producto = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, nombre, clave_identidad) VALUES (CAST(? AS UNSIGNED), ?, ?)`,
    [String(categoria.insertId), 'Producto adjuntos', 'producto-adjuntos']);
    const variante = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO variantes (producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, 'MYA-ADJ1', 'Variante adjuntos', 'variante-adjuntos')`,
    [String(producto.insertId), unidad.id]);
    const presentacion = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO presentaciones (variante_id, unidad_id, escala, codigo, nombre, factor)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, 'base', 'Unidad', '1')`,
    [String(variante.insertId), unidad.id]);
    const alta = await prueba.pedir('POST', '/compras', adminCentro, {
      proveedorId: proveedor.id,
      referencia: 'Compra con adjuntos',
      recibidaEn: '2026-12-20T10:30:00Z',
      claveIdempotencia: 'compra-adjuntos-1',
      detalles: [{
        varianteId: String(variante.insertId),
        presentacionId: String(presentacion.insertId),
        cantidad: '1',
        importe: '120.00',
      }],
    });
    expect(alta.statusCode).toBe(201);
    compraId = alta.json().id;
  }, 55_000);

  afterAll(async () => {
    await prueba?.cerrar();
    if (raizTemporal) rmSync(raizTemporal, { recursive: true, force: true });
  });

  function subir(cookie: string, contenido: Buffer, tipo: string, compra = compraId) {
    return prueba.api.inject({
      method: 'POST',
      url: `/api/v1/compras/${compra}/adjuntos`,
      headers: { ...cabeceras, cookie, 'content-type': tipo },
      payload: contenido,
    });
  }

  function descargar(cookie: string, adjuntoId: string, compra = compraId) {
    return prueba.api.inject({
      method: 'GET',
      url: `/api/v1/compras/${compra}/adjuntos/${adjuntoId}/contenido`,
      headers: { ...cabeceras, cookie },
    });
  }

  async function detalleEvento(referencia: string, entidad: string, operacion: string) {
    const filas = await prueba.db.query<{ tipo: string; entidad: string; detalle: string }[]>(`
      SELECT tipo, entidad, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE referencia = ? AND entidad = ? AND tipo = 'compras.consultar_adjuntos'`, [referencia, entidad]);
    return filas.map(fila => ({ ...fila, detalle: JSON.parse(fila.detalle) as Record<string, unknown> }))
      .filter(fila => fila.detalle.operacion === operacion);
  }

  async function concederAlVendedor(modulo: string, accion: string) {
    await prueba.db.query(`
      INSERT INTO perfil_permisos (perfil_id, permiso_id, efecto)
      SELECT p.id, x.id, 'conceder' FROM perfiles AS p JOIN permisos AS x ON x.modulo = ? AND x.accion = ?
      WHERE p.codigo = 'vendedor'
      ON DUPLICATE KEY UPDATE efecto = 'conceder'`, [modulo, accion]);
  }

  async function conteoAdjuntos() {
    const [fila] = await prueba.db.query<{ total: number }[]>('SELECT COUNT(*) AS total FROM adjuntos_compra');
    return Number(fila.total);
  }

  it('carga formatos admitidos, aplica límites, registra auditoría y entrega solo por autorización', async () => {
    const originalJpeg = await jpegPrivado(200, 100, 6);
    const altaJpeg = await subir(adminCentro, originalJpeg, 'image/jpeg');
    expect(altaJpeg.statusCode).toBe(201);
    adjuntoJpeg = altaJpeg.json();
    expect(adjuntoJpeg).toMatchObject({
      compraId,
      formato: 'jpeg',
      bytes: expect.any(Number),
      huella: expect.stringMatching(/^[0-9a-f]{64}$/),
      usuario: { id: '1', nombre: 'admin-centro' },
      creadoEn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/),
    });
    expect(altaJpeg.headers.location).toBe(`/api/v1/compras/${compraId}/adjuntos/${adjuntoJpeg.id}/contenido`);
    expect(Object.keys(adjuntoJpeg).sort()).toEqual(['bytes', 'compraId', 'creadoEn', 'formato', 'huella', 'id', 'usuario']);

    const altaPng = await subir(adminCentro, await pngConMetadatos(), 'image/png');
    expect(altaPng.statusCode).toBe(201);
    adjuntoPng = altaPng.json();
    const altaWebp = await subir(adminCentro, await webpPrivado(), 'image/webp');
    expect(altaWebp.statusCode).toBe(201);
    adjuntoWebp = altaWebp.json();

    const [filaJpeg] = await prueba.db.query<{
      clave: string; huella: string; bytes: number; usuarioId: string;
    }[]>(`
      SELECT clave_almacenamiento AS clave, LOWER(HEX(huella)) AS huella, bytes,
        CAST(usuario_id AS CHAR) AS usuarioId
      FROM adjuntos_compra WHERE id = CAST(? AS UNSIGNED)`, [adjuntoJpeg.id]);
    expect(filaJpeg.usuarioId).toBe('1');
    expect(filaJpeg.clave).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(filaJpeg.clave).not.toBe(adjuntoJpeg.id);
    expect(filaJpeg.clave).not.toBe(compraId);
    expect(filaJpeg.huella).toBe(adjuntoJpeg.huella);
    expect(filaJpeg.bytes).toBe(adjuntoJpeg.bytes);

    const archivoGuardado = readFileSync(join(directorioAdjuntos, filaJpeg.clave));
    expect(createHash('sha256').update(archivoGuardado).digest('hex')).toBe(adjuntoJpeg.huella);
    const nombres = readdirSync(directorioAdjuntos).sort();
    expect(nombres).toHaveLength(3);
    expect(nombres.every(nombre => /^[A-Za-z0-9_-]{32}$/.test(nombre))).toBe(true);

    const [auditoriaAlta] = await prueba.db.query<{ tipo: string; detalle: string }[]>(`
      SELECT tipo, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE tipo = 'compras.registrar' AND entidad = 'adjunto_compra' AND referencia = ?`, [adjuntoJpeg.id]);
    expect(auditoriaAlta.tipo).toBe('compras.registrar');
    const detalleAlta = JSON.parse(auditoriaAlta.detalle) as {
      operacion: string; adjunto: Record<string, unknown>;
    };
    expect(detalleAlta.operacion).toBe('alta');
    expect(detalleAlta.adjunto).toEqual({
      compraId, formato: 'jpeg', bytes: adjuntoJpeg.bytes, huella: adjuntoJpeg.huella,
    });
    expect(auditoriaAlta.detalle).not.toContain(filaJpeg.clave);

    const listado = await prueba.pedir('GET', `/compras/${compraId}/adjuntos`, adminCentro);
    expect(listado.statusCode).toBe(200);
    const cuerpoListado = listado.json();
    expect(cuerpoListado).toMatchObject({ compraId, sucursalId: '1', total: 3 });
    expect(cuerpoListado.adjuntos.map((adjunto: { id: string; formato: string }) => [adjunto.id, adjunto.formato]))
      .toEqual([[adjuntoJpeg.id, 'jpeg'], [adjuntoPng.id, 'png'], [adjuntoWebp.id, 'webp']]);
    expect(JSON.stringify(cuerpoListado)).not.toMatch(/clave|almacenamiento|costo|importe/i);
    expect(await detalleEvento(compraId, 'compra', 'consulta')).toHaveLength(1);

    const descargaJpeg = await descargar(adminCentro, adjuntoJpeg.id);
    expect(descargaJpeg.statusCode).toBe(200);
    expect(descargaJpeg.headers['content-type']).toBe('image/jpeg');
    expect(descargaJpeg.headers['content-disposition'])
      .toBe(`inline; filename="compra-${compraId}-adjunto-${adjuntoJpeg.id}.jpg"`);
    expect(descargaJpeg.headers['x-content-type-options']).toBe('nosniff');
    expect(descargaJpeg.headers['cache-control']).toBe('private, no-store');
    expect(createHash('sha256').update(descargaJpeg.rawPayload).digest('hex')).toBe(adjuntoJpeg.huella);
    expect(descargaJpeg.rawPayload.equals(archivoGuardado)).toBe(true);
    const metadatos = await sharp(descargaJpeg.rawPayload, { failOn: 'warning' }).metadata();
    expect(metadatos).toMatchObject({ format: 'jpeg', width: 100, height: 200 });
    expect(metadatos.exif).toBeUndefined();
    expect(metadatos.orientation).toBeUndefined();

    const descargaPng = await descargar(adminCentro, adjuntoPng.id);
    expect(descargaPng.statusCode).toBe(200);
    expect(descargaPng.headers['content-type']).toBe('image/png');
    expect(descargaPng.headers['content-disposition']).toContain(`.png"`);
    expect((await sharp(descargaPng.rawPayload).metadata()).exif).toBeUndefined();
    const descargaWebp = await descargar(adminCentro, adjuntoWebp.id);
    expect(descargaWebp.statusCode).toBe(200);
    expect(descargaWebp.headers['content-type']).toBe('image/webp');

    const auditoriaDescarga = await detalleEvento(adjuntoJpeg.id, 'adjunto_compra', 'descarga');
    expect(auditoriaDescarga).toHaveLength(1);
    expect(auditoriaDescarga[0].tipo).toBe('compras.consultar_adjuntos');
    expect(auditoriaDescarga[0].detalle.adjunto).toEqual({
      compraId, formato: 'jpeg', bytes: adjuntoJpeg.bytes, huella: adjuntoJpeg.huella,
    });

    expect((await subir(operador, await jpegPrivado(), 'image/jpeg')).statusCode).toBe(403);

    const invalidos: Array<[Buffer, string, number, string]> = [
      [await pngConMetadatos(), 'image/jpeg', 400, 'solicitud_invalida'],
      [await (async () => { const jpeg = await jpegPrivado(); return jpeg.subarray(0, jpeg.length - 20); })(),
        'image/jpeg', 400, 'solicitud_invalida'],
      [await webpAnimado(), 'image/webp', 400, 'solicitud_invalida'],
      [await sharp({ create: { width: MAXIMO_LADO_ADJUNTO + 1, height: 1, channels: 3, background: '#ffffff' } }).webp().toBuffer(),
        'image/webp', 400, 'solicitud_invalida'],
      [Buffer.from('GIF89a', 'ascii'), 'image/gif', 415, 'formato_no_admitido'],
    ];
    for (const [contenido, tipo, estado, codigo] of invalidos) {
      const respuesta = await subir(adminCentro, contenido, tipo);
      expect(respuesta.statusCode, `${tipo}/${contenido.length}`).toBe(estado);
      expect(respuesta.json()).toMatchObject({ ok: false, codigo });
    }
    expect(await conteoAdjuntos()).toBe(3);

    const jpegBase = await jpegPrivado();
    const exacto = await subir(adminCentro, jpegRelleno(jpegBase, MAXIMO_BYTES_ADJUNTO), 'image/jpeg');
    expect(exacto.statusCode).toBe(201);
    expect(exacto.json().bytes).toBeLessThan(MAXIMO_BYTES_ADJUNTO);
    const descargaExacto = await descargar(adminCentro, exacto.json().id);
    expect(descargaExacto.statusCode).toBe(200);
    expect(descargaExacto.rawPayload.length).toBe(exacto.json().bytes);
    const excedido = await subir(adminCentro, jpegRelleno(jpegBase, MAXIMO_BYTES_ADJUNTO + 1), 'image/jpeg');
    expect(excedido.statusCode).toBe(413);
    expect(excedido.json()).toMatchObject({ ok: false, codigo: 'archivo_demasiado_grande' });
    expect(await conteoAdjuntos()).toBe(4);

    expect((await prueba.pedir('GET', `/compras/${compraId}/adjuntos`, adminNorte)).statusCode).toBe(404);
    expect((await descargar(adminNorte, adjuntoJpeg.id)).statusCode).toBe(404);
    expect((await subir(adminNorte, await jpegPrivado(), 'image/jpeg')).statusCode).toBe(404);
    expect((await descargar(adminCentro, adjuntoJpeg.id, '999999')).statusCode).toBe(404);
    expect((await descargar(adminCentro, '999999')).statusCode).toBe(404);
  });

  it('exige los permisos de consulta de adjuntos y auditoría avanzada sin exponer imágenes a otros perfiles', async () => {
    expect((await prueba.pedir('GET', `/compras/${compraId}/adjuntos`, operador)).statusCode).toBe(403);
    expect((await descargar(operador, adjuntoJpeg.id)).statusCode).toBe(403);
    expect((await subir(operador, await jpegPrivado(), 'image/jpeg')).statusCode).toBe(403);

    await concederAlVendedor('compras', 'consultar_adjuntos');
    const operadorConConsulta = await prueba.ingresar('operador');
    expect((await prueba.pedir('GET', `/compras/${compraId}/adjuntos`, operadorConConsulta)).statusCode).toBe(403);
    expect((await descargar(operadorConConsulta, adjuntoJpeg.id)).statusCode).toBe(403);

    await concederAlVendedor('auditoria', 'consultar_avanzada');
    const operadorConAuditoria = await prueba.ingresar('operador');
    const listado = await prueba.pedir('GET', `/compras/${compraId}/adjuntos`, operadorConAuditoria);
    expect(listado.statusCode).toBe(200);
    expect(listado.json().total).toBe(4);
    expect((await descargar(operadorConAuditoria, adjuntoPng.id)).statusCode).toBe(200);
    expect((await subir(operadorConAuditoria, await jpegPrivado(), 'image/jpeg')).statusCode).toBe(403);
  });

  it('rechaza contenido alterado y revierte la transacción cuando falla el almacenamiento', async () => {
    const [fila] = await prueba.db.query<{ clave: string }[]>(
      'SELECT clave_almacenamiento AS clave FROM adjuntos_compra WHERE id = CAST(? AS UNSIGNED)', [adjuntoJpeg.id]);
    const ruta = join(directorioAdjuntos, fila.clave);
    const original = readFileSync(ruta);
    const alterado = Buffer.from(original);
    alterado[0] = alterado[0] ^ 0xff;
    writeFileSync(ruta, alterado);
    try {
      const danada = await descargar(adminCentro, adjuntoJpeg.id);
      expect(danada.statusCode).toBe(500);
      expect(danada.json()).toMatchObject({ ok: false, codigo: 'error_interno' });
      expect(await detalleEvento(adjuntoJpeg.id, 'adjunto_compra', 'descarga')).toHaveLength(1);
    } finally {
      writeFileSync(ruta, original);
    }
    expect((await descargar(adminCentro, adjuntoJpeg.id)).statusCode).toBe(200);

    const adjuntosAntes = await conteoAdjuntos();
    const [auditoriasAntes] = await prueba.db.query<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM eventos_auditoria WHERE tipo = 'compras.registrar' AND entidad = 'adjunto_compra'");
    const respaldo = `${directorioAdjuntos}-respaldo`;
    renameSync(directorioAdjuntos, respaldo);
    writeFileSync(directorioAdjuntos, 'bloqueo temporal');
    try {
      const fallida = await subir(adminCentro, await jpegPrivado(), 'image/jpeg');
      expect(fallida.statusCode).toBe(500);
      expect(fallida.json()).toMatchObject({ ok: false, codigo: 'error_interno' });
      expect(await conteoAdjuntos()).toBe(adjuntosAntes);
      const [auditoriasDespues] = await prueba.db.query<{ total: number }[]>(
        "SELECT COUNT(*) AS total FROM eventos_auditoria WHERE tipo = 'compras.registrar' AND entidad = 'adjunto_compra'");
      expect(Number(auditoriasDespues.total)).toBe(Number(auditoriasAntes.total));
    } finally {
      unlinkSync(directorioAdjuntos);
      renameSync(respaldo, directorioAdjuntos);
    }
    expect(readdirSync(directorioAdjuntos).some(nombre => nombre.startsWith('.temporal-'))).toBe(false);
  });
});
