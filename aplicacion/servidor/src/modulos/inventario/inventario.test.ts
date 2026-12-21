import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuentaPruebas, iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

describe.runIf(Boolean(binarios))('existencias, ajustes y conteos iniciales con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let adminParalelo: string;
  let adminNorte: string;
  let operador: string;
  let proveedor: { id: string; nombre: string };
  let varianteUnidad: string;
  let varianteKilo: string;
  let presentacionCaja: string;
  let presentacionUnidad: string;
  let presentacionGramo: string;
  let loteUnidad: string;

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro');
    adminParalelo = await prueba.ingresar('admin-centro');
    adminNorte = await prueba.ingresar('admin-norte');
    operador = await prueba.ingresar('operador');
    proveedor = (await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Inventario' })).json();

    const [unidad] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'u'");
    const [kilogramo] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'kg'");
    const categoria = await prueba.db.query<{ insertId: bigint }>('INSERT INTO categorias (nombre) VALUES (?)', ['Inventario de prueba']);
    const producto = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, nombre, clave_identidad) VALUES (CAST(? AS UNSIGNED), ?, ?)`,
    [String(categoria.insertId), 'Arandela de prueba', 'arandela-inventario']);

    async function crearVariante(
      unidadId: string, escala: number, codigo: string, nombre: string, clave: string,
    ) {
      const fila = await prueba.db.query<{ insertId: bigint }>(`
        INSERT INTO variantes (producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?)`,
      [String(producto.insertId), unidadId, escala, codigo, nombre, clave]);
      return String(fila.insertId);
    }

    async function crearPresentacion(
      varianteId: string, unidadId: string, escala: number, codigo: string, nombre: string, factor: string,
    ) {
      const fila = await prueba.db.query<{ insertId: bigint }>(`
        INSERT INTO presentaciones (variante_id, unidad_id, escala, codigo, nombre, factor)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?)`,
      [varianteId, unidadId, escala, codigo, nombre, factor]);
      return String(fila.insertId);
    }

    varianteUnidad = await crearVariante(unidad.id, 0, 'MYA-INV1', 'Arandela M8', 'arandela-m8');
    varianteKilo = await crearVariante(kilogramo.id, 4, 'MYA-INV2', 'Alambre a granel', 'alambre-granel');
    presentacionCaja = await crearPresentacion(varianteUnidad, unidad.id, 0, 'caja-12', 'Caja por 12', '12');
    presentacionUnidad = await crearPresentacion(varianteUnidad, unidad.id, 0, 'base', 'Unidad', '1');
    presentacionGramo = await crearPresentacion(varianteKilo, kilogramo.id, 4, 'g', 'Gramo', '0.001');

    const compra = await prueba.pedir('POST', '/compras', admin, {
      proveedorId: proveedor.id,
      recibidaEn: '2026-12-20T10:00:00Z',
      claveIdempotencia: `compra-inventario-${randomUUID()}`,
      detalles: [{
        varianteId: varianteUnidad, presentacionId: presentacionCaja, cantidad: '3', importe: '3600.00',
      }],
    });
    expect(compra.statusCode).toBe(201);
    loteUnidad = compra.json().detalles[0].lotes[0].id;

    const compraNorte = await prueba.pedir('POST', '/compras', adminNorte, {
      proveedorId: proveedor.id,
      recibidaEn: '2026-12-20T11:00:00Z',
      claveIdempotencia: `compra-inventario-norte-${randomUUID()}`,
      detalles: [{
        varianteId: varianteUnidad, presentacionId: presentacionCaja, cantidad: '1', importe: '1200.00',
      }],
    });
    expect(compraNorte.statusCode).toBe(201);
  }, 55_000);

  afterAll(async () => prueba?.cerrar());

  function pedir(metodo: 'GET' | 'POST' | 'PUT', ruta: string, cookie: string, payload?: object) {
    return prueba.pedir(metodo, ruta, cookie, payload);
  }

  async function saldo(varianteId: string, sucursalId = '1') {
    const [fila] = await prueba.db.query<{ saldo: string }[]>(`
      SELECT CAST(saldo AS CHAR) AS saldo FROM existencias
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`, [sucursalId, varianteId]);
    return fila?.saldo ?? '0.0000';
  }

  function formatearEscalado(valor: bigint) {
    return `${valor / 10_000n}.${(valor % 10_000n).toString().padStart(4, '0')}`;
  }

  function sumarSaldo(base: string, cantidad: string) {
    return formatearEscalado(BigInt(base.replace('.', '')) + BigInt(cantidad.replace('.', '')));
  }

  function restarSaldo(base: string, cantidad: string) {
    return formatearEscalado(BigInt(base.replace('.', '')) - BigInt(cantidad.replace('.', '')));
  }

  async function agregarPermisoAjusteOperador() {
    await prueba.db.query(`
      INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
      SELECT 3, id, 'conceder' FROM permisos WHERE modulo = 'inventario' AND accion = 'ajustar'`);
  }

  async function quitarPermisoAjusteOperador() {
    await prueba.db.query(`
      DELETE FROM usuario_permisos WHERE usuario_id = 3 AND permiso_id IN (
        SELECT id FROM permisos WHERE modulo = 'inventario' AND accion = 'ajustar')`);
  }

  it('consulta existencias por sucursal, aplica la configuración externa y gestiona mínimos', async () => {
    const local = await pedir('GET', `/inventario/existencias?varianteId=${varianteUnidad}`, operador);
    expect(local.statusCode).toBe(200);
    expect(local.json()).toMatchObject({
      sucursalId: '1',
      total: 1,
      existencias: [{
        sucursalId: '1',
        varianteId: varianteUnidad,
        codigoInterno: 'MYA-INV1',
        nombre: 'Arandela M8',
        producto: { nombre: 'Arandela de prueba' },
        saldo: '36.0000',
        minimo: null,
        bajoMinimo: false,
        estado: 'normal',
      }],
    });

    const busqueda = await pedir('GET', '/inventario/existencias?busqueda=arandela', admin);
    expect(busqueda.statusCode).toBe(200);
    expect(busqueda.json().existencias.some((fila: { varianteId: string }) => fila.varianteId === varianteUnidad)).toBe(true);

    for (const ruta of [
      '/inventario/existencias?varianteId=0', '/inventario/existencias?pagina=0', '/inventario/existencias?limite=101',
      '/inventario/existencias?extra=1',
    ]) {
      expect((await pedir('GET', ruta, admin)).statusCode, ruta).toBe(400);
    }
    expect((await pedir('GET', `/inventario/existencias?sucursalId=999999&varianteId=${varianteUnidad}`, admin)).statusCode).toBe(403);

    expect((await pedir('PUT', `/inventario/existencias/${varianteUnidad}/minimo`, operador, { minimo: '10' })).statusCode).toBe(403);
    for (const cuerpo of [{}, { minimo: '-1' }, { minimo: '1.5' }, { minimo: '1.00001' }, { extra: true }]) {
      expect((await pedir('PUT', `/inventario/existencias/${varianteUnidad}/minimo`, admin, cuerpo)).statusCode).toBe(400);
    }
    expect((await pedir('PUT', '/inventario/existencias/999999/minimo', admin, { minimo: '10' })).statusCode).toBe(404);

    const minimoAlto = await pedir('PUT', `/inventario/existencias/${varianteUnidad}/minimo`, admin, { minimo: '40' });
    expect(minimoAlto.statusCode).toBe(200);
    expect(minimoAlto.json()).toMatchObject({
      varianteId: varianteUnidad, saldo: '36.0000', minimo: '40.0000', bajoMinimo: true, estado: 'bajo_minimo',
    });
    const [eventoMinimo] = await prueba.db.query<{ tipo: string; entidad: string; referencia: string; detalle: string }[]>(`
      SELECT tipo, entidad, referencia, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE entidad = 'existencia' AND referencia = ? ORDER BY id DESC LIMIT 1`, [varianteUnidad]);
    expect(eventoMinimo).toMatchObject({ tipo: 'inventario.ajustar', entidad: 'existencia', referencia: varianteUnidad });
    expect(JSON.parse(eventoMinimo.detalle)).toEqual({
      idSolicitud: expect.stringMatching(/^[0-9a-f-]{36}$/), operacion: 'edicion',
      minimo: { varianteId: varianteUnidad, sucursalId: '1', anterior: null, nuevo: '40.0000' },
    });
    const minimoNormal = await pedir('PUT', `/inventario/existencias/${varianteUnidad}/minimo`, admin, { minimo: '10' });
    expect(minimoNormal.statusCode).toBe(200);
    expect(minimoNormal.json()).toMatchObject({ minimo: '10.0000', bajoMinimo: false, estado: 'normal' });
    const minimoNulo = await pedir('PUT', `/inventario/existencias/${varianteUnidad}/minimo`, admin, { minimo: null });
    expect(minimoNulo.statusCode).toBe(200);
    expect(minimoNulo.json().minimo).toBeNull();
    const minimoSinExistencia = await pedir('PUT', `/inventario/existencias/${varianteKilo}/minimo`, admin, { minimo: '0.5' });
    expect(minimoSinExistencia.statusCode).toBe(200);
    expect(minimoSinExistencia.json()).toMatchObject({
      varianteId: varianteKilo, saldo: '0.0000', minimo: '0.5000', bajoMinimo: true, estado: 'agotado',
    });

    expect((await pedir('GET', `/inventario/existencias?sucursalId=2&varianteId=${varianteUnidad}`, operador)).statusCode).toBe(403);
    await prueba.db.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (3, 2)');
    const externa = await pedir('GET', `/inventario/existencias?sucursalId=2&varianteId=${varianteUnidad}`, operador);
    expect(externa.statusCode).toBe(200);
    expect(externa.json()).toMatchObject({
      sucursalId: '2', total: 1, existencias: [{ sucursalId: '2', varianteId: varianteUnidad, saldo: '12.0000' }],
    });
    expect((await pedir('GET', `/inventario/existencias?sucursalId=2&varianteId=${varianteUnidad}`, admin)).statusCode).toBe(403);

    const configuracion = await pedir('GET', '/configuraciones/general/inventario.consulta_otras_sucursales', admin);
    expect(configuracion.statusCode).toBe(200);
    const deshabilitar = await pedir('PUT', '/configuraciones/general/inventario.consulta_otras_sucursales', admin, {
      valor: false, version: configuracion.json().version,
    });
    expect(deshabilitar.statusCode).toBe(200);
    expect((await pedir('GET', `/inventario/existencias?sucursalId=2&varianteId=${varianteUnidad}`, operador)).statusCode).toBe(403);
    const habilitar = await pedir('PUT', '/configuraciones/general/inventario.consulta_otras_sucursales', admin, {
      valor: true, version: deshabilitar.json().version,
    });
    expect(habilitar.statusCode).toBe(200);
    expect((await pedir('GET', `/inventario/existencias?sucursalId=2&varianteId=${varianteUnidad}`, operador)).statusCode).toBe(200);
  }, 15_000);

  it('registra ajustes por lote con motivo, saldos, auditoría e idempotencia', async () => {
    expect((await pedir('POST', '/inventario/ajustes', operador, {
      motivo: 'Sin permiso', claveIdempotencia: `ajuste-${randomUUID()}`,
      detalles: [{ loteId: loteUnidad, cantidad: '-1' }],
    })).statusCode).toBe(403);

    const invalidos: Array<[string, Record<string, unknown>, number]> = [
      ['sin clave', { motivo: 'Recuento', detalles: [{ loteId: loteUnidad, cantidad: '-1' }] }, 400],
      ['motivo vacío', { motivo: '   ', claveIdempotencia: `ajuste-${randomUUID()}`, detalles: [{ loteId: loteUnidad, cantidad: '-1' }] }, 400],
      ['cantidad cero', { motivo: 'Recuento', claveIdempotencia: `ajuste-${randomUUID()}`, detalles: [{ loteId: loteUnidad, cantidad: '0' }] }, 400],
      ['cantidad fraccionaria en conteo', { motivo: 'Recuento', claveIdempotencia: `ajuste-${randomUUID()}`, detalles: [{ loteId: loteUnidad, cantidad: '-1.5' }] }, 400],
      ['lote inexistente', { motivo: 'Recuento', claveIdempotencia: `ajuste-${randomUUID()}`, detalles: [{ loteId: '999999', cantidad: '-1' }] }, 404],
      ['lote duplicado', { motivo: 'Recuento', claveIdempotencia: `ajuste-${randomUUID()}`, detalles: [{ loteId: loteUnidad, cantidad: '-1' }, { loteId: loteUnidad, cantidad: '-1' }] }, 400],
      ['detalles vacíos', { motivo: 'Recuento', claveIdempotencia: `ajuste-${randomUUID()}`, detalles: [] }, 400],
    ];
    for (const [nombre, cuerpo, esperado] of invalidos) {
      expect((await pedir('POST', '/inventario/ajustes', admin, cuerpo)).statusCode, nombre).toBe(esperado);
    }

    const clave = `ajuste-${randomUUID()}`;
    const cuerpo = { motivo: 'Recuento físico', claveIdempotencia: clave, detalles: [{ loteId: loteUnidad, cantidad: '-2' }] };
    const primero = await pedir('POST', '/inventario/ajustes', admin, cuerpo);
    expect(primero.statusCode).toBe(201);
    const ajuste = primero.json();
    expect(ajuste).toMatchObject({
      sucursalId: '1', motivo: 'Recuento físico',
      movimientos: [{
        loteId: loteUnidad, varianteId: varianteUnidad, tipo: 'ajuste',
        cantidad: '-2.0000', saldoAnterior: '36.0000', saldoPosterior: '34.0000', motivo: 'Recuento físico',
        usuario: { id: '1', nombre: 'admin-centro' },
      }],
    });
    expect(ajuste.movimientos[0].id).toEqual(expect.any(String));
    expect(await saldo(varianteUnidad)).toBe('34.0000');
    const [lote] = await prueba.db.query<{ saldo: string }[]>(`
      SELECT CAST(saldo AS CHAR) AS saldo FROM lotes WHERE id = CAST(? AS UNSIGNED)`, [loteUnidad]);
    expect(lote.saldo).toBe('34.0000');

    const [evento] = await prueba.db.query<{ tipo: string; entidad: string; referencia: string; detalle: string }[]>(`
      SELECT tipo, entidad, referencia, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE entidad = 'movimiento_inventario' AND referencia = ?`, [ajuste.movimientos[0].id]);
    expect(evento).toMatchObject({ tipo: 'inventario.ajustar', entidad: 'movimiento_inventario' });
    expect(JSON.parse(evento.detalle)).toEqual({
      idSolicitud: expect.stringMatching(/^[0-9a-f-]{36}$/), operacion: 'alta',
    });
    expect(evento.detalle).not.toMatch(/Recuento físico|34\.0000/);

    const reintento = await pedir('POST', '/inventario/ajustes', admin, cuerpo);
    expect(reintento.statusCode).toBe(201);
    expect(reintento.json()).toEqual(ajuste);
    expect(await saldo(varianteUnidad)).toBe('34.0000');
    const conflicto = await pedir('POST', '/inventario/ajustes', admin, {
      ...cuerpo, detalles: [{ loteId: loteUnidad, cantidad: '-3' }],
    });
    expect(conflicto.statusCode).toBe(409);
    expect(await saldo(varianteUnidad)).toBe('34.0000');

    const claveCabecera = `ajuste-cabecera-${randomUUID()}`;
    const porCabecera = await prueba.api.inject({
      method: 'POST', url: '/api/v1/inventario/ajustes',
      headers: { ...cabeceras, cookie: admin, 'idempotency-key': claveCabecera },
      payload: { motivo: 'Ajuste por cabecera', detalles: [{ loteId: loteUnidad, cantidad: '1' }] },
    });
    expect(porCabecera.statusCode).toBe(201);
    expect(porCabecera.json().movimientos[0]).toMatchObject({
      cantidad: '1.0000', saldoAnterior: '34.0000', saldoPosterior: '35.0000',
    });
    const reintentoCabecera = await prueba.api.inject({
      method: 'POST', url: '/api/v1/inventario/ajustes',
      headers: { ...cabeceras, cookie: admin, 'idempotency-key': claveCabecera },
      payload: { motivo: 'Ajuste por cabecera', detalles: [{ loteId: loteUnidad, cantidad: '1' }] },
    });
    expect(reintentoCabecera.statusCode).toBe(201);
    expect(reintentoCabecera.json().movimientos[0].id).toBe(porCabecera.json().movimientos[0].id);
    expect(await saldo(varianteUnidad)).toBe('35.0000');

    const excedido = await pedir('POST', '/inventario/ajustes', admin, {
      motivo: 'Sin stock suficiente', claveIdempotencia: `ajuste-${randomUUID()}`,
      detalles: [{ loteId: loteUnidad, cantidad: '-40' }],
    });
    expect(excedido.statusCode).toBe(409);
    expect(await saldo(varianteUnidad)).toBe('35.0000');

    const movimientos = await pedir('GET', `/inventario/movimientos?loteId=${loteUnidad}&tipo=ajuste&limite=100`, admin);
    expect(movimientos.statusCode).toBe(200);
    expect(movimientos.json()).toMatchObject({ sucursalId: '1' });
    expect(movimientos.json().total).toBeGreaterThanOrEqual(2);
    expect(movimientos.json().movimientos.some((fila: { id: string }) => fila.id === ajuste.movimientos[0].id)).toBe(true);
    expect(movimientos.json().movimientos.every((fila: { motivo: string }) => fila.motivo)).toBe(true);

    for (const ruta of [
      '/inventario/movimientos?varianteId=0', '/inventario/movimientos?tipo=otro', '/inventario/movimientos?pagina=0',
      '/inventario/movimientos?extra=1',
    ]) {
      expect((await pedir('GET', ruta, admin)).statusCode, ruta).toBe(400);
    }
    expect((await pedir('GET', '/inventario/movimientos', operador)).statusCode).toBe(200);
  }, 20_000);

  it('mantiene saldos coherentes ante ajustes concurrentes y revierte si falla la auditoría', async () => {
    const clave = `ajuste-concurrente-${randomUUID()}`;
    const cuerpo = { motivo: 'Ajuste concurrente', claveIdempotencia: clave, detalles: [{ loteId: loteUnidad, cantidad: '-1' }] };
    const saldoAntes = await saldo(varianteUnidad);
    const [uno, dos] = await Promise.all([
      pedir('POST', '/inventario/ajustes', admin, cuerpo),
      pedir('POST', '/inventario/ajustes', adminParalelo, cuerpo),
    ]);
    expect(uno.statusCode).toBe(201);
    expect(dos.statusCode).toBe(201);
    expect(uno.json().movimientos[0].id).toBe(dos.json().movimientos[0].id);
    expect(await saldo(varianteUnidad)).toBe(restarSaldo(saldoAntes, '1.0000'));

    const antesOversell = await saldo(varianteUnidad);
    const [primero, segundo] = await Promise.all([
      pedir('POST', '/inventario/ajustes', admin, {
        motivo: 'Carrera A', claveIdempotencia: `ajuste-carrera-a-${randomUUID()}`,
        detalles: [{ loteId: loteUnidad, cantidad: '-20' }],
      }),
      pedir('POST', '/inventario/ajustes', adminParalelo, {
        motivo: 'Carrera B', claveIdempotencia: `ajuste-carrera-b-${randomUUID()}`,
        detalles: [{ loteId: loteUnidad, cantidad: '-20' }],
      }),
    ]);
    const estados = [primero.statusCode, segundo.statusCode].sort((a, b) => a - b);
    expect(estados).toEqual([201, 409]);
    expect(await saldo(varianteUnidad)).toBe(restarSaldo(antesOversell, '20.0000'));

    const claveReversion = `ajuste-reversion-${randomUUID()}`;
    const saldoAntesReversion = await saldo(varianteUnidad);
    await prueba.db.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      const respuesta = await pedir('POST', '/inventario/ajustes', admin, {
        motivo: 'Ajuste a revertir', claveIdempotencia: claveReversion,
        detalles: [{ loteId: loteUnidad, cantidad: '-1' }],
      });
      expect(respuesta.statusCode).toBe(500);
      expect(await saldo(varianteUnidad)).toBe(saldoAntesReversion);
      const [solicitud] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [claveReversion]);
      expect(Number(solicitud.total)).toBe(0);
      const [movimiento] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM movimientos_stock WHERE motivo = 'Ajuste a revertir'`);
      expect(Number(movimiento.total)).toBe(0);
    } finally {
      await prueba.db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
  }, 20_000);

  it('registra conteos iniciales pendientes y los incorpora al conciliar con carga_inicial', async () => {
    const claveConteo = `conteo-${randomUUID()}`;
    const cuerpoConteo = {
      varianteId: varianteKilo, presentacionId: presentacionGramo, cantidad: '750', claveIdempotencia: claveConteo,
    };
    const alta = await pedir('POST', '/inventario/conteos-iniciales', admin, cuerpoConteo);
    expect(alta.statusCode).toBe(201);
    const conteo = alta.json();
    expect(alta.headers.location).toBe(`/api/v1/inventario/conteos-iniciales/${conteo.id}`);
    expect(conteo).toMatchObject({
      id: expect.any(String), sucursalId: '1', estado: 'pendiente', varianteId: varianteKilo,
      presentacionId: presentacionGramo, escala: 4, factor: '0.0010', cantidadPresentacion: '750.0000',
      cantidadBase: '0.7500', proveedor: null, importe: null, detalleCompraId: null, compraId: null,
      conciliadoEn: null, usuario: { id: '1', nombre: 'admin-centro' },
    });
    expect(conteo.contadoEn).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
    expect(await saldo(varianteKilo)).toBe('0.0000');
    const [lotesAntes] = await prueba.db.query<{ total: bigint }[]>(`
      SELECT COUNT(*) AS total FROM lotes WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteKilo]);
    expect(Number(lotesAntes.total)).toBe(0);

    const reintentoAlta = await pedir('POST', '/inventario/conteos-iniciales', admin, cuerpoConteo);
    expect(reintentoAlta.statusCode).toBe(201);
    expect(reintentoAlta.json().id).toBe(conteo.id);
    expect((await pedir('POST', '/inventario/conteos-iniciales', admin, {
      ...cuerpoConteo, cantidad: '751',
    })).statusCode).toBe(409);
    const [totalConteos] = await prueba.db.query<{ total: bigint }[]>(`
      SELECT COUNT(*) AS total FROM conteos_iniciales WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteKilo]);
    expect(Number(totalConteos.total)).toBe(1);

    const pendientes = await pedir('GET', `/inventario/conteos-iniciales?estado=pendiente&varianteId=${varianteKilo}`, admin);
    expect(pendientes.statusCode).toBe(200);
    expect(pendientes.json()).toMatchObject({ sucursalId: '1', total: 1, conteos: [{ id: conteo.id }] });
    expect((await pedir('GET', `/inventario/conteos-iniciales/${conteo.id}`, admin)).json()).toEqual(conteo);
    expect((await pedir('GET', `/inventario/conteos-iniciales/${conteo.id}`, adminNorte)).statusCode).toBe(404);
    for (const ruta of [
      '/inventario/conteos-iniciales?estado=otro', '/inventario/conteos-iniciales?varianteId=0',
      '/inventario/conteos-iniciales?pagina=0', '/inventario/conteos-iniciales?extra=1',
    ]) {
      expect((await pedir('GET', ruta, admin)).statusCode, ruta).toBe(400);
    }

    expect((await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, admin, {
      proveedorId: '999999', importe: '90.00', claveIdempotencia: `conciliar-${randomUUID()}`,
    })).statusCode).toBe(404);
    expect(await saldo(varianteKilo)).toBe('0.0000');

    const claveConciliacion = `conciliar-${randomUUID()}`;
    const cuerpoConciliacion = {
      proveedorId: proveedor.id, importe: '90.00', referencia: 'Carga inicial', claveIdempotencia: claveConciliacion,
    };
    const conciliado = await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, admin, cuerpoConciliacion);
    expect(conciliado.statusCode).toBe(200);
    const resultado = conciliado.json();
    expect(resultado.conteo).toMatchObject({
      id: conteo.id, estado: 'conciliado', proveedor: { id: proveedor.id, nombre: proveedor.nombre },
      importe: '90.00', conciliadoEn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/),
    });
    expect(resultado.conteo.detalleCompraId).toEqual(expect.any(String));
    expect(resultado.conteo.compraId).toEqual(expect.any(String));
    expect(resultado.compra).toMatchObject({
      id: resultado.conteo.compraId, sucursalId: '1', origen: 'carga_inicial', referencia: 'Carga inicial',
      proveedor: { id: proveedor.id, nombre: proveedor.nombre }, importeTotal: '90.00', cantidadLineas: 1,
      detalles: [{
        varianteId: varianteKilo, presentacionId: presentacionGramo, escala: 4, factor: '0.0010',
        cantidadPresentacion: '750.0000', cantidadBase: '0.7500', importe: '90.00', costoUnitarioBase: '120.0000',
        lotes: [{ cantidadInicial: '0.7500', saldo: '0.7500' }],
      }],
    });
    expect(await saldo(varianteKilo)).toBe('0.7500');
    expect((await pedir('GET', `/inventario/lotes?varianteId=${varianteKilo}`, admin)).json().total).toBe(1);
    expect((await pedir('GET', `/inventario/movimientos?varianteId=${varianteKilo}&tipo=entrada`, admin)).json().total).toBe(1);
    const [eventoConteo] = await prueba.db.query<{ tipo: string; entidad: string; referencia: string }[]>(`
      SELECT tipo, entidad, referencia FROM eventos_auditoria
      WHERE entidad = 'conteo_inicial' AND referencia = ?`, [conteo.id]);
    expect(eventoConteo).toEqual({
      tipo: 'inventario.ajustar', entidad: 'conteo_inicial', referencia: conteo.id,
    });
    const [eventoCompra] = await prueba.db.query<{ tipo: string; entidad: string; referencia: string }[]>(`
      SELECT tipo, entidad, referencia FROM eventos_auditoria
      WHERE entidad = 'compra' AND referencia = ?`, [resultado.conteo.compraId]);
    expect(eventoCompra).toEqual({ tipo: 'compras.registrar', entidad: 'compra', referencia: resultado.conteo.compraId });

    const reintentoConciliacion = await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, admin, cuerpoConciliacion);
    expect(reintentoConciliacion.statusCode).toBe(200);
    expect(reintentoConciliacion.json()).toEqual(resultado);
    expect(await saldo(varianteKilo)).toBe('0.7500');
    expect((await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, admin, {
      ...cuerpoConciliacion, importe: '91.00',
    })).statusCode).toBe(409);
    expect((await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, admin, {
      ...cuerpoConciliacion, claveIdempotencia: `conciliar-otra-${randomUUID()}`,
    })).statusCode).toBe(409);

    const conDatos = await pedir('POST', '/inventario/conteos-iniciales', admin, {
      varianteId: varianteUnidad, presentacionId: presentacionUnidad, cantidad: '5',
      proveedorId: proveedor.id, importe: '50.00', claveIdempotencia: `conteo-datos-${randomUUID()}`,
    });
    expect(conDatos.statusCode).toBe(201);
    const datos = conDatos.json();
    expect(datos).toMatchObject({
      estado: 'pendiente', proveedor: { id: proveedor.id }, importe: '50.00', cantidadBase: '5.0000',
    });
    expect((await pedir('POST', `/inventario/conteos-iniciales/${datos.id}/conciliar`, admin, {
      proveedorId: proveedor.id, importe: '51.00', claveIdempotencia: `conciliar-mal-${randomUUID()}`,
    })).statusCode).toBe(409);
    expect((await pedir('POST', `/inventario/conteos-iniciales/${datos.id}/conciliar`, admin, {
      proveedorId: proveedor.id, importe: '50.00', claveIdempotencia: `conciliar-bien-${randomUUID()}`,
    })).statusCode).toBe(200);
  }, 25_000);

  it('oculta costos en conteos y conciliaciones a cuentas sin costos.consultar', async () => {
    expect((await pedir('POST', '/inventario/conteos-iniciales', operador, {
      varianteId: varianteUnidad, presentacionId: presentacionUnidad, cantidad: '2', claveIdempotencia: `conteo-op-${randomUUID()}`,
    })).statusCode).toBe(403);
    await agregarPermisoAjusteOperador();
    try {
      const alta = await pedir('POST', '/inventario/conteos-iniciales', operador, {
        varianteId: varianteUnidad, presentacionId: presentacionUnidad, cantidad: '2',
        proveedorId: proveedor.id, importe: '20.00', claveIdempotencia: `conteo-op-${randomUUID()}`,
      });
      expect(alta.statusCode).toBe(201);
      const conteo = alta.json();
      expect(conteo).not.toHaveProperty('importe');
      expect(conteo.proveedor).toEqual({ id: proveedor.id, nombre: proveedor.nombre });

      const lectura = await pedir('GET', `/inventario/conteos-iniciales/${conteo.id}`, operador);
      expect(lectura.statusCode).toBe(200);
      expect(lectura.json()).not.toHaveProperty('importe');
      const listado = await pedir('GET', '/inventario/conteos-iniciales?limite=100', operador);
      expect(listado.statusCode).toBe(200);
      expect(listado.json().conteos.every((fila: object) => !('importe' in fila))).toBe(true);

      const saldoAntes = await saldo(varianteUnidad);
      const conciliado = await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, operador, {
        proveedorId: proveedor.id, importe: '20.00', claveIdempotencia: `conciliar-op-${randomUUID()}`,
      });
      expect(conciliado.statusCode).toBe(200);
      const resultado = conciliado.json();
      expect(resultado.conteo).not.toHaveProperty('importe');
      expect(resultado.compra).not.toHaveProperty('importeTotal');
      expect(resultado.compra.detalles[0]).not.toHaveProperty('importe');
      expect(resultado.compra.detalles[0]).not.toHaveProperty('costoUnitarioBase');
      expect(resultado.compra.origen).toBe('carga_inicial');
      expect(await saldo(varianteUnidad)).toBe(sumarSaldo(saldoAntes, '2.0000'));
    } finally {
      await quitarPermisoAjusteOperador();
    }
  }, 20_000);

  it('revierte conteo, compra, lote, saldo y movimientos si falla la auditoría de conciliación', async () => {
    const conteo = (await pedir('POST', '/inventario/conteos-iniciales', admin, {
      varianteId: varianteKilo, presentacionId: presentacionGramo, cantidad: '250',
      claveIdempotencia: `conteo-reversion-${randomUUID()}`,
    })).json();
    const saldoAntes = await saldo(varianteKilo);
    const [lotesAntes] = await prueba.db.query<{ total: bigint }[]>(`
      SELECT COUNT(*) AS total FROM lotes WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteKilo]);
    const clave = `conciliar-reversion-${randomUUID()}`;
    await prueba.db.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      const respuesta = await pedir('POST', `/inventario/conteos-iniciales/${conteo.id}/conciliar`, admin, {
        proveedorId: proveedor.id, importe: '30.00', referencia: 'A revertir', claveIdempotencia: clave,
      });
      expect(respuesta.statusCode).toBe(500);
      expect(await saldo(varianteKilo)).toBe(saldoAntes);
      const [lotes] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM lotes WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteKilo]);
      expect(Number(lotes.total)).toBe(Number(lotesAntes.total));
      const [compra] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM compras WHERE referencia = 'A revertir'`);
      expect(Number(compra.total)).toBe(0);
      const [solicitud] = await prueba.db.query<{ total: bigint }[]>(`
        SELECT COUNT(*) AS total FROM solicitudes_idempotentes WHERE clave = ?`, [clave]);
      expect(Number(solicitud.total)).toBe(0);
      expect((await pedir('GET', `/inventario/conteos-iniciales/${conteo.id}`, admin)).json().estado).toBe('pendiente');
    } finally {
      await prueba.db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
  }, 20_000);
});
