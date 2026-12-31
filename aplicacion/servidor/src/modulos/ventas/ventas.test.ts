import { randomUUID } from 'node:crypto';
import type { HTTPMethods } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

type Unidad = { id: string; codigo: string; escala: number };
type ArticuloVenta = {
  presentacionId: string;
  presentacionCodigo: string;
  presentacionNombre: string;
  factor: string;
  escala: number;
  varianteId: string;
  varianteCodigo: string;
  precioUnitarioBase: string | null;
  precioOrigen: string | null;
  existencia: string;
  lotes: { id: string; saldo: string; costoUnitarioBase?: string }[];
};
type ListadoArticulos = { sucursalId: string; articulos: ArticuloVenta[]; pagina: number; limite: number; total: number };
type LineaCalculo = {
  presentacionId: string;
  factor: string;
  cantidadPresentacion: string;
  cantidadBase: string;
  precioUnitarioBase: string;
  precioOrigen: string;
  importeBruto: string;
  descuento: string;
  recargo: string;
  total: string;
  lotes: { id: string; cantidad: string; costoUnitarioBase?: string }[];
};
type AjusteCalculo = { tipo: string; valor: string; importe: string };
type CalculoVenta = {
  sucursalId: string;
  cantidadLineas: number;
  lineas: LineaCalculo[];
  subtotal: string;
  descuento: AjusteCalculo | null;
  recargo: AjusteCalculo | null;
  total: string;
};

describe.runIf(Boolean(binarios))('ventas, cálculo previo y consulta operativa con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let adminNorte: string;
  let operador: string;
  let unidad: Unidad;
  let unidadMasa: Unidad;
  let categoriaId: string;
  let proveedorId: string;
  let variante: string;
  let varianteMasa: string;
  let varianteSinPrecio: string;
  let varianteInactiva: string;
  let presentacionBase: string;
  let presentacionCaja: string;
  let presentacionInactiva: string;
  let presentacionMasa: string;
  let presentacionRollo: string;
  let presentacionSinPrecio: string;
  let presentacionVarianteInactiva: string;
  let loteA: string;
  let loteB: string;
  let loteMasaA: string;
  let loteMasaB: string;
  let loteNorte: string;

  function pedir(metodo: HTTPMethods, ruta: string, cookie: string, payload?: unknown) {
    return prueba.api.inject({
      method: metodo,
      url: '/api/v1' + ruta,
      headers: { ...cabeceras, cookie },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  }

  async function crearProducto(nombre: string, clave: string) {
    const fila = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO productos (categoria_id, nombre, clave_identidad)
      VALUES (CAST(? AS UNSIGNED), ?, ?)`, [categoriaId, nombre, clave]);
    return String(fila.insertId);
  }

  async function crearVariante(
    productoId: string, unidadBase: Unidad, codigo: string, nombre: string, clave: string, activa = 1,
  ) {
    const fila = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO variantes (producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante, activa)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?)`,
    [productoId, unidadBase.id, unidadBase.escala, codigo, nombre, clave, activa]);
    return String(fila.insertId);
  }

  async function crearPresentacion(
    varianteId: string, unidadBase: Unidad, codigo: string, nombre: string, factor: string, activa = 1,
  ) {
    const fila = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO presentaciones (variante_id, unidad_id, escala, codigo, nombre, factor, activa)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?)`,
    [varianteId, unidadBase.id, unidadBase.escala, codigo, nombre, factor, activa]);
    return String(fila.insertId);
  }

  async function comprar(
    cookie: string, varianteId: string, presentacionId: string, cantidad: string, importe: string, recibidaEn: string,
  ) {
    const respuesta = await pedir('POST', '/compras', cookie, {
      proveedorId,
      recibidaEn,
      claveIdempotencia: `compra-ventas-${randomUUID()}`,
      detalles: [{ varianteId, presentacionId, cantidad, importe }],
    });
    expect(respuesta.statusCode).toBe(201);
    const cuerpo = respuesta.json() as { detalles: { lotes: { id: string }[] }[] };
    return cuerpo.detalles[0].lotes[0].id;
  }

  async function fijarPermisoVenta(accion: 'registrar' | 'ajustar_total', efecto: 'conceder' | 'denegar') {
    await prueba.db.query(`
      INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
      SELECT 3, id, ? FROM permisos WHERE modulo = 'ventas' AND accion = ?
      ON DUPLICATE KEY UPDATE efecto = VALUES(efecto)`, [efecto, accion]);
  }

  async function contar(tabla: 'ventas' | 'movimientos_stock' | 'solicitudes_idempotentes') {
    const [fila] = await prueba.db.query<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM ${tabla}`);
    return Number(fila.total);
  }

  async function instantanea() {
    const lotes = await prueba.db.query<{ id: string; saldo: string }[]>(
      'SELECT CAST(id AS CHAR) AS id, CAST(saldo AS CHAR) AS saldo FROM lotes ORDER BY id');
    const existencias = await prueba.db.query<{ sucursalId: string; varianteId: string; saldo: string }[]>(`
      SELECT CAST(sucursal_id AS CHAR) AS sucursalId, CAST(variante_id AS CHAR) AS varianteId,
        CAST(saldo AS CHAR) AS saldo FROM existencias ORDER BY sucursal_id, variante_id`);
    return JSON.stringify({
      lotes,
      existencias,
      ventas: await contar('ventas'),
      movimientosStock: await contar('movimientos_stock'),
      solicitudes: await contar('solicitudes_idempotentes'),
    });
  }

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro', '1');
    adminNorte = await prueba.ingresar('admin-norte', '2');
    operador = await prueba.ingresar('operador', '1');

    [unidad] = await prueba.db.query<Unidad[]>(`
      SELECT CAST(id AS CHAR) AS id, codigo, escala FROM unidades WHERE codigo = 'u'`);
    [unidadMasa] = await prueba.db.query<Unidad[]>(`
      SELECT CAST(id AS CHAR) AS id, codigo, escala FROM unidades WHERE codigo = 'kg'`);
    const categoria = await prueba.db.query<{ insertId: bigint }>(
      'INSERT INTO categorias (nombre) VALUES (?)', ['Ventas prueba']);
    categoriaId = String(categoria.insertId);
    const proveedor = await prueba.db.query<{ insertId: bigint }>(
      'INSERT INTO proveedores (nombre) VALUES (?)', ['Proveedor ventas prueba']);
    proveedorId = String(proveedor.insertId);

    const producto = await crearProducto('Martillo prueba', 'martillo-prueba');
    const productoMasa = await crearProducto('Alambre prueba', 'alambre-prueba');
    const productoSinPrecio = await crearProducto('Producto sin precio', 'sin-precio');
    const productoInactivo = await crearProducto('Producto variante inactiva', 'variante-inactiva');

    variante = await crearVariante(producto, unidad, 'MYA-VENTA1', 'Martillo carpintero', 'martillo', 1);
    varianteMasa = await crearVariante(productoMasa, unidadMasa, 'MYA-VENTA2', 'Alambre galvanizado', 'alambre', 1);
    varianteSinPrecio = await crearVariante(productoSinPrecio, unidad, 'MYA-VENTA3', 'Sin precio', 'sin-precio', 1);
    varianteInactiva = await crearVariante(productoInactivo, unidad, 'MYA-VENTA4', 'Variante inactiva', 'inactiva', 0);

    presentacionBase = await crearPresentacion(variante, unidad, 'base', 'Unidad', '1');
    presentacionCaja = await crearPresentacion(variante, unidad, 'caja12', 'Caja x12', '12');
    presentacionInactiva = await crearPresentacion(variante, unidad, 'inactiva', 'Presentación inactiva', '1', 0);
    presentacionMasa = await crearPresentacion(varianteMasa, unidadMasa, 'base', 'Kilogramo', '1');
    presentacionRollo = await crearPresentacion(varianteMasa, unidadMasa, 'rollo', 'Rollo x2,5 kg', '2.5');
    presentacionSinPrecio = await crearPresentacion(varianteSinPrecio, unidad, 'base', 'Unidad', '1');
    presentacionVarianteInactiva = await crearPresentacion(
      varianteInactiva, unidad, 'base', 'Unidad', '1');

    await prueba.db.query(`
      INSERT INTO precios (variante_id, precio) VALUES
        (CAST(? AS UNSIGNED), '100.0000'), (CAST(? AS UNSIGNED), '12.3456')`, [variante, varianteMasa]);
    await prueba.db.query(`
      INSERT INTO precios_sucursal (sucursal_id, variante_id, precio)
      VALUES (1, CAST(? AS UNSIGNED), '95.5000')`, [variante]);

    loteA = await comprar(admin, variante, presentacionBase, '5', '300.00', '2026-12-20');
    loteB = await comprar(admin, variante, presentacionBase, '4', '280.00', '2026-12-21');
    loteMasaA = await comprar(admin, varianteMasa, presentacionMasa, '3.5000', '21.00', '2026-12-20');
    loteMasaB = await comprar(admin, varianteMasa, presentacionMasa, '2.0000', '14.00', '2026-12-21');
    loteNorte = await comprar(adminNorte, variante, presentacionBase, '5', '300.00', '2026-12-22');
  }, 60_000);

  afterEach(async () => {
    await prueba.db.query(`
      DELETE up FROM usuario_permisos AS up
      JOIN permisos AS p ON p.id = up.permiso_id
      WHERE up.usuario_id = 3 AND p.modulo = 'ventas' AND p.accion IN ('registrar', 'ajustar_total')`);
  });

  afterAll(async () => prueba?.cerrar());

  it('consulta artículos operativos con precio local o general, stock, lotes y costos protegidos', async () => {
    const respuesta = await pedir('GET', '/ventas/articulos?busqueda=martillo', admin);
    expect(respuesta.statusCode).toBe(200);
    const listado = respuesta.json() as ListadoArticulos;
    expect(listado).toMatchObject({ sucursalId: '1', pagina: 1, limite: 20, total: 2 });
    const base = listado.articulos.find(articulo => articulo.presentacionId === presentacionBase)!;
    expect(base).toMatchObject({
      presentacionCodigo: 'base', factor: '1.0000', escala: 0, varianteId: variante,
      varianteCodigo: 'MYA-VENTA1', precioUnitarioBase: '95.5000', precioOrigen: 'sucursal',
      existencia: '9.0000',
    });
    expect(base.lotes).toHaveLength(2);
    expect(base.lotes).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: loteA, saldo: '5.0000', costoUnitarioBase: '60.0000' }),
      expect.objectContaining({ id: loteB, saldo: '4.0000', costoUnitarioBase: '70.0000' }),
    ]));

    const respuestaOperador = await pedir('GET', '/ventas/articulos?busqueda=martillo', operador);
    const listadoOperador = respuestaOperador.json() as ListadoArticulos;
    const baseOperador = listadoOperador.articulos.find(articulo => articulo.presentacionId === presentacionBase)!;
    expect(baseOperador.lotes).toHaveLength(2);
    for (const lote of baseOperador.lotes) expect(lote).not.toHaveProperty('costoUnitarioBase');

    const respuestaNorte = await pedir('GET', '/ventas/articulos?busqueda=martillo', adminNorte);
    expect(respuestaNorte.statusCode).toBe(200);
    const listadoNorte = respuestaNorte.json() as ListadoArticulos;
    const baseNorte = listadoNorte.articulos.find(articulo => articulo.presentacionId === presentacionBase)!;
    expect(baseNorte).toMatchObject({
      precioUnitarioBase: '100.0000', precioOrigen: 'general', existencia: '5.0000',
    });
    expect(baseNorte.lotes.map(lote => lote.id)).toEqual([loteNorte]);
    expect(baseNorte.lotes[0].saldo).toBe('5.0000');

    const paginado = await pedir('GET', '/ventas/articulos?busqueda=martillo&limite=1&pagina=2', admin);
    expect(paginado.statusCode).toBe(200);
    expect(paginado.json()).toMatchObject({ pagina: 2, limite: 1, total: 2 });
    expect((paginado.json() as ListadoArticulos).articulos).toHaveLength(1);

    const sinPrecio = (await pedir('GET', '/ventas/articulos?busqueda=sin%20precio', admin)).json() as ListadoArticulos;
    expect(sinPrecio.articulos).toHaveLength(1);
    expect(sinPrecio.articulos[0]).toMatchObject({
      presentacionId: presentacionSinPrecio, precioUnitarioBase: null, precioOrigen: null,
      existencia: '0.0000', lotes: [],
    });

    const inactivos = (await pedir('GET', '/ventas/articulos?busqueda=inactiv', admin)).json() as ListadoArticulos;
    expect(inactivos.total).toBe(0);
    expect(inactivos.articulos).toEqual([]);

    for (const consulta of ['limite=0', 'pagina=0', 'extra=1', 'limite=101']) {
      expect((await pedir('GET', `/ventas/articulos?${consulta}`, admin)).statusCode).toBe(400);
    }

    await fijarPermisoVenta('registrar', 'denegar');
    expect((await pedir('GET', '/ventas/articulos?busqueda=martillo', operador)).statusCode).toBe(403);
  });

  it('calcula presentaciones, lotes, precios, redondeo y total sin mutar datos', async () => {
    const solicitud = {
      lineas: [
        {
          presentacionId: presentacionCaja,
          cantidad: '0.5000',
          lotes: [
            { loteId: loteA, cantidad: '2.0000' },
            { loteId: loteB, cantidad: '4.0000' },
          ],
        },
        {
          presentacionId: presentacionRollo,
          cantidad: '1.2000',
          lotes: [
            { loteId: loteMasaA, cantidad: '1.2500' },
            { loteId: loteMasaB, cantidad: '1.7500' },
          ],
        },
      ],
    };
    const antes = await instantanea();
    const respuestaAdmin = await pedir('POST', '/ventas/calculo-previo', admin, solicitud);
    expect(respuestaAdmin.statusCode).toBe(200);
    const calculo = respuestaAdmin.json() as CalculoVenta;
    expect(calculo).toMatchObject({
      sucursalId: '1',
      cantidadLineas: 2,
      subtotal: '610.04',
      descuento: null,
      recargo: null,
      total: '610.04',
    });
    expect(calculo.lineas[0]).toMatchObject({
      presentacionId: presentacionCaja,
      factor: '12.0000',
      cantidadPresentacion: '0.5000',
      cantidadBase: '6.0000',
      precioUnitarioBase: '95.5000',
      precioOrigen: 'sucursal',
      importeBruto: '573.00',
      descuento: '0.00',
      recargo: '0.00',
      total: '573.00',
    });
    expect(calculo.lineas[0].lotes).toEqual([
      { id: loteA, codigo: expect.any(String), ubicacion: null, cantidad: '2.0000', costoUnitarioBase: '60.0000' },
      { id: loteB, codigo: expect.any(String), ubicacion: null, cantidad: '4.0000', costoUnitarioBase: '70.0000' },
    ]);
    expect(calculo.lineas[1]).toMatchObject({
      presentacionId: presentacionRollo,
      factor: '2.5000',
      cantidadPresentacion: '1.2000',
      cantidadBase: '3.0000',
      precioUnitarioBase: '12.3456',
      precioOrigen: 'general',
      importeBruto: '37.04',
      total: '37.04',
    });
    expect(calculo.lineas[1].lotes.map(lote => lote.id)).toEqual([loteMasaA, loteMasaB]);
    expect(calculo.lineas[1].lotes.map(lote => lote.cantidad)).toEqual(['1.2500', '1.7500']);

    const respuestaOperador = await pedir('POST', '/ventas/calculo-previo', operador, solicitud);
    expect(respuestaOperador.statusCode).toBe(200);
    const calculoOperador = respuestaOperador.json() as CalculoVenta;
    expect(calculoOperador.total).toBe('610.04');
    expect(calculoOperador.lineas[0].lotes[0]).not.toHaveProperty('costoUnitarioBase');
    expect(calculoOperador.lineas[1].lotes[1]).not.toHaveProperty('costoUnitarioBase');

    const repetida = await pedir('POST', '/ventas/calculo-previo', admin, solicitud);
    expect(repetida.json()).toEqual(respuestaAdmin.json());
    expect(await instantanea()).toBe(antes);
  });

  it('rechaza presentaciones, cantidades, lotes y disponibilidad inválidos', async () => {
    const loteValido = { loteId: loteA, cantidad: '1.0000' };
    const valida = { presentacionId: presentacionBase, cantidad: '1.0000', lotes: [loteValido] };
    const cotizar = (lineas: unknown) => pedir('POST', '/ventas/calculo-previo', admin, { lineas });

    expect((await cotizar([{ ...valida, presentacionId: '999999' }])).statusCode).toBe(404);
    expect((await cotizar([{ ...valida, presentacionId: presentacionInactiva }])).statusCode).toBe(409);
    expect((await cotizar([{ ...valida, presentacionId: presentacionVarianteInactiva }])).statusCode).toBe(409);
    expect((await cotizar([{ ...valida, presentacionId: presentacionSinPrecio }])).statusCode).toBe(409);
    expect((await cotizar([{
      presentacionId: presentacionCaja, cantidad: '0.1000', lotes: [{ loteId: loteA, cantidad: '1.0000' }],
    }])).statusCode).toBe(400);
    expect((await cotizar([{ ...valida, cantidad: '1.00001' }])).statusCode).toBe(400);

    expect((await cotizar([{
      presentacionId: presentacionBase, cantidad: '1.0000', lotes: [{ loteId: '999999', cantidad: '1.0000' }],
    }])).statusCode).toBe(404);
    expect((await cotizar([{
      presentacionId: presentacionBase, cantidad: '1.0000', lotes: [{ loteId: loteNorte, cantidad: '1.0000' }],
    }])).statusCode).toBe(404);
    expect((await cotizar([{
      presentacionId: presentacionBase, cantidad: '1.0000', lotes: [{ loteId: loteMasaA, cantidad: '1.0000' }],
    }])).statusCode).toBe(409);

    expect((await cotizar([{
      presentacionId: presentacionBase, cantidad: '1.0000', lotes: [{ loteId: loteA, cantidad: '2.0000' }],
    }])).statusCode).toBe(409);
    expect((await cotizar([{
      presentacionId: presentacionCaja, cantidad: '1.0000', lotes: [{ loteId: loteA, cantidad: '5.0000' }],
    }])).statusCode).toBe(409);
    expect((await cotizar([{
      presentacionId: presentacionBase, cantidad: '1.0000', lotes: [
        { loteId: loteA, cantidad: '0.5000' }, { loteId: loteA, cantidad: '0.5000' },
      ],
    }])).statusCode).toBe(400);
    expect((await cotizar([{
      presentacionId: presentacionBase, cantidad: '6.0000', lotes: [{ loteId: loteA, cantidad: '6.0000' }],
    }])).statusCode).toBe(409);

    expect((await cotizar([
      { presentacionId: presentacionBase, cantidad: '3.0000', lotes: [{ loteId: loteA, cantidad: '3.0000' }] },
      { presentacionId: presentacionBase, cantidad: '3.0000', lotes: [{ loteId: loteA, cantidad: '3.0000' }] },
    ])).statusCode).toBe(409);

    for (const cuerpo of [{}, { lineas: [] }, { lineas: [valida], extra: 1 }, { lineas: [{ ...valida, extra: 1 }] }]) {
      expect((await pedir('POST', '/ventas/calculo-previo', admin, cuerpo)).statusCode).toBe(400);
    }
  });

  it('aplica descuentos y recargos simples con permiso y distribución determinista', async () => {
    const linea = (cantidad = '1.0000') => ({
      presentacionId: presentacionBase,
      cantidad,
      lotes: [{ loteId: loteA, cantidad }],
    });
    const sinPermiso = await pedir('POST', '/ventas/calculo-previo', operador, {
      lineas: [linea()],
      descuento: { tipo: 'porcentaje', valor: '10.0000' },
    });
    expect(sinPermiso.statusCode).toBe(403);

    await fijarPermisoVenta('ajustar_total', 'conceder');
    const combinado = await pedir('POST', '/ventas/calculo-previo', operador, {
      lineas: [linea(), linea(), linea()],
      descuento: { tipo: 'fijo', valor: '1.00' },
      recargo: { tipo: 'porcentaje', valor: '7.5000' },
    });
    expect(combinado.statusCode).toBe(200);
    const calculo = combinado.json() as CalculoVenta;
    expect(calculo).toMatchObject({
      subtotal: '286.50',
      descuento: { tipo: 'fijo', valor: '1.0000', importe: '1.00' },
      recargo: { tipo: 'porcentaje', valor: '7.5000', importe: '21.49' },
      total: '306.99',
    });
    expect(calculo.lineas.map(item => item.descuento)).toEqual(['0.34', '0.33', '0.33']);
    expect(calculo.lineas.map(item => item.recargo)).toEqual(['7.17', '7.16', '7.16']);
    expect(calculo.lineas.map(item => item.total)).toEqual(['102.33', '102.33', '102.33']);

    const porcentajeYFijo = await pedir('POST', '/ventas/calculo-previo', operador, {
      lineas: [{
        presentacionId: presentacionMasa,
        cantidad: '1.0000',
        lotes: [{ loteId: loteMasaA, cantidad: '1.0000' }],
      }],
      descuento: { tipo: 'porcentaje', valor: '10.0000' },
      recargo: { tipo: 'fijo', valor: '2.50' },
    });
    expect(porcentajeYFijo.statusCode).toBe(200);
    const otro = porcentajeYFijo.json() as CalculoVenta;
    expect(otro).toMatchObject({
      subtotal: '12.35',
      descuento: { tipo: 'porcentaje', valor: '10.0000', importe: '1.24' },
      recargo: { tipo: 'fijo', valor: '2.5000', importe: '2.50' },
      total: '13.61',
    });
    expect(otro.lineas[0]).toMatchObject({ descuento: '1.24', recargo: '2.50', total: '13.61' });

    const totalCero = await pedir('POST', '/ventas/calculo-previo', operador, {
      lineas: [linea()],
      descuento: { tipo: 'porcentaje', valor: '100.0000' },
    });
    expect(totalCero.statusCode).toBe(200);
    expect(totalCero.json()).toMatchObject({
      subtotal: '95.50', descuento: { importe: '95.50' }, total: '0.00',
      lineas: [{ descuento: '95.50', total: '0.00' }],
    });

    for (const ajuste of [
      { descuento: { tipo: 'porcentaje', valor: '100.0001' } },
      { descuento: { tipo: 'porcentaje', valor: '0.0000' } },
      { descuento: { tipo: 'fijo', valor: '95.51' } },
      { descuento: { tipo: 'fijo', valor: '0.00' } },
      { recargo: { tipo: 'fijo', valor: '1.000' } },
      { recargo: { tipo: 'porcentaje', valor: '-1.0000' } },
    ]) {
      expect((await pedir('POST', '/ventas/calculo-previo', operador, { lineas: [linea()], ...ajuste })).statusCode)
        .toBe(400);
    }
  });
});
