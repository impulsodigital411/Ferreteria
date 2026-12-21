import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuentaPruebas, iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;

describe.runIf(Boolean(binarios))('proveedores e historial de ingresos con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let adminNorte: string;
  let operador: string;

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro');
    adminNorte = await prueba.ingresar('admin-norte');
    operador = await prueba.ingresar('operador');
  }, 55_000);
  afterAll(async () => prueba?.cerrar());

  it('administra proveedores con validaciones, unicidad, filtros y auditoría', async () => {
    expect((await prueba.pedir('GET', '/proveedores', operador)).statusCode).toBe(403);
    expect((await prueba.pedir('POST', '/proveedores', operador, { nombre: 'Ajeno' })).statusCode).toBe(403);
    expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: '' })).statusCode).toBe(400);
    expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: 'x'.repeat(161) })).statusCode).toBe(400);
    expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Válido', identificadorComercial: '' })).statusCode).toBe(400);
    expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Válido', contacto: 'x'.repeat(191) })).statusCode).toBe(400);
    expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Válido', extra: true })).statusCode).toBe(400);
    expect((await prueba.pedir('GET', '/proveedores/0', admin)).statusCode).toBe(400);
    expect((await prueba.pedir('GET', '/proveedores/999', admin)).statusCode).toBe(404);

    const alta = await prueba.pedir('POST', '/proveedores', admin, {
      nombre: '  Proveedor Centro  ', identificadorComercial: 'CUIT-1', contacto: 'ventas@centro.test',
    });
    expect(alta.statusCode).toBe(201);
    const proveedor = alta.json();
    expect(proveedor).toEqual({
      id: expect.any(String), nombre: 'Proveedor Centro', identificadorComercial: 'CUIT-1',
      contacto: 'ventas@centro.test', activo: true,
    });
    expect(alta.headers.location).toBe(`/api/v1/proveedores/${proveedor.id}`);
    expect((await prueba.pedir('POST', '/proveedores', admin, {
      nombre: 'Otro nombre', identificadorComercial: 'CUIT-1',
    })).statusCode).toBe(409);

    const copia = await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Centro Copia' });
    expect(copia.statusCode).toBe(201);
    expect(copia.json()).toMatchObject({ identificadorComercial: null, contacto: null, activo: true });
    expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor sin identificación' })).statusCode).toBe(201);

    const filtrada = (await prueba.pedir('GET', '/proveedores?busqueda=Centro&activo=true&limite=1', admin)).json();
    expect(filtrada).toMatchObject({ total: 2, pagina: 1, limite: 1 });
    expect(filtrada.proveedores).toHaveLength(1);
    expect((await prueba.pedir('GET', '/proveedores?busqueda=CUIT-1', admin)).json().total).toBe(1);
    expect((await prueba.pedir('GET', '/proveedores?busqueda=cuit-1', admin)).json().total).toBe(1);
    expect((await prueba.pedir('GET', '/proveedores?busqueda=ventas@centro', admin)).json().total).toBe(1);
    expect((await prueba.pedir('GET', '/proveedores?pagina=0', admin)).statusCode).toBe(400);
    expect((await prueba.pedir('GET', '/proveedores?limite=101', admin)).statusCode).toBe(400);

    expect((await prueba.pedir('PATCH', `/proveedores/${proveedor.id}`, admin, {})).statusCode).toBe(400);
    expect((await prueba.pedir('PATCH', `/proveedores/${proveedor.id}`, admin, { activo: 'true' })).statusCode).toBe(400);
    expect((await prueba.pedir('PATCH', `/proveedores/${proveedor.id}`, admin, { identificadorComercial: 'CUIT-1' })).statusCode).toBe(200);
    expect((await prueba.pedir('PATCH', `/proveedores/${copia.json().id}`, admin, {
      identificadorComercial: 'CUIT-1',
    })).statusCode).toBe(409);

    const edicion = await prueba.pedir('PATCH', `/proveedores/${proveedor.id}`, admin, {
      nombre: 'Proveedor Centro Editado', identificadorComercial: null, contacto: 'nuevo@centro.test',
    });
    expect(edicion.statusCode).toBe(200);
    expect(edicion.json()).toMatchObject({
      nombre: 'Proveedor Centro Editado', identificadorComercial: null, contacto: 'nuevo@centro.test', activo: true,
    });

    const baja = await prueba.pedir('DELETE', `/proveedores/${proveedor.id}`, admin);
    expect(baja.statusCode).toBe(204);
    expect((await prueba.pedir('GET', `/proveedores/${proveedor.id}`, admin)).json().activo).toBe(false);
    expect((await prueba.pedir('GET', '/proveedores?busqueda=Editado&activo=false', admin)).json()).toMatchObject({
      total: 1, proveedores: [{ id: proveedor.id, activo: false }],
    });
    expect((await prueba.pedir('DELETE', `/proveedores/${proveedor.id}`, admin)).statusCode).toBe(204);

    const [eventoAlta] = await prueba.db.query<{ tipo: string; detalle: string }[]>(`
      SELECT tipo, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [alta.headers['x-request-id']]);
    expect(eventoAlta.tipo).toBe('proveedores.editar');
    expect(JSON.parse(eventoAlta.detalle)).toEqual({ idSolicitud: alta.headers['x-request-id'], operacion: 'alta' });

    const [eventoEdicion] = await prueba.db.query<{ entidad: string; referencia: string; detalle: string }[]>(`
      SELECT entidad, referencia, CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [edicion.headers['x-request-id']]);
    expect(eventoEdicion).toMatchObject({ entidad: 'proveedor', referencia: proveedor.id });
    expect(JSON.parse(eventoEdicion.detalle)).toEqual({
      idSolicitud: edicion.headers['x-request-id'], operacion: 'edicion',
      campos: ['nombre', 'identificadorComercial', 'contacto'],
    });
    expect(eventoEdicion.detalle).not.toMatch(/Proveedor Centro Editado|nuevo@centro\.test/);

    const [eventoBaja] = await prueba.db.query<{ detalle: string }[]>(`
      SELECT CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [baja.headers['x-request-id']]);
    expect(JSON.parse(eventoBaja.detalle)).toEqual({
      idSolicitud: baja.headers['x-request-id'], operacion: 'desactivacion', campos: ['activo'],
    });
  });

  it('revierte el alta si falla la auditoría', async () => {
    await prueba.db.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      expect((await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor a revertir' })).statusCode).toBe(500);
      expect(await prueba.db.query("SELECT id FROM proveedores WHERE nombre = 'Proveedor a revertir'")).toHaveLength(0);
    } finally {
      await prueba.db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
  });

  it('consulta el historial por proveedor, sucursal activa y rango de fechas con costos autorizados', async () => {
    const proveedor = (await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Historial' })).json();
    const ajeno = (await prueba.pedir('POST', '/proveedores', admin, { nombre: 'Proveedor Ajeno' })).json();
    const [unidad] = await prueba.db.query<{ id: string }[]>("SELECT CAST(id AS CHAR) AS id FROM unidades WHERE codigo = 'u'");
    const categoria = await prueba.db.query<{ insertId: bigint }>('INSERT INTO categorias (nombre) VALUES (?)', ['Prueba']);
    const producto = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, nombre, clave_identidad) VALUES (?, ?, ?)`,
    [String(categoria.insertId), 'Producto de prueba', 'producto-prueba']);
    const variante = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO variantes (producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, 'MYA-PRUEBA1', 'Variante de prueba', 'variante-prueba')`,
    [String(producto.insertId), unidad.id]);
    const presentacion = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO presentaciones (variante_id, unidad_id, escala, codigo, nombre, factor)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, 'base', 'Unidad', 1)`,
    [String(variante.insertId), unidad.id]);

    async function solicitud(usuarioId: string, sucursalId: string, clave: string) {
      const fila = await prueba.db.query<{ insertId: bigint }>(`
        INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 'ingreso_prueba', ?, UNHEX(SHA2(?, 256)))`,
      [usuarioId, sucursalId, clave, clave]);
      return String(fila.insertId);
    }

    async function ingreso(datos: {
      sucursalId: string; proveedorId: string; usuarioId: string;
      origen: 'compra' | 'carga_inicial'; referencia: string; recibidaEn: string; importe: string;
    }) {
      const solicitudId = await solicitud(datos.usuarioId, datos.sucursalId, `historial-${datos.referencia}`);
      const compra = await prueba.db.query<{ insertId: bigint }>(`
        INSERT INTO compras (sucursal_id, proveedor_id, usuario_id, solicitud_id, origen, referencia, recibida_en)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?)`,
      [datos.sucursalId, datos.proveedorId, datos.usuarioId, solicitudId, datos.origen, datos.referencia, datos.recibidaEn]);
      await prueba.db.query(`
        INSERT INTO detalle_compra (compra_id, sucursal_id, variante_id, presentacion_id, escala, factor,
          cantidad_presentacion, cantidad_base, importe, costo_unitario_base)
        VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 0, 1, 1, 1, ?, ?)`,
      [String(compra.insertId), datos.sucursalId, String(variante.insertId), String(presentacion.insertId),
        datos.importe, datos.importe]);
    }

    await ingreso({
      sucursalId: '1', proveedorId: proveedor.id, usuarioId: '3',
      origen: 'compra', referencia: 'F-1', recibidaEn: '2026-12-01 10:00:00', importe: '100.00',
    });
    await ingreso({
      sucursalId: '1', proveedorId: proveedor.id, usuarioId: '3',
      origen: 'carga_inicial', referencia: 'F-2', recibidaEn: '2026-12-15 23:30:00', importe: '30.00',
    });
    await ingreso({
      sucursalId: '1', proveedorId: proveedor.id, usuarioId: '3',
      origen: 'compra', referencia: 'F-0', recibidaEn: '2026-11-30 23:59:59', importe: '999.00',
    });
    await ingreso({
      sucursalId: '2', proveedorId: proveedor.id, usuarioId: '2',
      origen: 'compra', referencia: 'F-N', recibidaEn: '2026-12-10 12:00:00', importe: '70.00',
    });
    await ingreso({
      sucursalId: '1', proveedorId: ajeno.id, usuarioId: '3',
      origen: 'compra', referencia: 'F-A', recibidaEn: '2026-12-10 12:00:00', importe: '500.00',
    });

    const ruta = `/proveedores/${proveedor.id}/ingresos`;
    expect((await prueba.pedir('GET', ruta, operador)).statusCode).toBe(403);
    expect((await prueba.pedir('GET', '/proveedores/999/ingresos', admin)).statusCode).toBe(404);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/compras.consultar', admin, { efecto: 'conceder' })).statusCode).toBe(200);

    const diciembre = await prueba.pedir('GET', ruta + '?desde=2026-12-01&hasta=2026-12-31', operador);
    expect(diciembre.statusCode).toBe(200);
    const cuerpo = diciembre.json();
    expect(cuerpo).toMatchObject({ sucursalId: '1', pagina: 1, limite: 20, total: 2 });
    expect(cuerpo.ingresos.map((item: { referencia: string }) => item.referencia)).toEqual(['F-2', 'F-1']);
    expect(cuerpo.ingresos[0]).toEqual({
      id: expect.any(String), sucursalId: '1', origen: 'carga_inicial', referencia: 'F-2',
      recibidaEn: '2026-12-15T23:30:00.000000Z', registradaEn: expect.any(String),
      usuario: { id: '3', nombre: 'operador' }, cantidadLineas: 1,
    });
    expect(cuerpo.ingresos[0]).not.toHaveProperty('importeTotal');

    expect((await prueba.pedir('GET', ruta + '?desde=2026-12-15&hasta=2026-12-15', operador)).json().total).toBe(1);
    expect((await prueba.pedir('GET', ruta + '?desde=2026-12-16&hasta=2026-12-31', operador)).json().total).toBe(0);
    expect((await prueba.pedir('GET', ruta + '?desde=2026-12-15T23:30:00Z&hasta=2026-12-15T23:30:00Z', operador)).json().total).toBe(1);
    expect((await prueba.pedir('GET', ruta + '?limite=1&pagina=2&desde=2026-12-01&hasta=2026-12-31', operador)).json()).toMatchObject({
      total: 2, ingresos: [{ referencia: 'F-1' }],
    });
    for (const consulta of ['?desde=2026-02-30', '?desde=0001-01-01', '?desde=2026-12-31&hasta=2026-12-01', '?pagina=0', '?limite=101', '?sucursalId=2']) {
      expect((await prueba.pedir('GET', ruta + consulta, operador)).statusCode).toBe(400);
    }

    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/costos.consultar', admin, { efecto: 'conceder' })).statusCode).toBe(200);
    const conCostos = (await prueba.pedir('GET', ruta + '?desde=2026-12-01&hasta=2026-12-31', operador)).json();
    expect(conCostos.ingresos.map((item: { importeTotal: string }) => item.importeTotal)).toEqual(['30.00', '100.00']);

    const norte = (await prueba.pedir('GET', ruta, adminNorte)).json();
    expect(norte).toMatchObject({
      sucursalId: '2', total: 1, ingresos: [{ referencia: 'F-N', sucursalId: '2', importeTotal: '70.00' }],
    });
  });
});
