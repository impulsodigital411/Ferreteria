import { randomUUID } from 'node:crypto';
import type { HTTPMethods } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

describe.runIf(Boolean(binarios))('precios, sugerencias y ajustes masivos con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let adminParalelo: string;
  let adminNorte: string;
  let operador: string;
  let proveedorId: string;
  let categoriaA: string;
  let categoriaB: string;
  let marcaA: string;
  let marcaB: string;
  let variante1: string;
  let variante2: string;
  let variante3: string;
  let varianteInactiva: string;
  let compraV1Reciente: string;
  let compraV1Norte: string;
  let compraV3: string;

  function pedir(metodo: HTTPMethods, ruta: string, cookie: string, payload?: unknown) {
    return prueba.api.inject({
      method: metodo,
      url: '/api/v1' + ruta,
      headers: { ...cabeceras, cookie },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  }

  function pedirConCabecera(
    metodo: HTTPMethods, ruta: string, cookie: string, payload: unknown, extra: Record<string, string>,
  ) {
    return prueba.api.inject({
      method: metodo,
      url: '/api/v1' + ruta,
      headers: { ...cabeceras, cookie, ...extra },
      payload: payload as object,
    });
  }

  async function crearProducto(categoriaId: string, marcaId: string, nombre: string, clave: string) {
    const fila = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, marca_id, nombre, clave_identidad)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?)`,
    [categoriaId, marcaId, nombre, clave]);
    return String(fila.insertId);
  }

  async function crearVariante(
    productoId: string, unidadId: string, codigo: string, nombre: string, clave: string, activa = 1,
  ) {
    const fila = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO variantes (producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante, activa)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, ?, ?, ?, ?)`,
    [productoId, unidadId, codigo, nombre, clave, activa]);
    return String(fila.insertId);
  }

  async function crearPresentacionBase(varianteId: string, unidadId: string) {
    const fila = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO presentaciones (variante_id, unidad_id, escala, codigo, nombre, factor)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, 'base', 'Unidad', '1')`,
    [varianteId, unidadId]);
    return String(fila.insertId);
  }

  async function crearCompra(
    cookie: string, varianteId: string, presentacionId: string, cantidad: string, importe: string, recibidaEn: string,
  ) {
    const respuesta = await pedir('POST', '/compras', cookie, {
      proveedorId,
      recibidaEn,
      claveIdempotencia: `compra-precios-${randomUUID()}`,
      detalles: [{ varianteId, presentacionId, cantidad, importe }],
    });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json().id as string;
  }

  async function conceder(usuarioId: number, claves: readonly string[]) {
    for (const clave of claves) {
      const [modulo, accion] = clave.split('.');
      await prueba.db.query(`
        INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
        SELECT CAST(? AS UNSIGNED), id, 'conceder' FROM permisos WHERE modulo = ? AND accion = ?`,
      [usuarioId, modulo, accion]);
    }
  }

  async function revocar(usuarioId: number, claves: readonly string[]) {
    for (const clave of claves) {
      const [modulo, accion] = clave.split('.');
      await prueba.db.query(`
        DELETE up FROM usuario_permisos AS up
        JOIN permisos AS p ON p.id = up.permiso_id
        WHERE up.usuario_id = CAST(? AS UNSIGNED) AND p.modulo = ? AND p.accion = ?`,
      [usuarioId, modulo, accion]);
    }
  }

  async function precioGeneral(varianteId: string) {
    const [fila] = await prueba.db.query<{ precio: string | null; margen: string | null; version: string }[]>(`
      SELECT CAST(precio AS CHAR) AS precio, CAST(margen_objetivo AS CHAR) AS margen,
        CAST(version AS CHAR) AS version FROM precios WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteId]);
    return fila;
  }

  async function precioSucursal(varianteId: string, sucursalId = '1') {
    const [fila] = await prueba.db.query<{ precio: string | null; margen: string | null; version: string }[]>(`
      SELECT CAST(precio AS CHAR) AS precio, CAST(margen_objetivo AS CHAR) AS margen,
        CAST(version AS CHAR) AS version FROM precios_sucursal
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`, [sucursalId, varianteId]);
    return fila;
  }

  async function contarHistorial(varianteId: string) {
    const [fila] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM historial_precios WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteId]);
    return Number(fila.total);
  }

  async function contarAuditoria(tipo: string, referencia: string) {
    const [fila] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM eventos_auditoria WHERE tipo = ? AND referencia = ?`, [tipo, referencia]);
    return Number(fila.total);
  }

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro');
    adminParalelo = await prueba.ingresar('admin-centro');
    adminNorte = await prueba.ingresar('admin-norte');
    operador = await prueba.ingresar('operador');

    const proveedor = await pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Precios' });
    expect(proveedor.statusCode).toBe(201);
    proveedorId = proveedor.json().id;

    const [unidad] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'u'");
    const nuevaCategoria = async (nombre: string) => String((await prueba.db.query<{ insertId: bigint }>(
      'INSERT INTO categorias (nombre) VALUES (?)', [nombre])).insertId);
    const nuevaMarca = async (nombre: string) => String((await prueba.db.query<{ insertId: bigint }>(
      'INSERT INTO marcas (nombre) VALUES (?)', [nombre])).insertId);
    categoriaA = await nuevaCategoria('Precios categoría A');
    categoriaB = await nuevaCategoria('Precios categoría B');
    marcaA = await nuevaMarca('Precios marca A');
    marcaB = await nuevaMarca('Precios marca B');

    const producto1 = await crearProducto(categoriaA, marcaA, 'Arandela A', 'arandela-a');
    const producto2 = await crearProducto(categoriaA, marcaA, 'Arandela B', 'arandela-b');
    const producto3 = await crearProducto(categoriaB, marcaB, 'Taladro C', 'taladro-c');
    const productoInactivo = await crearProducto(categoriaA, marcaA, 'Arandela inactiva D', 'arandela-inactiva-d');
    variante1 = await crearVariante(producto1, unidad.id, 'MYA-PRC1', 'Arandela 8', 'arandela-8');
    variante2 = await crearVariante(producto2, unidad.id, 'MYA-PRC2', 'Arandela 10', 'arandela-10');
    variante3 = await crearVariante(producto3, unidad.id, 'MYA-PRC3', 'Taladro 500', 'taladro-500');
    varianteInactiva = await crearVariante(productoInactivo, unidad.id, 'MYA-PRC4', 'Arandela inactiva', 'arandela-inactiva', 0);

    const presentacion1 = await crearPresentacionBase(variante1, unidad.id);
    const presentacion3 = await crearPresentacionBase(variante3, unidad.id);
    await crearPresentacionBase(variante2, unidad.id);
    await crearPresentacionBase(varianteInactiva, unidad.id);

    compraV1Reciente = await crearCompra(admin, variante1, presentacion1, '2', '260.00', '2026-12-20T10:00:00Z');
    await crearCompra(admin, variante1, presentacion1, '1', '100.00', '2026-12-19T10:00:00Z');
    compraV1Norte = await crearCompra(adminNorte, variante1, presentacion1, '1', '500.00', '2026-12-20T11:00:00Z');
    compraV3 = await crearCompra(admin, variante3, presentacion3, '1', '200.00', '2026-12-20T09:00:00Z');
  }, 60_000);

  afterAll(async () => prueba?.cerrar());

  it('consulta precios, edita generales y excepciones locales, retira y audita', async () => {
    const listadoInicial = await pedir('GET', '/precios', operador);
    expect(listadoInicial.statusCode).toBe(200);
    const listadoInicialCuerpo = listadoInicial.json();
    expect(listadoInicialCuerpo.sucursalId).toBe('1');
    expect(listadoInicialCuerpo.precios.find((p: { varianteId: string }) => p.varianteId === variante1)).toMatchObject({
      codigoInterno: 'MYA-PRC1',
      general: { precio: null, margenObjetivo: null, version: '0', actualizadoEn: null },
      sucursal: { id: '1', precio: null, margenObjetivo: null, version: '0', tieneExcepcion: false },
      efectivo: { precio: null, margenObjetivo: null, origenPrecio: null, origenMargen: null },
    });
    expect(JSON.stringify(listadoInicial.json())).not.toContain('costo');

    const detalleInicial = await pedir('GET', `/precios/${variante1}`, admin);
    expect(detalleInicial.statusCode).toBe(200);
    expect(detalleInicial.json()).toMatchObject({
      varianteId: variante1,
      nombre: 'Arandela 8',
      producto: { nombre: 'Arandela A' },
      categoria: { id: categoriaA, nombre: 'Precios categoría A' },
      marca: { id: marcaA, nombre: 'Precios marca A' },
      general: { precio: null, margenObjetivo: null, version: '0' },
      sucursal: { id: '1', precio: null, version: '0', tieneExcepcion: false },
    });
    expect((await pedir('GET', '/precios/999999', admin)).statusCode).toBe(404);
    for (const ruta of [
      '/precios?pagina=0', '/precios?limite=101', '/precios?categoriaId=0', '/precios?extra=1',
      `/precios/${variante1}/historial?ambito=otro`,
    ]) expect((await pedir('GET', ruta, admin)).statusCode, ruta).toBe(400);

    expect((await pedir('PUT', `/precios/${variante1}`, operador, { precio: '100', version: '0' })).statusCode).toBe(403);
    expect((await pedir('PUT', `/precios/${variante1}/sucursal`, operador, { precio: '100', version: '0' })).statusCode).toBe(403);
    expect((await pedir('DELETE', `/precios/${variante1}/sucursal`, operador, { version: '1' })).statusCode).toBe(403);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=1`, operador)).statusCode).toBe(403);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=sucursal`, operador)).statusCode).toBe(403);

    const altaGeneral = await pedir('PUT', `/precios/${variante1}`, admin, {
      precio: '100', margenObjetivo: '30', version: '0',
    });
    expect(altaGeneral.statusCode).toBe(200);
    expect(altaGeneral.json()).toMatchObject({
      varianteId: variante1, precio: '100.0000', margenObjetivo: '30.0000', version: '1',
      actualizadoEn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '100.0000', margen: '30.0000', version: '1' });
    const [historialAlta] = await prueba.db.query<{
      sucursal_id: string | null; version: string; precio_anterior: string | null; precio_nuevo: string | null;
      margen_anterior: string | null; margen_nuevo: string | null; solicitud_id: string | null; usuario_id: string;
    }[]>(`
      SELECT CAST(sucursal_id AS CHAR) AS sucursal_id, CAST(version AS CHAR) AS version,
        CAST(precio_anterior AS CHAR) AS precio_anterior, CAST(precio_nuevo AS CHAR) AS precio_nuevo,
        CAST(margen_anterior AS CHAR) AS margen_anterior, CAST(margen_nuevo AS CHAR) AS margen_nuevo,
        CAST(solicitud_id AS CHAR) AS solicitud_id, CAST(usuario_id AS CHAR) AS usuario_id
      FROM historial_precios WHERE variante_id = CAST(? AS UNSIGNED) AND sucursal_id IS NULL`, [variante1]);
    expect(historialAlta).toMatchObject({
      sucursal_id: null, version: '1', precio_anterior: null, precio_nuevo: '100.0000',
      margen_anterior: null, margen_nuevo: '30.0000', solicitud_id: null, usuario_id: '1',
    });
    const [auditoriaAlta] = await prueba.db.query<{ entidad: string; detalle: string; sucursal_id: string | null }[]>(`
      SELECT entidad, CAST(detalle AS CHAR) AS detalle, CAST(sucursal_id AS CHAR) AS sucursal_id
      FROM eventos_auditoria WHERE tipo = 'precios.editar_general' AND referencia = ? ORDER BY id DESC LIMIT 1`, [variante1]);
    expect(auditoriaAlta).toMatchObject({ entidad: 'precio', sucursal_id: null });
    expect(JSON.parse(auditoriaAlta.detalle)).toEqual({
      idSolicitud: expect.stringMatching(/^[0-9a-f-]{36}$/), operacion: 'alta',
      precio: {
        varianteId: variante1, sucursalId: null, version: '1', precioAnterior: null, precioNuevo: '100.0000',
        margenAnterior: null, margenNuevo: '30.0000',
      },
    });

    const sinCambios = await pedir('PUT', `/precios/${variante1}`, admin, {
      precio: '100.0000', margenObjetivo: '30', version: '1',
    });
    expect(sinCambios.statusCode).toBe(200);
    expect(sinCambios.json().version).toBe('1');
    expect(await contarHistorial(variante1)).toBe(1);
    expect(await contarAuditoria('precios.editar_general', variante1)).toBe(1);

    for (const [cuerpo, esperado] of [
      [{ precio: '90', version: '0' }, 409], [{}, 400],
      [{ precio: '0', version: '1' }, 400], [{ margenObjetivo: '100', version: '1' }, 400],
      [{ margenObjetivo: '-1', version: '1' }, 400], [{ precio: '90' }, 400],
      [{ precio: '90', version: '1', extra: true }, 400], [{ precio: null, version: '0' }, 409],
    ] as const) {
      expect((await pedir('PUT', `/precios/${variante1}`, admin, cuerpo)).statusCode, JSON.stringify(cuerpo)).toBe(esperado);
    }
    expect((await pedir('PUT', '/precios/999999', admin, { precio: '10', version: '0' })).statusCode).toBe(404);
    expect((await pedir('PUT', `/precios/${varianteInactiva}`, admin, { precio: '10', version: '0' })).statusCode).toBe(409);

    const margenActualizado = await pedir('PUT', `/precios/${variante1}`, admin, {
      margenObjetivo: '25.5', version: '1',
    });
    expect(margenActualizado.statusCode).toBe(200);
    expect(margenActualizado.json()).toMatchObject({
      precio: '100.0000', margenObjetivo: '25.5000', version: '2',
    });

    expect((await pedir('PUT', `/precios/${variante2}`, admin, {
      precio: '200', margenObjetivo: '20', version: '0',
    })).statusCode).toBe(200);
    expect((await pedir('PUT', `/precios/${variante3}`, admin, {
      precio: '50', margenObjetivo: '10', version: '0',
    })).statusCode).toBe(200);

    const altaLocal = await pedir('PUT', `/precios/${variante1}/sucursal`, admin, {
      precio: '120.5', margenObjetivo: '35', version: '0',
    });
    expect(altaLocal.statusCode).toBe(200);
    expect(altaLocal.json()).toMatchObject({
      general: { precio: '100.0000', margenObjetivo: '25.5000', version: '2' },
      sucursal: { id: '1', precio: '120.5000', margenObjetivo: '35.0000', version: '1', tieneExcepcion: true },
      efectivo: { precio: '120.5000', margenObjetivo: '35.0000', origenPrecio: 'sucursal', origenMargen: 'sucursal' },
    });
    await expect(precioSucursal(variante1)).resolves.toMatchObject({ version: '1' });
    expect(await contarAuditoria('precios.editar_sucursal', variante1)).toBe(1);

    const detalleNorte = await pedir('GET', `/precios/${variante1}`, adminNorte);
    expect(detalleNorte.statusCode).toBe(200);
    expect(detalleNorte.json()).toMatchObject({
      general: { precio: '100.0000', margenObjetivo: '25.5000', version: '2' },
      sucursal: { id: '2', precio: null, margenObjetivo: null, version: '0', tieneExcepcion: false },
      efectivo: { precio: '100.0000', margenObjetivo: '25.5000', origenPrecio: 'general', origenMargen: 'general' },
    });

    const localSinCambios = await pedir('PUT', `/precios/${variante1}/sucursal`, admin, {
      precio: '120.5000', version: '1',
    });
    expect(localSinCambios.statusCode).toBe(200);
    expect(localSinCambios.json().sucursal.version).toBe('1');
    const margenLocalNulo = await pedir('PUT', `/precios/${variante1}/sucursal`, admin, {
      margenObjetivo: null, version: '1',
    });
    expect(margenLocalNulo.statusCode).toBe(200);
    expect(margenLocalNulo.json()).toMatchObject({
      sucursal: { precio: '120.5000', margenObjetivo: null, version: '2' },
      efectivo: { margenObjetivo: '25.5000', origenMargen: 'general' },
    });
    expect((await pedir('PUT', `/precios/${variante1}/sucursal`, admin, {
      precio: null, version: '2',
    })).statusCode).toBe(400);
    expect((await pedir('PUT', `/precios/${variante2}/sucursal`, admin, {
      margenObjetivo: '15', version: '0',
    })).statusCode).toBe(400);
    expect((await pedir('PUT', `/precios/${varianteInactiva}/sucursal`, admin, {
      precio: '10', version: '0',
    })).statusCode).toBe(409);

    const retiro = await pedir('DELETE', `/precios/${variante1}/sucursal`, admin, { version: '2' });
    expect(retiro.statusCode).toBe(200);
    expect(retiro.json()).toMatchObject({
      general: { precio: '100.0000', version: '2' },
      sucursal: { id: '1', precio: null, margenObjetivo: null, version: '3', tieneExcepcion: false },
      efectivo: { precio: '100.0000', origenPrecio: 'general' },
    });
    expect(await precioSucursal(variante1)).toMatchObject({ precio: null, margen: null, version: '3' });
    expect(await contarAuditoria('precios.editar_sucursal', variante1)).toBe(3);
    const historialLocal = await pedir('GET', `/precios/${variante1}/historial?ambito=sucursal`, admin);
    expect(historialLocal.statusCode).toBe(200);
    expect(historialLocal.json()).toMatchObject({
      varianteId: variante1, sucursalId: '1', total: 3,
      historial: [
        { version: '3', precioAnterior: '120.5000', precioNuevo: null, margenAnterior: null, margenNuevo: null },
        { version: '2', precioAnterior: '120.5000', precioNuevo: '120.5000', margenAnterior: '35.0000', margenNuevo: null },
        { version: '1', precioAnterior: null, precioNuevo: '120.5000', margenAnterior: null, margenNuevo: '35.0000' },
      ],
    });
    expect((await pedir('DELETE', `/precios/${variante1}/sucursal`, admin, { version: '2' })).statusCode).toBe(409);
    expect((await pedir('DELETE', `/precios/${variante1}/sucursal`, admin, { version: '3' })).statusCode).toBe(200);
    expect(await precioSucursal(variante1)).toMatchObject({ version: '3' });
    expect(await contarHistorial(variante1)).toBe(5);
    expect((await pedir('DELETE', `/precios/${variante2}/sucursal`, admin, { version: '0' })).statusCode).toBe(404);
    expect((await pedir('DELETE', `/precios/${variante1}/sucursal`, admin)).statusCode).toBe(400);
    const retiroPorConsulta = await pedir('DELETE', `/precios/${variante2}/sucursal?version=0`, admin);
    expect(retiroPorConsulta.statusCode).toBe(404);

    const historialGeneral = await pedir('GET', `/precios/${variante1}/historial?ambito=general`, admin);
    expect(historialGeneral.statusCode).toBe(200);
    expect(historialGeneral.json()).toMatchObject({
      total: 2,
      historial: [
        { version: '2', precioAnterior: '100.0000', precioNuevo: '100.0000', margenAnterior: '30.0000', margenNuevo: '25.5000' },
        { version: '1', precioAnterior: null, precioNuevo: '100.0000', margenAnterior: null, margenNuevo: '30.0000' },
      ],
    });

    const porCategoria = await pedir('GET', `/precios?categoriaId=${categoriaA}`, admin);
    expect(porCategoria.statusCode).toBe(200);
    expect(porCategoria.json().precios.map((fila: { varianteId: string }) => fila.varianteId)).toEqual(
      expect.arrayContaining([variante1, variante2, varianteInactiva]),
    );
    expect(porCategoria.json().precios.map((fila: { varianteId: string }) => fila.varianteId)).not.toContain(variante3);
    const porMarca = await pedir('GET', `/precios?marcaId=${marcaB}`, admin);
    expect(porMarca.json().precios.map((fila: { varianteId: string }) => fila.varianteId)).toEqual([variante3]);
    const porBusqueda = await pedir('GET', '/precios?busqueda=arandela%208', admin);
    expect(porBusqueda.json().precios.map((fila: { varianteId: string }) => fila.varianteId)).toEqual([variante1]);
    expect(JSON.stringify(porCategoria.json())).not.toContain('costo');
  }, 30_000);

  it('calcula sugerencias con el último costo confirmado, margen efectivo y permisos explícitos', async () => {
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general`, admin)).statusCode).toBe(400);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=otro`, admin)).statusCode).toBe(400);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=2`, admin)).statusCode).toBe(403);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=999999`, admin)).statusCode).toBe(403);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=1&extra=1`, admin)).statusCode).toBe(400);

    const sugerenciaCentro = await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=1`, admin);
    expect(sugerenciaCentro.statusCode).toBe(200);
    expect(sugerenciaCentro.json()).toMatchObject({
      varianteId: variante1, ambito: 'general', sucursalReferenciaId: '1',
      margenObjetivo: '25.5000', margenOrigen: 'general',
      costoReferencia: '130.0000', precioSugerido: '174.5000',
      costoReferenciaOrigen: { compraId: compraV1Reciente, recibidaEn: '2026-12-20T10:00:00.000000Z' },
    });
    const sugerenciaNorte = await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=2`, adminNorte);
    expect(sugerenciaNorte.statusCode).toBe(200);
    expect(sugerenciaNorte.json()).toMatchObject({
      sucursalReferenciaId: '2', costoReferencia: '500.0000', precioSugerido: '671.1500',
      costoReferenciaOrigen: { compraId: compraV1Norte },
    });
    expect((await pedir('GET', `/precios/${variante3}/sugerencia?ambito=general&sucursalReferenciaId=1`, admin)).json())
      .toMatchObject({ margenObjetivo: '10.0000', costoReferencia: '200.0000', precioSugerido: '222.2300' });
    expect((await pedir('GET', `/precios/${varianteInactiva}/sugerencia?ambito=general&sucursalReferenciaId=1`, admin)).statusCode).toBe(409);
    expect((await pedir('GET', '/precios/999999/sugerencia?ambito=general&sucursalReferenciaId=1', admin)).statusCode).toBe(404);
    expect((await pedir('GET', `/precios/${variante2}/sugerencia?ambito=general&sucursalReferenciaId=1`, admin)).statusCode).toBe(409);

    await conceder(3, ['precios.editar_general']);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=1`, operador)).statusCode).toBe(403);
    await conceder(3, ['costos.consultar']);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=1`, operador)).statusCode).toBe(403);
    await conceder(3, ['ganancias.consultar']);
    const sugerenciaOperador = await pedir('GET', `/precios/${variante1}/sugerencia?ambito=general&sucursalReferenciaId=1`, operador);
    expect(sugerenciaOperador.statusCode).toBe(200);
    expect(sugerenciaOperador.json()).toMatchObject({
      margenObjetivo: '25.5000', costoReferencia: '130.0000', precioSugerido: '174.5000',
    });

    expect((await pedir('PUT', `/precios/${variante1}/sucursal`, admin, {
      precio: '150', margenObjetivo: '40', version: '3',
    })).statusCode).toBe(200);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=sucursal`, operador)).statusCode).toBe(403);
    await conceder(3, ['precios.editar_sucursal']);
    const sugerenciaLocal = await pedir('GET', `/precios/${variante1}/sugerencia?ambito=sucursal`, operador);
    expect(sugerenciaLocal.statusCode).toBe(200);
    expect(sugerenciaLocal.json()).toMatchObject({
      varianteId: variante1, ambito: 'sucursal', sucursalReferenciaId: '1',
      margenObjetivo: '40.0000', margenOrigen: 'sucursal',
      costoReferencia: '130.0000', precioSugerido: '216.6700',
    });
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=sucursal&sucursalReferenciaId=1`, operador)).statusCode).toBe(200);
    expect((await pedir('GET', `/precios/${variante1}/sugerencia?ambito=sucursal&sucursalReferenciaId=2`, operador)).statusCode).toBe(403);
    const localOtraSucursal = await pedir('GET', `/precios/${variante1}/sugerencia?ambito=sucursal`, adminNorte);
    expect(localOtraSucursal.statusCode).toBe(200);
    expect(localOtraSucursal.json()).toMatchObject({
      sucursalReferenciaId: '2', margenObjetivo: '25.5000', margenOrigen: 'general',
      costoReferencia: '500.0000', precioSugerido: '671.1500',
    });

    expect((await pedir('PUT', `/precios/${variante3}`, admin, {
      margenObjetivo: null, version: '1',
    })).statusCode).toBe(200);
    expect((await pedir('GET', `/precios/${variante3}/sugerencia?ambito=general&sucursalReferenciaId=1`, admin)).statusCode).toBe(409);
    expect((await pedir('PUT', `/precios/${variante3}`, admin, {
      margenObjetivo: '33.3333', version: '2',
    })).statusCode).toBe(200);
    const sugerenciaRedondeo = await pedir('GET', `/precios/${variante3}/sugerencia?ambito=general&sucursalReferenciaId=1`, admin);
    expect(sugerenciaRedondeo.statusCode).toBe(200);
    expect(sugerenciaRedondeo.json()).toMatchObject({
      margenObjetivo: '33.3333', costoReferencia: '200.0000', precioSugerido: '300.0000',
      costoReferenciaOrigen: { compraId: compraV3 },
    });
  }, 30_000);

  it('vista previa y confirma ajustes masivos con filtros, idempotencia, concurrencia y reversión', async () => {
    const previewAdmin = { ambito: 'general', porcentaje: '10', categoriaId: categoriaA };
    const preview = await pedir('POST', '/precios/ajustes-masivos/vista-previa', admin, previewAdmin);
    expect(preview.statusCode).toBe(200);
    const vista = preview.json();
    expect(vista).toMatchObject({
      ambito: 'general', sucursalId: null, porcentaje: '10.0000',
      filtros: { categoriaId: categoriaA, marcaId: null }, total: 2,
      huellaVistaPrevia: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(vista.items).toEqual([
      expect.objectContaining({
        varianteId: variante1, codigoInterno: 'MYA-PRC1', nombre: 'Arandela 8',
        producto: { id: expect.any(String), nombre: 'Arandela A' },
        precioAnterior: '100.0000', precioNuevo: '110.0000', version: '2',
      }),
      expect.objectContaining({
        varianteId: variante2, codigoInterno: 'MYA-PRC2', nombre: 'Arandela 10',
        precioAnterior: '200.0000', precioNuevo: '220.0000', version: '1',
      }),
    ]);
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '100.0000', version: '2' });
    expect(await precioSucursal(variante1)).toMatchObject({ precio: '150.0000', version: '4' });

    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, previewAdmin)).statusCode).toBe(403);
    await conceder(3, ['precios.ajustar_masivo']);
    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, previewAdmin)).statusCode).toBe(200);
    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, {
      ambito: 'sucursal', porcentaje: '10', categoriaId: categoriaA,
    })).statusCode).toBe(200);
    await revocar(3, ['precios.editar_general']);
    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, previewAdmin)).statusCode).toBe(403);
    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, {
      ambito: 'sucursal', porcentaje: '10', categoriaId: categoriaA,
    })).statusCode).toBe(200);
    await conceder(3, ['precios.editar_general']);
    await revocar(3, ['precios.editar_sucursal']);
    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, previewAdmin)).statusCode).toBe(200);
    expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, {
      ambito: 'sucursal', porcentaje: '10', categoriaId: categoriaA,
    })).statusCode).toBe(403);
    await conceder(3, ['precios.editar_sucursal']);

    for (const cuerpo of [
      { ambito: 'general', porcentaje: '0' }, { ambito: 'general', porcentaje: '-100' },
      { ambito: 'general', porcentaje: '100.00001' }, { ambito: 'general' },
      { ambito: 'otro', porcentaje: '10' }, { ambito: 'general', porcentaje: '10', extra: true },
      { ambito: 'general', porcentaje: '10', categoriaId: '0' },
      { ambito: 'general', porcentaje: '10', claveIdempotencia: 'no-permitida' },
    ]) {
      expect((await pedir('POST', '/precios/ajustes-masivos/vista-previa', admin, cuerpo)).statusCode,
        JSON.stringify(cuerpo)).toBe(400);
    }
    const vacia = await pedir('POST', '/precios/ajustes-masivos/vista-previa', admin, {
      ambito: 'general', porcentaje: '10', categoriaId: categoriaA, marcaId: '999999',
    });
    expect(vacia.statusCode).toBe(200);
    expect(vacia.json()).toMatchObject({ total: 0, items: [] });
    const claveVacia = `vacia-${randomUUID()}`;
    expect((await pedir('POST', '/precios/ajustes-masivos/confirmar', operador, {
      ambito: 'general', porcentaje: '10', categoriaId: categoriaA, marcaId: '999999',
      huellaVistaPrevia: vacia.json().huellaVistaPrevia, claveIdempotencia: claveVacia,
    })).statusCode).toBe(409);
    const [solicitudVacia] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [claveVacia]);
    expect(Number(solicitudVacia.total)).toBe(0);

    const previewRedondeo = await pedir('POST', '/precios/ajustes-masivos/vista-previa', admin, {
      ambito: 'general', porcentaje: '-0.0001', categoriaId: categoriaB,
    });
    expect(previewRedondeo.statusCode).toBe(200);
    expect(previewRedondeo.json()).toMatchObject({ total: 0, items: [] });
    expect((await pedir('POST', '/precios/ajustes-masivos/confirmar', admin, {
      ambito: 'general', porcentaje: '-0.0001', categoriaId: categoriaB,
      huellaVistaPrevia: previewRedondeo.json().huellaVistaPrevia, claveIdempotencia: `redondeo-${randomUUID()}`,
    })).statusCode).toBe(409);
    expect(await precioGeneral(variante3)).toMatchObject({ precio: '50.0000', version: '3' });

    const claveGeneral = `masivo-general-${randomUUID()}`;
    const cuerpoConfirmacion = {
      ...previewAdmin, huellaVistaPrevia: vista.huellaVistaPrevia, claveIdempotencia: claveGeneral,
    };
    for (const cuerpo of [
      { ...previewAdmin }, { ...previewAdmin, huellaVistaPrevia: '0'.repeat(64) },
      { ...previewAdmin, huellaVistaPrevia: vista.huellaVistaPrevia },
      { ...cuerpoConfirmacion, extra: true },
    ]) {
      expect((await pedir('POST', '/precios/ajustes-masivos/confirmar', admin, cuerpo)).statusCode,
        JSON.stringify(cuerpo)).toBe(400);
    }
    const claveRechazada = `rechazada-${randomUUID()}`;
    const huellaErronea = await pedir('POST', '/precios/ajustes-masivos/confirmar', admin, {
      ...previewAdmin, huellaVistaPrevia: '0'.repeat(64), claveIdempotencia: claveRechazada,
    });
    expect(huellaErronea.statusCode).toBe(409);
    const [solicitudRechazada] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [claveRechazada]);
    expect(Number(solicitudRechazada.total)).toBe(0);
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '100.0000', version: '2' });

    const historialAntes = await contarHistorial(variante1);
    const auditoriaAntes = await contarAuditoria('precios.ajustar_masivo', variante1);
    const confirmacion = await pedirConCabecera('POST', '/precios/ajustes-masivos/confirmar', admin, {
      ...previewAdmin, huellaVistaPrevia: vista.huellaVistaPrevia, claveIdempotencia: claveGeneral,
    }, { 'idempotency-key': claveGeneral });
    expect(confirmacion.statusCode).toBe(200);
    expect(confirmacion.json()).toEqual({
      ambito: 'general', sucursalId: null, porcentaje: '10.0000',
      filtros: { categoriaId: categoriaA, marcaId: null }, total: 2,
      huellaVistaPrevia: vista.huellaVistaPrevia,
      items: [
        {
          varianteId: variante1, codigoInterno: 'MYA-PRC1', nombre: 'Arandela 8',
          producto: { id: expect.any(String), nombre: 'Arandela A' },
          precioAnterior: '100.0000', precioNuevo: '110.0000', version: '3',
        },
        {
          varianteId: variante2, codigoInterno: 'MYA-PRC2', nombre: 'Arandela 10',
          producto: { id: expect.any(String), nombre: 'Arandela B' },
          precioAnterior: '200.0000', precioNuevo: '220.0000', version: '2',
        },
      ],
    });
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '110.0000', margen: '25.5000', version: '3' });
    expect(await precioGeneral(variante2)).toMatchObject({ precio: '220.0000', margen: '20.0000', version: '2' });
    expect(await precioSucursal(variante1)).toMatchObject({ precio: '150.0000', margen: '40.0000', version: '4' });
    expect(await contarHistorial(variante1)).toBe(historialAntes + 1);
    expect(await contarAuditoria('precios.ajustar_masivo', variante1)).toBe(auditoriaAntes + 1);
    const [historialMasivo] = await prueba.db.query<{
      version: string; precio_anterior: string; precio_nuevo: string; margen_anterior: string; margen_nuevo: string;
      solicitud_id: string;
    }[]>(`
      SELECT CAST(version AS CHAR) AS version, CAST(precio_anterior AS CHAR) AS precio_anterior,
        CAST(precio_nuevo AS CHAR) AS precio_nuevo, CAST(margen_anterior AS CHAR) AS margen_anterior,
        CAST(margen_nuevo AS CHAR) AS margen_nuevo, CAST(solicitud_id AS CHAR) AS solicitud_id
      FROM historial_precios
      WHERE variante_id = CAST(? AS UNSIGNED) AND sucursal_id IS NULL AND solicitud_id IS NOT NULL
      ORDER BY id DESC LIMIT 1`, [variante1]);
    expect(historialMasivo).toMatchObject({
      version: '3', precio_anterior: '100.0000', precio_nuevo: '110.0000',
      margen_anterior: '25.5000', margen_nuevo: '25.5000',
    });
    const [auditoriaMasiva] = await prueba.db.query<{ detalle: string; sucursal_id: string | null }[]>(`
      SELECT CAST(detalle AS CHAR) AS detalle, CAST(sucursal_id AS CHAR) AS sucursal_id
      FROM eventos_auditoria WHERE tipo = 'precios.ajustar_masivo' AND referencia = ? ORDER BY id DESC LIMIT 1`,
    [variante1]);
    expect(auditoriaMasiva.sucursal_id).toBeNull();
    expect(JSON.parse(auditoriaMasiva.detalle)).toMatchObject({
      operacion: 'edicion', precio: {
        varianteId: variante1, sucursalId: null, version: '3', precioAnterior: '100.0000', precioNuevo: '110.0000',
      },
      ajustePrecios: {
        porcentaje: '10.0000', huellaVistaPrevia: vista.huellaVistaPrevia, total: 2,
      },
    });
    const [solicitudGeneral] = await prueba.db.query<{
      operacion: string; sucursal_id: string | null; huella: string; resultado: string;
    }[]>(`
      SELECT operacion, CAST(sucursal_id AS CHAR) AS sucursal_id, CAST(resultado AS CHAR) AS resultado,
        HEX(huella) AS huella
      FROM solicitudes_idempotentes WHERE clave = ?`, [claveGeneral]);
    expect(solicitudGeneral).toMatchObject({ operacion: 'ajuste_masivo_precio', sucursal_id: null });
    expect(JSON.parse(solicitudGeneral.resultado)).toEqual({ huellaVistaPrevia: vista.huellaVistaPrevia });

    const reintento = await pedirConCabecera('POST', '/precios/ajustes-masivos/confirmar', admin, {
      ...previewAdmin, huellaVistaPrevia: vista.huellaVistaPrevia,
    }, { 'idempotency-key': claveGeneral });
    expect(reintento.statusCode).toBe(200);
    expect(reintento.json()).toEqual(confirmacion.json());
    expect(await contarHistorial(variante1)).toBe(historialAntes + 1);
    expect(await contarAuditoria('precios.ajustar_masivo', variante1)).toBe(auditoriaAntes + 1);
    const distinta = await pedir('POST', '/precios/ajustes-masivos/confirmar', admin, {
      ...previewAdmin, porcentaje: '15', huellaVistaPrevia: vista.huellaVistaPrevia, claveIdempotencia: claveGeneral,
    });
    expect(distinta.statusCode).toBe(409);
    const claveVencida = `vencida-${randomUUID()}`;
    expect((await pedir('POST', '/precios/ajustes-masivos/confirmar', admin, {
      ...previewAdmin, huellaVistaPrevia: vista.huellaVistaPrevia, claveIdempotencia: claveVencida,
    })).statusCode).toBe(409);
    const [solicitudVencida] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [claveVencida]);
    expect(Number(solicitudVencida.total)).toBe(0);

    const previewLocal = await pedir('POST', '/precios/ajustes-masivos/vista-previa', operador, {
      ambito: 'sucursal', porcentaje: '10', categoriaId: categoriaA,
    });
    expect(previewLocal.statusCode).toBe(200);
    expect(previewLocal.json()).toMatchObject({
      ambito: 'sucursal', sucursalId: '1', porcentaje: '10.0000', total: 1,
      items: [{
        varianteId: variante1, precioAnterior: '150.0000', precioNuevo: '165.0000', version: '4',
      }],
    });
    expect(await precioSucursal(variante1)).toMatchObject({ precio: '150.0000', version: '4' });
    const claveLocal = `masivo-local-${randomUUID()}`;
    const confirmacionLocal = await pedir('POST', '/precios/ajustes-masivos/confirmar', operador, {
      ambito: 'sucursal', porcentaje: '10', categoriaId: categoriaA,
      huellaVistaPrevia: previewLocal.json().huellaVistaPrevia, claveIdempotencia: claveLocal,
    });
    expect(confirmacionLocal.statusCode).toBe(200);
    expect(confirmacionLocal.json()).toMatchObject({
      ambito: 'sucursal', sucursalId: '1', total: 1,
      items: [{ varianteId: variante1, precioAnterior: '150.0000', precioNuevo: '165.0000', version: '5' }],
    });
    expect(await precioSucursal(variante1)).toMatchObject({ precio: '165.0000', margen: '40.0000', version: '5' });
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '110.0000', version: '3' });
    expect((await pedir('POST', '/precios/ajustes-masivos/confirmar', operador, {
      ambito: 'sucursal', porcentaje: '10', categoriaId: categoriaA,
      huellaVistaPrevia: previewLocal.json().huellaVistaPrevia, claveIdempotencia: claveLocal,
    })).json()).toEqual(confirmacionLocal.json());
    const [historialLocalMasivo] = await prueba.db.query<{ sucursal_id: string; version: string }[]>(`
      SELECT CAST(sucursal_id AS CHAR) AS sucursal_id, CAST(version AS CHAR) AS version
      FROM historial_precios WHERE variante_id = CAST(? AS UNSIGNED) AND solicitud_id IS NOT NULL
      ORDER BY id DESC LIMIT 1`, [variante1]);
    expect(historialLocalMasivo).toMatchObject({ sucursal_id: '1', version: '5' });
    const [auditoriaLocalMasiva] = await prueba.db.query<{ sucursal_id: string }[]>(`
      SELECT CAST(sucursal_id AS CHAR) AS sucursal_id FROM eventos_auditoria
      WHERE tipo = 'precios.ajustar_masivo' AND referencia = ? ORDER BY id DESC LIMIT 1`, [variante1]);
    expect(auditoriaLocalMasiva.sucursal_id).toBe('1');

    const previewConcurrente = await pedir('POST', '/precios/ajustes-masivos/vista-previa', admin, previewAdmin);
    expect(previewConcurrente.statusCode).toBe(200);
    const claveConcurrente = `masivo-concurrente-${randomUUID()}`;
    const cuerpoConcurrente = {
      ...previewAdmin, huellaVistaPrevia: previewConcurrente.json().huellaVistaPrevia, claveIdempotencia: claveConcurrente,
    };
    const [concurrenteUno, concurrenteDos] = await Promise.all([
      pedir('POST', '/precios/ajustes-masivos/confirmar', admin, cuerpoConcurrente),
      pedir('POST', '/precios/ajustes-masivos/confirmar', adminParalelo, cuerpoConcurrente),
    ]);
    expect(concurrenteUno.statusCode).toBe(200);
    expect(concurrenteDos.statusCode).toBe(200);
    expect(concurrenteUno.json()).toEqual(concurrenteDos.json());
    expect(concurrenteUno.json().items).toEqual([
      expect.objectContaining({ varianteId: variante1, precioAnterior: '110.0000', precioNuevo: '121.0000', version: '4' }),
      expect.objectContaining({ varianteId: variante2, precioAnterior: '220.0000', precioNuevo: '242.0000', version: '3' }),
    ]);
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '121.0000', version: '4' });
    expect(await precioGeneral(variante2)).toMatchObject({ precio: '242.0000', version: '3' });
    const [repeticionesConcurrentes] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM historial_precios h
      JOIN solicitudes_idempotentes s ON s.id = h.solicitud_id
      WHERE h.variante_id = CAST(? AS UNSIGNED) AND s.clave = ?`, [variante1, claveConcurrente]);
    expect(Number(repeticionesConcurrentes.total)).toBe(1);

    const previewCarrera = await pedir('POST', '/precios/ajustes-masivos/vista-previa', admin, previewAdmin);
    expect(previewCarrera.statusCode).toBe(200);
    const claveCarreraA = `masivo-carrera-a-${randomUUID()}`;
    const claveCarreraB = `masivo-carrera-b-${randomUUID()}`;
    const baseCarrera = {
      ...previewAdmin, huellaVistaPrevia: previewCarrera.json().huellaVistaPrevia,
    };
    const [carreraA, carreraB] = await Promise.all([
      pedir('POST', '/precios/ajustes-masivos/confirmar', admin, { ...baseCarrera, claveIdempotencia: claveCarreraA }),
      pedir('POST', '/precios/ajustes-masivos/confirmar', adminParalelo, { ...baseCarrera, claveIdempotencia: claveCarreraB }),
    ]);
    const estadosCarrera = [carreraA.statusCode, carreraB.statusCode].sort((a, b) => a - b);
    expect(estadosCarrera).toEqual([200, 409]);
    expect(await precioGeneral(variante1)).toMatchObject({ precio: '133.1000', version: '5' });
    expect(await precioGeneral(variante2)).toMatchObject({ precio: '266.2000', version: '4' });
    const [solicitudesCarrera] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave IN (?, ?)`, [claveCarreraA, claveCarreraB]);
    expect(Number(solicitudesCarrera.total)).toBe(1);
    const [auditoriasCarrera] = await prueba.db.query<{ total: number }[]>(`
      SELECT COUNT(*) AS total FROM eventos_auditoria
      WHERE tipo = 'precios.ajustar_masivo' AND referencia = CAST(? AS CHAR)
        AND JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.ajustePrecios.huellaVistaPrevia')) = ?`,
    [variante1, previewCarrera.json().huellaVistaPrevia]);
    expect(Number(auditoriasCarrera.total)).toBe(1);
    expect(await precioSucursal(variante1)).toMatchObject({ precio: '165.0000', version: '5' });
  }, 40_000);
});
