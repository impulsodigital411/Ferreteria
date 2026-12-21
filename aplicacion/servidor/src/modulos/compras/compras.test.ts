import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuentaPruebas, iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

describe.runIf(Boolean(binarios))('recepción de compras y lotes con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let adminParalelo: string;
  let adminNorte: string;
  let operador: string;
  let proveedor: { id: string; nombre: string };
  let proveedorInactivo: { id: string; nombre: string };
  let proveedorAjeno: { id: string; nombre: string };
  let varianteUnidad: string;
  let varianteKilo: string;
  let varianteInactiva: string;
  let varianteProductoInactivo: string;
  let presentacionCaja: string;
  let presentacionUnidad: string;
  let presentacionCajaInactiva: string;
  let presentacionGramo: string;
  let presentacionProductoInactivo: string;
  let presentacionVarianteInactiva: string;

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro');
    adminParalelo = await prueba.ingresar('admin-centro');
    adminNorte = await prueba.ingresar('admin-norte');
    operador = await prueba.ingresar('operador');

    proveedor = (await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Recepción' })).json();
    proveedorAjeno = (await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Alternativo' })).json();
    proveedorInactivo = (await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Inactivo' })).json();
    expect((await prueba.pedir('DELETE', `/proveedores/${proveedorInactivo.id}`, admin)).statusCode).toBe(204);

    const [unidad] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'u'");
    const [kilogramo] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'kg'");
    const categoria = await prueba.db.query<{ insertId: bigint }>('INSERT INTO categorias (nombre) VALUES (?)', ['Compras de prueba']);
    const producto = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, nombre, clave_identidad) VALUES (CAST(? AS UNSIGNED), ?, ?)`,
    [String(categoria.insertId), 'Producto para recepción', 'producto-recepcion']);
    const productoInactivo = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, nombre, clave_identidad, activo) VALUES (CAST(? AS UNSIGNED), ?, ?, 0)`,
    [String(categoria.insertId), 'Producto inactivo para recepción', 'producto-recepcion-inactivo']);

    async function crearVariante(
      productoId: string, unidadId: string, escala: number, codigo: string, nombre: string, clave: string, activa = 1,
    ) {
      const fila = await prueba.db.query<{ insertId: bigint }>(`
        INSERT INTO variantes (producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante, activa)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?)`,
      [productoId, unidadId, escala, codigo, nombre, clave, activa]);
      return String(fila.insertId);
    }

    async function crearPresentacion(
      varianteId: string, unidadId: string, escala: number, codigo: string, nombre: string, factor: string, activa = 1,
    ) {
      const fila = await prueba.db.query<{ insertId: bigint }>(`
        INSERT INTO presentaciones (variante_id, unidad_id, escala, codigo, nombre, factor, activa)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?)`,
      [varianteId, unidadId, escala, codigo, nombre, factor, activa]);
      return String(fila.insertId);
    }

    varianteUnidad = await crearVariante(
      String(producto.insertId), unidad.id, 0, 'MYA-CMP1', 'Arandela M8', 'arandela-m8');
    varianteKilo = await crearVariante(
      String(producto.insertId), kilogramo.id, 4, 'MYA-CMP2', 'Alambre galvanizado', 'alambre-galvanizado');
    varianteInactiva = await crearVariante(
      String(producto.insertId), unidad.id, 0, 'MYA-CMP3', 'Arandela inactiva', 'arandela-inactiva', 0);
    varianteProductoInactivo = await crearVariante(
      String(productoInactivo.insertId), unidad.id, 0, 'MYA-CMP4', 'Unidad de producto inactivo', 'unidad-producto-inactivo');

    presentacionCaja = await crearPresentacion(varianteUnidad, unidad.id, 0, 'caja-12', 'Caja por 12', '12');
    presentacionUnidad = await crearPresentacion(varianteUnidad, unidad.id, 0, 'base', 'Unidad', '1');
    presentacionCajaInactiva = await crearPresentacion(varianteUnidad, unidad.id, 0, 'caja-6', 'Caja por 6', '6', 0);
    await crearPresentacion(varianteKilo, kilogramo.id, 4, 'base', 'Kilogramo', '1');
    presentacionGramo = await crearPresentacion(varianteKilo, kilogramo.id, 4, 'g', 'Gramo', '0.001');
    presentacionProductoInactivo = await crearPresentacion(
      varianteProductoInactivo, unidad.id, 0, 'base', 'Unidad', '1');
    presentacionVarianteInactiva = await crearPresentacion(
      varianteInactiva, unidad.id, 0, 'base', 'Unidad', '1');
  }, 55_000);

  afterAll(async () => prueba?.cerrar());

  function linea(overrides: Record<string, unknown> = {}) {
    return {
      varianteId: varianteUnidad,
      presentacionId: presentacionCaja,
      cantidad: '1',
      importe: '120.00',
      ...overrides,
    };
  }

  function cuerpoCompra(overrides: Record<string, unknown> = {}) {
    return {
      proveedorId: proveedor.id,
      referencia: 'Remito 100',
      recibidaEn: '2026-12-20T10:30:00Z',
      claveIdempotencia: `compra-${randomUUID()}`,
      detalles: [linea()],
      ...overrides,
    };
  }

  function pedirConCabecera(
    metodo: 'POST', ruta: string, cookie: string, payload: object, cabecerasExtra: Record<string, string>,
  ) {
    return prueba.api.inject({
      method: metodo,
      url: '/api/v1' + ruta,
      headers: { ...cabeceras, cookie, ...cabecerasExtra },
      payload,
    });
  }

  async function saldo(varianteId: string, sucursalId = '1') {
    const [fila] = await prueba.db.query<{ saldo: string }[]>(`
      SELECT CAST(saldo AS CHAR) AS saldo FROM existencias
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`, [sucursalId, varianteId]);
    return fila?.saldo ?? '0.0000';
  }

  function sumarCuatro(a: string, b: string) {
    const total = BigInt(a.replace('.', '')) + BigInt(b.replace('.', ''));
    return `${total / 10000n}.${(total % 10000n).toString().padStart(4, '0')}`;
  }

  it('registra recepción con conversiones exactas, costos, lotes, saldos y auditoría', async () => {
    expect((await prueba.pedir('POST', '/compras', operador, cuerpoCompra())).statusCode).toBe(403);
    expect((await prueba.pedir('GET', '/compras', operador)).statusCode).toBe(403);

    const invalidos: Array<[string, Record<string, unknown>, number]> = [
      ['sin clave de idempotencia', cuerpoCompra({ claveIdempotencia: undefined }), 400],
      ['campo desconocido', cuerpoCompra({ extra: true }), 400],
      ['detalles vacíos', cuerpoCompra({ detalles: [] }), 400],
      ['fecha inválida', cuerpoCompra({ recibidaEn: '2026-02-30' }), 400],
      ['proveedor inexistente', cuerpoCompra({ proveedorId: '999999' }), 404],
      ['proveedor inactivo', cuerpoCompra({ proveedorId: proveedorInactivo.id }), 409],
      ['variante inexistente', cuerpoCompra({ detalles: [linea({ varianteId: '999999' })] }), 404],
      ['presentación inexistente', cuerpoCompra({ detalles: [linea({ presentacionId: '999999' })] }), 404],
      ['presentación de otra variante', cuerpoCompra({ detalles: [linea({
        varianteId: varianteKilo, presentacionId: presentacionCaja,
      })] }), 400],
      ['presentación inactiva', cuerpoCompra({ detalles: [linea({ presentacionId: presentacionCajaInactiva })] }), 409],
      ['variante inactiva', cuerpoCompra({ detalles: [linea({
        varianteId: varianteInactiva, presentacionId: presentacionVarianteInactiva,
      })] }), 409],
      ['producto inactivo', cuerpoCompra({ detalles: [linea({
        varianteId: varianteProductoInactivo, presentacionId: presentacionProductoInactivo,
      })] }), 409],
      ['cantidad cero', cuerpoCompra({ detalles: [linea({ cantidad: '0' })] }), 400],
      ['cantidad con demasiados decimales', cuerpoCompra({ detalles: [linea({ cantidad: '1.00001' })] }), 400],
      ['importe con demasiados decimales', cuerpoCompra({ detalles: [linea({ importe: '120.001' })] }), 400],
      ['unidad de conteo fraccionaria', cuerpoCompra({ detalles: [linea({
        presentacionId: presentacionUnidad, cantidad: '1.5',
      })] }), 400],
      ['conversión con exceso de precisión', cuerpoCompra({ detalles: [linea({
        varianteId: varianteKilo, presentacionId: presentacionGramo, cantidad: '0.05',
      })] }), 400],
      ['referencia demasiado larga', cuerpoCompra({ referencia: 'x'.repeat(161) }), 400],
    ];
    for (const [nombre, cuerpo, esperado] of invalidos) {
      const respuesta = await prueba.pedir('POST', '/compras', admin, cuerpo);
      expect(respuesta.statusCode, nombre).toBe(esperado);
    }

    const alta = await prueba.pedir('POST', '/compras', admin, cuerpoCompra({
      referencia: '  Remito 100  ',
      detalles: [
        linea({ cantidad: '3', importe: '3600.00', referenciaProveedor: 'L-1', ubicacion: 'Estante A' }),
        linea({ varianteId: varianteKilo, presentacionId: presentacionGramo, cantidad: '750', importe: '90.00' }),
      ],
    }));
    expect(alta.statusCode).toBe(201);
    const compra = alta.json();
    expect(compra).toMatchObject({
      id: expect.any(String),
      sucursalId: '1',
      origen: 'compra',
      referencia: 'Remito 100',
      recibidaEn: '2026-12-20T10:30:00.000000Z',
      registradaEn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/),
      proveedor: { id: proveedor.id, nombre: 'Proveedor Recepción' },
      usuario: { id: '1', nombre: 'admin-centro' },
      cantidadLineas: 2,
      importeTotal: '3690.00',
    });
    expect(alta.headers.location).toBe(`/api/v1/compras/${compra.id}`);
    expect(compra.detalles).toHaveLength(2);
    const [detalleCaja, detalleGramos] = compra.detalles;
    expect(detalleCaja).toMatchObject({
      varianteId: varianteUnidad,
      presentacionId: presentacionCaja,
      escala: 0,
      factor: '12.0000',
      cantidadPresentacion: '3.0000',
      cantidadBase: '36.0000',
      importe: '3600.00',
      costoUnitarioBase: '100.0000',
    });
    expect(detalleCaja.lotes).toEqual([{
      id: expect.any(String),
      codigo: expect.stringMatching(/^LOTE-[0-9A-F]{32}$/),
      referenciaProveedor: 'L-1',
      ubicacion: 'Estante A',
      cantidadInicial: '36.0000',
      saldo: '36.0000',
    }]);
    expect(detalleGramos).toMatchObject({
      varianteId: varianteKilo,
      presentacionId: presentacionGramo,
      escala: 4,
      factor: '0.0010',
      cantidadPresentacion: '750.0000',
      cantidadBase: '0.7500',
      importe: '90.00',
      costoUnitarioBase: '120.0000',
    });

    const [fila] = await prueba.db.query<{ solicitudId: string; origen: string }[]>(`
      SELECT CAST(solicitud_id AS CHAR) AS solicitudId, origen FROM compras WHERE id = CAST(? AS UNSIGNED)`, [compra.id]);
    expect(fila.origen).toBe('compra');
    const [solicitud] = await prueba.db.query<{ resultado: string }[]>(`
      SELECT CAST(resultado AS CHAR) AS resultado FROM solicitudes_idempotentes WHERE id = CAST(? AS UNSIGNED)`,
    [fila.solicitudId]);
    expect(JSON.parse(solicitud.resultado)).toEqual({ compraId: compra.id });

    const existencias = await prueba.db.query<{ varianteId: string; saldo: string }[]>(`
      SELECT CAST(variante_id AS CHAR) AS varianteId, CAST(saldo AS CHAR) AS saldo FROM existencias
      WHERE sucursal_id = 1 AND variante_id IN (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED))`,
    [varianteUnidad, varianteKilo]);
    expect(Object.fromEntries(existencias.map(fila => [fila.varianteId, fila.saldo]))).toEqual({
      [varianteUnidad]: '36.0000',
      [varianteKilo]: '0.7500',
    });
    const [conteos] = await prueba.db.query<{ lotes: bigint; movimientos: bigint }[]>(`
      SELECT
        (SELECT COUNT(*) FROM lotes AS l JOIN detalle_compra AS d ON d.id = l.detalle_compra_id
          WHERE d.compra_id = CAST(? AS UNSIGNED)) AS lotes,
        (SELECT COUNT(*) FROM movimientos_stock AS m WHERE m.solicitud_id = CAST(? AS UNSIGNED)) AS movimientos`,
    [compra.id, fila.solicitudId]);
    expect(Number(conteos.lotes)).toBe(2);
    expect(Number(conteos.movimientos)).toBe(2);
    const [movimiento] = await prueba.db.query<{
      tipo: string; cantidad: string; saldoAnterior: string; saldoPosterior: string;
    }[]>(`
      SELECT tipo, CAST(cantidad AS CHAR) AS cantidad, CAST(saldo_anterior AS CHAR) AS saldoAnterior,
        CAST(saldo_posterior AS CHAR) AS saldoPosterior
      FROM movimientos_stock WHERE lote_id = CAST(? AS UNSIGNED)`, [detalleCaja.lotes[0].id]);
    expect(movimiento).toEqual({
      tipo: 'entrada', cantidad: '36.0000', saldoAnterior: '0.0000', saldoPosterior: '36.0000',
    });

    const [evento] = await prueba.db.query<{ tipo: string; entidad: string; referencia: string; detalle: string }[]>(`
      SELECT tipo, entidad, referencia, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [alta.headers['x-request-id']]);
    expect(evento).toMatchObject({ tipo: 'compras.registrar', entidad: 'compra', referencia: compra.id });
    expect(JSON.parse(evento.detalle)).toEqual({
      idSolicitud: alta.headers['x-request-id'], operacion: 'alta',
    });
    expect(evento.detalle).not.toMatch(/Remito 100|Estante A|3600|3690/);

    const detalle = await prueba.pedir('GET', `/compras/${compra.id}`, admin);
    expect(detalle.statusCode).toBe(200);
    expect(detalle.json()).toEqual(compra);
    expect((await prueba.pedir('GET', `/compras/${compra.id}`, adminNorte)).statusCode).toBe(404);

    const lotesOperador = await prueba.pedir('GET', `/inventario/lotes?varianteId=${varianteUnidad}`, operador);
    expect(lotesOperador.statusCode).toBe(200);
    const loteOperador = lotesOperador.json().lotes.find((lote: { id: string }) => lote.id === detalleCaja.lotes[0].id);
    expect(loteOperador).toEqual({
      id: detalleCaja.lotes[0].id,
      codigo: detalleCaja.lotes[0].codigo,
      varianteId: varianteUnidad,
      escala: 0,
      detalleCompraId: detalleCaja.id,
      compraId: compra.id,
      proveedor: { id: proveedor.id, nombre: 'Proveedor Recepción' },
      recibidaEn: '2026-12-20T10:30:00.000000Z',
      referenciaProveedor: 'L-1',
      ubicacion: 'Estante A',
      cantidadInicial: '36.0000',
      saldo: '36.0000',
    });
    expect(loteOperador).not.toHaveProperty('costoUnitarioBase');
    const lotesAdmin = (await prueba.pedir('GET', `/inventario/lotes?varianteId=${varianteUnidad}`, admin)).json();
    expect(lotesAdmin.lotes.find((lote: { id: string }) => lote.id === detalleCaja.lotes[0].id))
      .toMatchObject({ costoUnitarioBase: '100.0000' });
  }, 15_000);

  it('oculta costos a cuentas con permiso de compras pero sin costos.consultar', async () => {
    await prueba.db.query(`
      INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
      SELECT 3, id, 'conceder' FROM permisos
      WHERE modulo = 'compras' AND accion IN ('registrar', 'consultar')`);
    const alta = await prueba.pedir('POST', '/compras', operador, cuerpoCompra({
      referencia: 'Sin costos',
      detalles: [linea({ cantidad: '2', importe: '240.00' })],
    }));
    expect(alta.statusCode).toBe(201);
    const compra = alta.json();
    expect(compra).not.toHaveProperty('importeTotal');
    expect(compra.detalles[0]).not.toHaveProperty('importe');
    expect(compra.detalles[0]).not.toHaveProperty('costoUnitarioBase');

    const detalle = await prueba.pedir('GET', `/compras/${compra.id}`, operador);
    expect(detalle.statusCode).toBe(200);
    expect(detalle.json()).toEqual(compra);

    const listado = await prueba.pedir('GET', '/compras?limite=100', operador);
    expect(listado.statusCode).toBe(200);
    expect(listado.json().compras.every((fila: object) => !('importeTotal' in fila))).toBe(true);

    const lotes = await prueba.pedir('GET', `/inventario/lotes?varianteId=${varianteUnidad}`, operador);
    expect(lotes.statusCode).toBe(200);
    expect(lotes.json().lotes.every((lote: object) => !('costoUnitarioBase' in lote))).toBe(true);
    await prueba.db.query(`
      DELETE FROM usuario_permisos WHERE usuario_id = 3 AND permiso_id IN (
        SELECT id FROM permisos WHERE modulo = 'compras' AND accion IN ('registrar', 'consultar'))`);
  }, 15_000);

  it('garantiza idempotencia ante reintentos, conflictos y solicitudes concurrentes', async () => {
    const clave = `idempotente-${randomUUID()}`;
    const datos = cuerpoCompra({
      claveIdempotencia: clave,
      referencia: 'Idempotente',
      detalles: [linea({ cantidad: '1', importe: '120.00' })],
    });
    const primera = await prueba.pedir('POST', '/compras', admin, datos);
    expect(primera.statusCode).toBe(201);
    const id = primera.json().id;
    const saldoPrimera = await saldo(varianteUnidad);

    const reintento = await prueba.pedir('POST', '/compras', admin, datos);
    expect(reintento.statusCode).toBe(201);
    expect(reintento.json().id).toBe(id);
    expect(reintento.headers.location).toBe(`/api/v1/compras/${id}`);
    expect(await saldo(varianteUnidad)).toBe(saldoPrimera);

    const conflicto = await prueba.pedir('POST', '/compras', admin, cuerpoCompra({
      claveIdempotencia: clave,
      referencia: 'Idempotente',
      detalles: [linea({ cantidad: '1', importe: '120.01' })],
    }));
    expect(conflicto.statusCode).toBe(409);
    expect(await saldo(varianteUnidad)).toBe(saldoPrimera);

    const claveCabecera = `cabecera-${randomUUID()}`;
    const cuerpoSinClave = cuerpoCompra({
      claveIdempotencia: undefined,
      referencia: 'Idempotente por cabecera',
      detalles: [linea({ cantidad: '2', importe: '240.00' })],
    });
    const porCabecera = await pedirConCabecera('POST', '/compras', admin, cuerpoSinClave, {
      'idempotency-key': claveCabecera,
    });
    expect(porCabecera.statusCode).toBe(201);
    const reintentoCabecera = await pedirConCabecera('POST', '/compras', admin, cuerpoSinClave, {
      'idempotency-key': claveCabecera,
    });
    expect(reintentoCabecera.statusCode).toBe(201);
    expect(reintentoCabecera.json().id).toBe(porCabecera.json().id);
    expect((await pedirConCabecera('POST', '/compras', admin, {
      ...cuerpoSinClave, claveIdempotencia: `otra-${randomUUID()}`,
    }, { 'idempotency-key': claveCabecera })).statusCode).toBe(400);

    const claveConcurrente = `concurrente-${randomUUID()}`;
    const datosConcurrentes = cuerpoCompra({
      claveIdempotencia: claveConcurrente,
      referencia: 'Idempotente concurrente',
      detalles: [linea({ cantidad: '4', importe: '480.00' })],
    });
    const saldoAntesConcurrente = await saldo(varianteUnidad);
    const [concurrenteUno, concurrenteDos] = await Promise.all([
      prueba.pedir('POST', '/compras', admin, datosConcurrentes),
      prueba.pedir('POST', '/compras', adminParalelo, datosConcurrentes),
    ]);
    expect(concurrenteUno.statusCode).toBe(201);
    expect(concurrenteDos.statusCode).toBe(201);
    expect(concurrenteUno.json().id).toBe(concurrenteDos.json().id);
    expect(await saldo(varianteUnidad)).toBe(sumarCuatro(saldoAntesConcurrente, '48.0000'));
    const [solicitudesConcurrentes] = await prueba.db.query<{ total: bigint }[]>(`
      SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [claveConcurrente]);
    expect(Number(solicitudesConcurrentes.total)).toBe(1);

    const saldoAntesDistintas = await saldo(varianteUnidad);
    const [distintaUno, distintaDos] = await Promise.all([
      prueba.pedir('POST', '/compras', admin, cuerpoCompra({
        referencia: 'Paralela A', detalles: [linea({ cantidad: '1.5', importe: '150.00' })],
      })),
      prueba.pedir('POST', '/compras', adminParalelo, cuerpoCompra({
        referencia: 'Paralela B', detalles: [linea({ cantidad: '2.5', importe: '250.00' })],
      })),
    ]);
    expect(distintaUno.statusCode).toBe(201);
    expect(distintaDos.statusCode).toBe(201);
    expect(distintaUno.json().id).not.toBe(distintaDos.json().id);
    expect(await saldo(varianteUnidad)).toBe(sumarCuatro(saldoAntesDistintas, '48.0000'));
  }, 20_000);

  it('consulta por sucursal, proveedor, fechas y lotes con paginación', async () => {
    const antiguo = await prueba.pedir('POST', '/compras', admin, cuerpoCompra({
      proveedorId: proveedorAjeno.id,
      referencia: 'Antiguo',
      recibidaEn: '2025-01-15T09:00:00Z',
      detalles: [linea({ cantidad: '1', importe: '10.00' })],
    }));
    expect(antiguo.statusCode).toBe(201);
    const remoto = await prueba.pedir('POST', '/compras', adminNorte, cuerpoCompra({
      proveedorId: proveedorAjeno.id,
      referencia: 'Sucursal Norte',
      recibidaEn: '2026-12-18T08:00:00Z',
      detalles: [linea({ cantidad: '2', importe: '200.00' })],
    }));
    expect(remoto.statusCode).toBe(201);
    expect(remoto.json().sucursalId).toBe('2');

    const filtrada = await prueba.pedir('GET',
      `/compras?proveedorId=${proveedorAjeno.id}&desde=2025-01-01&hasta=2025-01-31`, admin);
    expect(filtrada.statusCode).toBe(200);
    expect(filtrada.json()).toMatchObject({
      sucursalId: '1',
      total: 1,
      compras: [{ id: antiguo.json().id, referencia: 'Antiguo', importeTotal: '10.00' }],
    });
    const listadoNorte = await prueba.pedir('GET', '/compras', adminNorte);
    expect(listadoNorte.json()).toMatchObject({
      sucursalId: '2',
      total: 1,
      compras: [{ id: remoto.json().id, sucursalId: '2' }],
    });
    expect((await prueba.pedir('GET', `/compras/${remoto.json().id}`, admin)).statusCode).toBe(404);

    for (const ruta of [
      '/compras?desde=2025-02-01&hasta=2025-01-01', '/compras?pagina=0', '/compras?limite=101',
      '/compras?extra=1', '/compras/0', '/inventario/lotes?varianteId=0', '/inventario/lotes?limite=101',
      '/inventario/lotes?extra=1',
    ]) {
      expect((await prueba.pedir('GET', ruta, admin)).statusCode, ruta).toBe(400);
    }
    expect((await prueba.pedir('GET', '/compras/999999', admin)).statusCode).toBe(404);

    const lotesUno = (await prueba.pedir('GET',
      `/inventario/lotes?varianteId=${varianteUnidad}&limite=2&pagina=1`, admin)).json();
    const lotesDos = (await prueba.pedir('GET',
      `/inventario/lotes?varianteId=${varianteUnidad}&limite=2&pagina=2`, admin)).json();
    expect(lotesUno.lotes).toHaveLength(2);
    expect(lotesUno.total).toBeGreaterThanOrEqual(4);
    expect(lotesUno.lotes[0].id).not.toBe(lotesDos.lotes[0].id);
    const remotoLote = lotesUno.lotes.find((lote: { compraId: string }) => lote.compraId === remoto.json().id);
    expect(remotoLote).toBeUndefined();
    const lotesNorte = (await prueba.pedir('GET',
      `/inventario/lotes?varianteId=${varianteUnidad}&limite=100`, adminNorte)).json();
    expect(lotesNorte.lotes.some((lote: { compraId: string }) => lote.compraId === remoto.json().id)).toBe(true);
  }, 20_000);

  it('revierte todos los efectos de la recepción si falla la auditoría', async () => {
    const clave = `reversion-${randomUUID()}`;
    const saldoAntes = await saldo(varianteUnidad);
    await prueba.db.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      const respuesta = await prueba.pedir('POST', '/compras', admin, cuerpoCompra({
        claveIdempotencia: clave,
        referencia: 'A revertir',
        detalles: [linea({ cantidad: '5', importe: '600.00' })],
      }));
      expect(respuesta.statusCode).toBe(500);
      expect(await saldo(varianteUnidad)).toBe(saldoAntes);
      const [solicitud] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [clave]);
      expect(Number(solicitud.total)).toBe(0);
      const [compra] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM compras WHERE referencia = 'A revertir'`);
      expect(Number(compra.total)).toBe(0);
    } finally {
      await prueba.db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
  }, 15_000);
});
