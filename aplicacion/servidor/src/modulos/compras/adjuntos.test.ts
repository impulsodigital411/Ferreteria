import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';
import {
  MAXIMO_BYTES_ADJUNTO,
  MAXIMO_LADO_ADJUNTO,
  MAXIMO_PIXELES_ADJUNTO,
  procesarAdjunto,
  verificarProcesadorImagenes,
} from './adjuntos-almacenamiento.js';
import {
  MUESTRA_JPEG_ORIENTADA,
  MUESTRA_PNG_METADATOS,
  MUESTRA_WEBP,
  MUESTRA_WEBP_ANIMADO,
  MUESTRA_WEBP_LADO_EXCESIVO,
} from './muestras-imagenes.js';
import { validarMetadatos, type FormatoAdjunto } from './reglas-imagenes.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

function binarioImagemagick(comando: string): boolean {
  const resultado = spawnSync(comando, ['-version'], { encoding: 'utf8', timeout: 3000 });
  return resultado.status === 0 && /ImageMagick/i.test(`${resultado.stdout ?? ''}${resultado.stderr ?? ''}`);
}

const HAY_IMAGEMAGICK = binarioImagemagick('magick')
  || (binarioImagemagick('identify') && binarioImagemagick('convert'));
const PROCESADOR_ENTORNO = (process.env.FERRETERIA_PROCESADOR_IMAGENES ?? 'sharp').trim().toLowerCase();
const PROCESADORES: Array<'sharp' | 'imagemagick'> = PROCESADOR_ENTORNO === 'imagemagick'
  ? ['imagemagick']
  : PROCESADOR_ENTORNO === 'sharp'
    ? ['sharp', ...(HAY_IMAGEMAGICK ? ['imagemagick' as const] : [])]
    : ['sharp'];

async function jpegPrivado() {
  return Buffer.from(MUESTRA_JPEG_ORIENTADA);
}

async function pngConMetadatos() {
  return Buffer.from(MUESTRA_PNG_METADATOS);
}

async function webpPrivado() {
  return Buffer.from(MUESTRA_WEBP);
}

async function webpAnimado() {
  return Buffer.from(MUESTRA_WEBP_ANIMADO);
}

function formatoDeImagen(contenido: Buffer): FormatoAdjunto | null {
  if (contenido.length >= 3 && contenido[0] === 0xff && contenido[1] === 0xd8 && contenido[2] === 0xff) return 'jpeg';
  if (contenido.length >= 8 && contenido.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (contenido.length >= 12 && contenido.toString('ascii', 0, 4) === 'RIFF'
    && contenido.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

function dimensionesJpeg(contenido: Buffer) {
  let indice = 2;
  while (indice + 9 <= contenido.length) {
    if (contenido[indice] !== 0xff) {
      indice++;
      continue;
    }
    let marcador = contenido[indice + 1];
    while (marcador === 0xff && indice + 2 < contenido.length) {
      indice++;
      marcador = contenido[indice + 1];
    }
    if (marcador === 0xd8 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd7)) {
      indice += 2;
      continue;
    }
    if (marcador === 0xd9 || marcador === 0xda || indice + 4 > contenido.length) break;
    const longitud = contenido.readUInt16BE(indice + 2);
    if (longitud < 2) break;
    const esSof = marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador);
    if (esSof) {
      return { alto: contenido.readUInt16BE(indice + 5), ancho: contenido.readUInt16BE(indice + 7) };
    }
    indice += 2 + longitud;
  }
  return { ancho: 0, alto: 0 };
}

function dimensionesPng(contenido: Buffer) {
  if (contenido.length < 24) return { ancho: 0, alto: 0 };
  return { ancho: contenido.readUInt32BE(16), alto: contenido.readUInt32BE(20) };
}

function dimensionesWebp(contenido: Buffer) {
  let indice = 12;
  while (indice + 8 <= contenido.length) {
    const tipo = contenido.toString('ascii', indice, indice + 4);
    const tamano = contenido.readUInt32LE(indice + 4);
    const datos = indice + 8;
    if (datos + tamano > contenido.length) break;
    if (tipo === 'VP8X' && tamano >= 10) {
      return {
        ancho: 1 + (contenido[datos + 4] | (contenido[datos + 5] << 8) | (contenido[datos + 6] << 16)),
        alto: 1 + (contenido[datos + 7] | (contenido[datos + 8] << 8) | (contenido[datos + 9] << 16)),
      };
    }
    if (tipo === 'VP8 ' && tamano >= 10) {
      return {
        ancho: contenido.readUInt16LE(datos + 6) & 0x3fff,
        alto: contenido.readUInt16LE(datos + 8) & 0x3fff,
      };
    }
    if (tipo === 'VP8L' && tamano >= 5) {
      const bits = contenido.readUInt32LE(datos + 1);
      return { ancho: (bits & 0x3fff) + 1, alto: ((bits >> 14) & 0x3fff) + 1 };
    }
    indice = datos + tamano + (tamano % 2);
  }
  return { ancho: 0, alto: 0 };
}

function dimensionesImagen(contenido: Buffer, formato: FormatoAdjunto) {
  if (formato === 'jpeg') return dimensionesJpeg(contenido);
  if (formato === 'png') return dimensionesPng(contenido);
  return dimensionesWebp(contenido);
}

function tieneChunk(contenido: Buffer, tipo: 'png' | 'webp', nombre: string): boolean {
  if (tipo === 'png') {
    let indice = 8;
    while (indice + 8 <= contenido.length) {
      const tamano = contenido.readUInt32BE(indice);
      if (contenido.toString('ascii', indice + 4, indice + 8) === nombre) return true;
      indice += 12 + tamano;
    }
    return false;
  }
  let indice = 12;
  while (indice + 8 <= contenido.length) {
    const tamano = contenido.readUInt32LE(indice + 4);
    if (contenido.toString('ascii', indice, indice + 4) === nombre) return true;
    indice += 8 + tamano + (tamano % 2);
  }
  return false;
}

function tieneExif(contenido: Buffer, formato: FormatoAdjunto): boolean {
  if (formato === 'jpeg') return contenido.indexOf(Buffer.from('Exif\0\0', 'ascii')) >= 0;
  if (formato === 'png') return tieneChunk(contenido, 'png', 'eXIf');
  return tieneChunk(contenido, 'webp', 'EXIF');
}

function pngTieneAlfa(contenido: Buffer): boolean {
  if (contenido.length < 26) return false;
  const tipoColor = contenido[25];
  return tipoColor === 4 || tipoColor === 6 || tieneChunk(contenido, 'png', 'tRNS');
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
  for (const procesador of PROCESADORES) {
    it(`conserva el formato, corrige orientación y elimina metadatos con ${procesador}`, async () => {
      const opciones = { procesador };
      const originalJpeg = await jpegPrivado();
      expect(tieneExif(originalJpeg, 'jpeg')).toBe(true);
      const jpeg = await procesarAdjunto(originalJpeg, 'image/jpeg', opciones);
      expect(jpeg.formato).toBe('jpeg');
      expect(jpeg.huella).toEqual(createHash('sha256').update(jpeg.contenido).digest());
      expect(formatoDeImagen(jpeg.contenido)).toBe('jpeg');
      expect(dimensionesImagen(jpeg.contenido, 'jpeg')).toEqual({ ancho: 12, alto: 24 });
      expect(tieneExif(jpeg.contenido, 'jpeg')).toBe(false);

      const originalPng = await pngConMetadatos();
      expect(tieneExif(originalPng, 'png')).toBe(true);
      const png = await procesarAdjunto(originalPng, 'image/png', opciones);
      expect(png.formato).toBe('png');
      expect(formatoDeImagen(png.contenido)).toBe('png');
      expect(dimensionesImagen(png.contenido, 'png')).toEqual({ ancho: 32, alto: 24 });
      expect(pngTieneAlfa(png.contenido)).toBe(true);
      expect(tieneExif(png.contenido, 'png')).toBe(false);

      const webp = await procesarAdjunto(await webpPrivado(), 'image/webp', opciones);
      expect(webp.formato).toBe('webp');
      expect(formatoDeImagen(webp.contenido)).toBe('webp');
      expect(dimensionesImagen(webp.contenido, 'webp')).toEqual({ ancho: 40, alto: 30 });
    });

    it(`rechaza formatos incoherentes, archivos dañados, animados y dimensiones excesivas con ${procesador}`, async () => {
      const jpeg = await jpegPrivado();
      const png = await pngConMetadatos();
      const rechazos: Array<[Buffer, string, number]> = [
        [Buffer.alloc(0), 'image/jpeg', 400],
        [jpeg.subarray(0, jpeg.length - 20), 'image/jpeg', 400],
        [png, 'image/jpeg', 400],
        [jpeg, 'image/webp', 400],
        [await webpAnimado(), 'image/webp', 400],
        [Buffer.from(MUESTRA_WEBP_LADO_EXCESIVO), 'image/webp', 400],
        [Buffer.alloc(MAXIMO_BYTES_ADJUNTO + 1), 'image/jpeg', 413],
      ];
      for (const [contenido, tipo, estado] of rechazos) {
        const error = await procesarAdjunto(contenido, tipo, { procesador }).catch((capturado: unknown) => capturado);
        expect(error).toBeInstanceOf(ErrorHttp);
        expect((error as ErrorHttp).statusCode, `${procesador}/${tipo}/${contenido.length}`).toBe(estado);
      }
    });

    it(`aplica el tiempo máximo de procesamiento con ${procesador}`, async () => {
      const error = await procesarAdjunto(await jpegPrivado(), 'image/jpeg', {
        procesador,
        tiempoMaximoMs: 1,
      }).catch((capturado: unknown) => capturado);
      expect(error).toBeInstanceOf(ErrorHttp);
      expect((error as ErrorHttp).statusCode).toBe(503);
    });
  }

  it('valida páginas y dimensiones antes de transformar', () => {
    expect(MAXIMO_PIXELES_ADJUNTO).toBe(40_000_000);
    expect(validarMetadatos({ formato: 'jpeg', ancho: 1, alto: 1, paginas: 1 }, 'jpeg')).toBe('jpeg');
    for (const metadatos of [
      { formato: 'webp', ancho: 8000, alto: 5001, paginas: 1 },
      { formato: 'jpeg', ancho: MAXIMO_LADO_ADJUNTO + 1, alto: 1, paginas: 1 },
      { formato: 'jpeg', ancho: 10, alto: 10, paginas: 2 },
    ]) {
      const error = (() => {
        try {
          validarMetadatos(metadatos, metadatos.formato as FormatoAdjunto);
        } catch (capturado) {
          return capturado;
        }
        return null;
      })();
      expect(error).toBeInstanceOf(ErrorHttp);
      expect((error as ErrorHttp).statusCode).toBe(400);
    }
  });

  it('comprueba el procesador configurado antes de desplegar', async () => {
    const resultado = await verificarProcesadorImagenes(process.env);
    expect(['sharp', 'imagemagick']).toContain(resultado.procesador);
    expect(resultado.tiempoMaximoMs).toBeGreaterThanOrEqual(100);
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
    const originalJpeg = await jpegPrivado();
    expect(dimensionesImagen(originalJpeg, 'jpeg')).toEqual({ ancho: 24, alto: 12 });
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
    expect(formatoDeImagen(descargaJpeg.rawPayload)).toBe('jpeg');
    expect(dimensionesImagen(descargaJpeg.rawPayload, 'jpeg')).toEqual({ ancho: 12, alto: 24 });
    expect(tieneExif(descargaJpeg.rawPayload, 'jpeg')).toBe(false);

    const descargaPng = await descargar(adminCentro, adjuntoPng.id);
    expect(descargaPng.statusCode).toBe(200);
    expect(descargaPng.headers['content-type']).toBe('image/png');
    expect(descargaPng.headers['content-disposition']).toContain(`.png"`);
    expect(formatoDeImagen(descargaPng.rawPayload)).toBe('png');
    expect(tieneExif(descargaPng.rawPayload, 'png')).toBe(false);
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
      [Buffer.from(MUESTRA_WEBP_LADO_EXCESIVO), 'image/webp', 400, 'solicitud_invalida'],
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
