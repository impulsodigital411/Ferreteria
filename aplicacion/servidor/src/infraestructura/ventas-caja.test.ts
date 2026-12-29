import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarMariaDbDePruebas } from '../modulos/acceso/mariadb-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const huella = "UNHEX(REPEAT('cd', 32))";

describe.runIf(Boolean(binarios))('integridad de ventas y caja en MariaDB aislada', () => {
  let base: Awaited<ReturnType<typeof iniciarMariaDbDePruebas>>;
  let sql: typeof base.administrador;

  beforeAll(async () => {
    base = await iniciarMariaDbDePruebas(binarios!);
    sql = base.administrador;
  }, 55_000);
  afterAll(async () => base?.cerrar());

  beforeEach(async () => {
    await sql.beginTransaction();
    await sql.query(`
      INSERT INTO sucursales (id, codigo, nombre) VALUES (1, 'CENTRO', 'Centro'), (2, 'NORTE', 'Norte');
      INSERT INTO usuarios (id, perfil_id, nombre_usuario, nombre, contrasena_hash)
        SELECT 1, id, 'vendedor-prueba', 'Vendedor de prueba', 'huella-ficticia' FROM perfiles WHERE codigo = 'vendedor';
      INSERT INTO usuarios (id, perfil_id, nombre_usuario, nombre, contrasena_hash)
        SELECT 2, id, 'encargado-prueba', 'Encargado de prueba', 'huella-ficticia' FROM perfiles WHERE codigo = 'encargado';
      INSERT INTO categorias (id, nombre) VALUES (1, 'Ferretería');
      INSERT INTO productos (id, categoria_id, nombre, clave_identidad) VALUES (1, 1, 'Artículo de prueba', 'articulo');
      INSERT INTO variantes (id, producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
        SELECT 1, 1, id, escala, 'MYA-0001', 'Arandela M8', 'arandela-m8' FROM unidades WHERE codigo = 'u';
      INSERT INTO presentaciones (id, variante_id, unidad_id, escala, codigo, nombre, factor)
        SELECT 1, id, unidad_id, escala, 'base', 'Unidad', 1 FROM variantes WHERE id = 1
        UNION ALL SELECT 2, id, unidad_id, escala, 'caja-12', 'Caja de doce', 12 FROM variantes WHERE id = 1;
      INSERT INTO proveedores (id, nombre, identificador_comercial) VALUES (1, 'Proveedor A', 'FICTICIO-A');
    `);
    await solicitud(1, 'compra');
    await sql.query(`INSERT INTO compras (id, sucursal_id, proveedor_id, usuario_id, solicitud_id, origen, recibida_en)
      VALUES (1, 1, 1, 1, 1, 'compra', UTC_TIMESTAMP(6))`);
    await sql.query(`INSERT INTO detalle_compra
      (id, compra_id, sucursal_id, variante_id, presentacion_id, escala, factor, cantidad_presentacion,
       cantidad_base, importe, costo_unitario_base) VALUES (1, 1, 1, 1, 2, 0, 12, 3, 36, 3600, 100)`);
    await sql.query(`INSERT INTO existencias (sucursal_id, variante_id, unidad_id, escala, saldo)
      SELECT 1, id, unidad_id, escala, 36 FROM variantes WHERE id = 1`);
    await sql.query(`INSERT INTO lotes (id, detalle_compra_id, sucursal_id, variante_id, escala, codigo, cantidad_inicial, saldo)
      VALUES (1, 1, 1, 1, 0, 'LOTE-1', 36, 36)`);
    await sql.query(`INSERT INTO movimientos_stock
      (id, lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad, saldo_anterior, saldo_posterior)
      VALUES (1, 1, 1, 1, 0, 1, 1, 'entrada', 36, 0, 36)`);
  });
  afterEach(async () => base?.administrador.rollback());

  async function solicitud(id: number, operacion: string, usuario = 1) {
    await sql.query(`INSERT INTO solicitudes_idempotentes (id, usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (?, ?, 1, ?, ?, ${huella})`, [id, usuario, operacion, `clave-${id}`]);
  }

  async function abrirCaja(solicitudId: number) {
    await solicitud(solicitudId, 'caja_abrir');
    await sql.query("INSERT INTO cajas (id, sucursal_id, codigo, nombre) VALUES (1, 1, 'CAJA-1', 'Caja mostrador')");
    await sql.query(`INSERT INTO sesiones_caja (id, caja_id, sucursal_id, abierta_por_id, solicitud_id, fondo_inicial)
      VALUES (1, 1, 1, 1, ?, 500)`, [solicitudId]);
  }

  async function registrarVenta() {
    await abrirCaja(3);
    await solicitud(2, 'venta');
    await sql.query(`INSERT INTO ventas
      (id, sucursal_id, sesion_caja_id, vendedor_id, solicitud_id, subtotal, descuento, descuento_tipo,
       descuento_valor, recargo, recargo_tipo, recargo_valor, total)
      VALUES (1, 1, 1, 1, 2, 2400, 200, 'fijo', 200, 120, 'porcentaje', 5, 2320)`);
    await sql.query(`INSERT INTO detalle_venta
      (id, venta_id, sucursal_id, variante_id, presentacion_id, escala, factor, cantidad_presentacion,
       cantidad_base, precio_unitario_base, importe_bruto, descuento, recargo, total)
      VALUES (1, 1, 1, 1, 2, 0, 12, 2, 24, 100, 2400, 200, 120, 2320)`);
    await sql.query(`INSERT INTO salida_lotes
      (id, detalle_venta_id, lote_id, sucursal_id, variante_id, escala, cantidad, costo_unitario_base)
      VALUES (1, 1, 1, 1, 1, 0, 24, 60)`);
    await sql.query(`INSERT INTO pagos (id, venta_id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe)
      VALUES (1, 1, 1, 1, 1, 'efectivo', 1500), (2, 1, 1, 1, 1, 'transferencia', 820)`);
    await sql.query(`INSERT INTO movimientos_caja
      (id, sucursal_id, sesion_caja_id, usuario_id, pago_id, tipo, medio, importe, origen)
      VALUES (1, 1, 1, 1, 1, 'ingreso', 'efectivo', 1500, 'venta'),
             (2, 1, 1, 1, 2, 'ingreso', 'transferencia', 820, 'venta')`);
  }

  async function registrarDevolucion() {
    await solicitud(4, 'devolucion');
    await sql.query(`INSERT INTO devoluciones
      (id, venta_id, sucursal_id, tipo, solicitante_id, autorizador_id, autorizada_en, ejecutor_id,
       solicitud_id, motivo, total)
      VALUES (1, 1, 1, 'devolucion_parcial', 2, 2, UTC_TIMESTAMP(6) - INTERVAL 1 SECOND, 1,
        4, 'Artículo defectuoso', 200)`);
    await sql.query(`INSERT INTO detalle_devolucion
      (id, devolucion_id, detalle_venta_id, sucursal_id, variante_id, escala, cantidad_base, importe)
      VALUES (1, 1, 1, 1, 1, 0, 2, 200)`);
    await sql.query(`INSERT INTO devolucion_lotes
      (id, detalle_devolucion_id, salida_lote_id, sucursal_id, variante_id, escala, cantidad, costo_unitario_base, destino)
      VALUES (1, 1, 1, 1, 1, 0, 2, 60, 'reingreso')`);
    await sql.query(`INSERT INTO reintegros
      (id, devolucion_id, venta_id, pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
      VALUES (1, 1, 1, 1, 1, 1, 1, 'efectivo', 200)`);
    await sql.query(`INSERT INTO movimientos_caja
      (id, sucursal_id, sesion_caja_id, usuario_id, reintegro_id, tipo, medio, importe, origen)
      VALUES (3, 1, 1, 1, 1, 'egreso', 'efectivo', 200, 'devolucion')`);
  }

  it('permite una sola sesión abierta por caja y conserva la sesión cerrada', async () => {
    await abrirCaja(3);
    await solicitud(4, 'caja_abrir');
    const abrir = `INSERT INTO sesiones_caja
      (caja_id, sucursal_id, abierta_por_id, solicitud_id, fondo_inicial) VALUES (1, 1, 1, ?, 100)`;
    await expect(sql.query(abrir, [4])).rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query('UPDATE sesiones_caja SET fondo_inicial = 900 WHERE id = 1')).rejects.toMatchObject({ errno: 1048 });
    await expect(sql.query('UPDATE sesiones_caja SET cerrada_en = UTC_TIMESTAMP(6) WHERE id = 1'))
      .rejects.toMatchObject({ errno: 4025 });
    await sql.query(`UPDATE sesiones_caja SET cerrada_por_id = 1, monto_declarado = 500, cerrada_en = UTC_TIMESTAMP(6)
      WHERE id = 1`);
    await expect(sql.query(`UPDATE sesiones_caja SET cerrada_por_id = NULL, monto_declarado = NULL, cerrada_en = NULL
      WHERE id = 1`)).rejects.toMatchObject({ errno: 1048 });
    await solicitud(5, 'caja_abrir');
    await sql.query(abrir, [5]);
    await solicitud(6, 'caja_abrir');
    await expect(sql.query(abrir, [6])).rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query('DELETE FROM sesiones_caja WHERE id = 1')).rejects.toMatchObject({ sqlState: '45000' });
    expect(await sql.query('SELECT id, cerrada_en FROM sesiones_caja ORDER BY id')).toHaveLength(2);
  });

  it('valida importes, contexto de sucursal y vínculos de pagos y movimientos de caja', async () => {
    await abrirCaja(3);
    await solicitud(2, 'venta');
    const venta = `INSERT INTO ventas
      (id, sucursal_id, sesion_caja_id, vendedor_id, solicitud_id, subtotal, descuento,
       descuento_tipo, descuento_valor, total)
      VALUES (?, ?, 1, 1, ?, ?, 200, 'fijo', 200, ?)`;
    await expect(sql.query(venta, [1, 1, 2, 2400, 2201])).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(`INSERT INTO ventas
      (id, sucursal_id, sesion_caja_id, vendedor_id, solicitud_id, subtotal, descuento, total)
      VALUES (1, 1, 1, 1, 2, 2400, 200, 2200)`)).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(venta, [2, 2, 2, 2400, 2200])).rejects.toMatchObject({ errno: 1452 });
    await sql.query(venta, [1, 1, 2, 2400, 2200]);
    await expect(sql.query(venta, [2, 1, 2, 2400, 2200])).rejects.toMatchObject({ errno: 1062 });
    await solicitud(8, 'venta');
    const conRecargo = `INSERT INTO ventas
      (id, sucursal_id, sesion_caja_id, vendedor_id, solicitud_id, subtotal, descuento,
       descuento_tipo, descuento_valor, recargo, recargo_tipo, recargo_valor, total)
      VALUES (3, 1, 1, 1, 8, 1000, 100, 'porcentaje', 10, ?, 'porcentaje', 5, ?)`;
    await expect(sql.query(conRecargo, [60, 950])).rejects.toMatchObject({ errno: 4025 });
    await sql.query(conRecargo, [50, 950]);
    const detalle = `INSERT INTO detalle_venta
      (venta_id, sucursal_id, variante_id, presentacion_id, escala, factor, cantidad_presentacion,
       cantidad_base, precio_unitario_base, importe_bruto, descuento, recargo, total)
      VALUES (1, 1, 1, 2, 0, 12, 2, 24, 100, ?, 200, 0, ?)`;
    await expect(sql.query(detalle, [2401, 2201])).rejects.toMatchObject({ errno: 4025 });
    await sql.query(detalle, [2400, 2200]);
    await expect(sql.query(`INSERT INTO pagos (venta_id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe)
      VALUES (1, 2, 1, 1, 'efectivo', 100)`)).rejects.toMatchObject({ errno: 1452 });
    await expect(sql.query(`INSERT INTO pagos (venta_id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe)
      VALUES (1, 1, 1, 1, 'efectivo', 0)`)).rejects.toMatchObject({ errno: 4025 });
    await sql.query(`INSERT INTO pagos (id, venta_id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe)
      VALUES (1, 1, 1, 1, 1, 'efectivo', 1500)`);
    const movimientoPago = `INSERT INTO movimientos_caja
      (sucursal_id, sesion_caja_id, usuario_id, pago_id, tipo, medio, importe, origen)
      VALUES (1, 1, 1, 1, 'ingreso', 'efectivo', ?, 'venta')`;
    await expect(sql.query(movimientoPago, [1499])).rejects.toMatchObject({ errno: 1452 });
    await sql.query(movimientoPago, [1500]);
    await expect(sql.query(movimientoPago, [1500])).rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query(`INSERT INTO movimientos_caja
      (sucursal_id, sesion_caja_id, usuario_id, tipo, medio, importe, origen)
      VALUES (1, 1, 1, 'ingreso', 'efectivo', 50, 'manual')`)).rejects.toMatchObject({ errno: 4025 });
    await solicitud(7, 'caja_movimiento');
    const manual = `INSERT INTO movimientos_caja
      (sucursal_id, sesion_caja_id, usuario_id, solicitud_id, tipo, medio, importe, origen, motivo)
      VALUES (1, 1, 1, ?, 'ingreso', 'efectivo', 50, 'manual', ?)`;
    await expect(sql.query(manual, [7, '   '])).rejects.toMatchObject({ errno: 4025 });
    await sql.query(manual, [7, 'Reposición de fondo']);
    await expect(sql.query(manual, [7, 'Repetición'])).rejects.toMatchObject({ errno: 1062 });
  });

  it('registra devoluciones trazables, impide duplicados y valida autorización y reintegros originales', async () => {
    await registrarVenta();
    await registrarDevolucion();
    await expect(sql.query(`INSERT INTO detalle_devolucion
      (devolucion_id, detalle_venta_id, sucursal_id, variante_id, escala, cantidad_base, importe)
      VALUES (1, 1, 1, 1, 0, 0, 0)`)).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(`INSERT INTO reintegros
      (devolucion_id, venta_id, pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
      VALUES (1, 1, 1, 1, 1, 1, 'efectivo', 0)`)).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(`INSERT INTO reintegros
      (devolucion_id, venta_id, pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
      VALUES (1, 1, 2, 1, 1, 1, 'efectivo', 50)`)).rejects.toMatchObject({ errno: 1452 });
    await expect(sql.query(`INSERT INTO reintegros
      (devolucion_id, venta_id, pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
      VALUES (1, 1, 1, 1, 1, 1, 'efectivo', 50)`)).rejects.toMatchObject({ errno: 1062 });
    await sql.query(`INSERT INTO reintegros
      (id, devolucion_id, venta_id, pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
      VALUES (2, 1, 1, 2, 1, 1, 1, 'transferencia', 50)`);
    await expect(sql.query(`INSERT INTO movimientos_caja
      (sucursal_id, sesion_caja_id, usuario_id, reintegro_id, tipo, medio, importe, origen)
      VALUES (1, 1, 1, 2, 'egreso', 'transferencia', 49, 'devolucion')`)).rejects.toMatchObject({ errno: 1452 });
    await expect(sql.query(`INSERT INTO movimientos_caja
      (sucursal_id, sesion_caja_id, usuario_id, reintegro_id, tipo, medio, importe, origen)
      VALUES (1, 1, 1, 1, 'egreso', 'efectivo', 200, 'devolucion')`)).rejects.toMatchObject({ errno: 1062 });
    await solicitud(20, 'devolucion');
    await expect(sql.query(`INSERT INTO devoluciones
      (venta_id, sucursal_id, tipo, solicitante_id, autorizador_id, autorizada_en, ejecutor_id,
       solicitud_id, motivo, total, registrada_en)
      VALUES (1, 1, 'devolucion_parcial', 2, 2, UTC_TIMESTAMP(6) + INTERVAL 1 SECOND, 1,
        20, 'Autorización futura', 10, UTC_TIMESTAMP(6))`)).rejects.toMatchObject({ errno: 4025 });
    await solicitud(5, 'devolucion');
    const anulacion = `INSERT INTO devoluciones
      (venta_id, sucursal_id, tipo, solicitante_id, autorizador_id, autorizada_en, ejecutor_id,
       solicitud_id, motivo, total)
      VALUES (1, 1, 'anulacion', 2, 2, UTC_TIMESTAMP(6) - INTERVAL 1 SECOND, 1, ?, 'Anulación autorizada', 2320)`;
    await sql.query(anulacion, [5]);
    await solicitud(6, 'devolucion');
    await expect(sql.query(anulacion, [6])).rejects.toMatchObject({ errno: 1062 });
  });

  it('amplía movimientos de stock a salida y reingreso vinculado sin habilitar combinaciones inválidas', async () => {
    await registrarVenta();
    await registrarDevolucion();
    await solicitud(11, 'inventario');
    await sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad, saldo_anterior, saldo_posterior)
      VALUES (1, 1, 1, 0, 1, 11, 'salida', -5, 36, 31)`);
    await solicitud(12, 'inventario');
    await sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad,
       saldo_anterior, saldo_posterior, devolucion_lote_id)
      VALUES (1, 1, 1, 0, 1, 12, 'reingreso', 2, 31, 33, 1)`);
    await solicitud(13, 'inventario');
    await expect(sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad,
       saldo_anterior, saldo_posterior, devolucion_lote_id)
      VALUES (1, 1, 1, 0, 1, 13, 'reingreso', 2, 33, 35, 1)`)).rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad, saldo_anterior, saldo_posterior)
      VALUES (1, 1, 1, 0, 1, 13, 'reingreso', 2, 33, 35)`)).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad,
       saldo_anterior, saldo_posterior, devolucion_lote_id)
      VALUES (1, 1, 1, 0, 1, 13, 'salida', -2, 33, 31, 1)`)).rejects.toMatchObject({ errno: 4025 });
    await solicitud(14, 'inventario');
    await expect(sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad, saldo_anterior, saldo_posterior)
      VALUES (1, 1, 1, 0, 1, 14, 'entrada', 1, 33, 34)`)).rejects.toMatchObject({ errno: 4025 });
  });

  it('exige motivo fuera de stock vendible e impide reingresar lotes no aptos', async () => {
    await registrarVenta();
    await solicitud(20, 'devolucion');
    await sql.query(`INSERT INTO devoluciones
      (id, venta_id, sucursal_id, tipo, solicitante_id, autorizador_id, autorizada_en, ejecutor_id,
       solicitud_id, motivo, total)
      VALUES (2, 1, 1, 'devolucion_parcial', 2, 2, UTC_TIMESTAMP(6) - INTERVAL 1 SECOND, 1,
        20, 'Mercadería dañada', 50)`);
    await sql.query(`INSERT INTO detalle_devolucion
      (id, devolucion_id, detalle_venta_id, sucursal_id, variante_id, escala, cantidad_base, importe)
      VALUES (2, 2, 1, 1, 1, 0, 1, 50)`);
    const cuarentena = `INSERT INTO devolucion_lotes
      (id, detalle_devolucion_id, salida_lote_id, sucursal_id, variante_id, escala,
       cantidad, costo_unitario_base, destino, motivo)
      VALUES (2, 2, 1, 1, 1, 0, 1, 60, 'cuarentena', ?)`;
    await expect(sql.query(cuarentena, [null])).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(cuarentena, ['   '])).rejects.toMatchObject({ errno: 4025 });
    await sql.query(cuarentena, ['Producto dañado']);
    await solicitud(21, 'inventario');
    await expect(sql.query(`INSERT INTO movimientos_stock
      (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo, cantidad,
       saldo_anterior, saldo_posterior, devolucion_lote_id)
      VALUES (1, 1, 1, 0, 1, 21, 'reingreso', 1, 36, 37, 2)`)).rejects.toMatchObject({ errno: 4025 });
  });

  it('registra arqueos por medio con diferencia justificada y bloquea cambiar de sucursal con caja abierta', async () => {
    await abrirCaja(3);
    const arqueo = `INSERT INTO arqueos_caja
      (id, sesion_caja_id, sucursal_id, medio, monto_esperado, monto_declarado, diferencia, motivo, registrado_por_id)
      VALUES (?, 1, 1, ?, ?, ?, ?, ?, 1)`;
    await sql.query(arqueo, [1, 'efectivo', 500, 450, -50, 'Faltante de cambio']);
    await expect(sql.query(arqueo, [4, 'efectivo', 500, 450, -50, 'Repetición']))
      .rejects.toMatchObject({ errno: 1062 });
    await sql.query(arqueo, [2, 'transferencia', 0, 0, 0, null]);
    await expect(sql.query(arqueo, [3, 'tarjeta', 100, 80, -20, null]))
      .rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(arqueo, [3, 'tarjeta', 100, 80, -10, 'Cálculo incorrecto']))
      .rejects.toMatchObject({ errno: 4025 });
    await sql.query(arqueo, [3, 'tarjeta', 100, 80, -20, 'Comisión bancaria']);
    await sql.query(`INSERT INTO usuario_sucursales (usuario_id, sucursal_id)
      VALUES (1, 1), (1, 2)`);
    await sql.query(`INSERT INTO sesiones (id, usuario_id, sucursal_activa_id, token_hash, expira_en)
      VALUES (1, 1, 1, UNHEX(REPEAT('11', 32)), UTC_TIMESTAMP(6) + INTERVAL 1 HOUR)`);
    await expect(sql.query('UPDATE sesiones SET sucursal_activa_id = 2 WHERE id = 1'))
      .rejects.toMatchObject({ errno: 1048 });
    await sql.query(`UPDATE sesiones_caja SET cerrada_por_id = 1, monto_declarado = 500, cerrada_en = UTC_TIMESTAMP(6)
      WHERE id = 1`);
    await sql.query('UPDATE sesiones SET sucursal_activa_id = 2 WHERE id = 1');
    const [sesion] = await sql.query<{ sucursal_activa_id: bigint }[]>(
      'SELECT sucursal_activa_id FROM sesiones WHERE id = 1');
    expect(Number(sesion.sucursal_activa_id)).toBe(2);
  });

  it('conserva inmutables las ventas, devoluciones, arqueos y sus movimientos asociados', async () => {
    await registrarVenta();
    await registrarDevolucion();
    await sql.query(`INSERT INTO arqueos_caja
      (id, sesion_caja_id, sucursal_id, medio, monto_esperado, monto_declarado, diferencia, registrado_por_id)
      VALUES (1, 1, 1, 'efectivo', 500, 500, 0, 1)`);
    const historicas = [
      'ventas', 'detalle_venta', 'salida_lotes', 'pagos', 'devoluciones',
      'detalle_devolucion', 'devolucion_lotes', 'reintegros', 'movimientos_caja', 'arqueos_caja',
    ];
    for (const tabla of historicas) {
      await expect(sql.query(`UPDATE ${tabla} SET id = id`)).rejects.toMatchObject({ sqlState: '45000' });
      await expect(sql.query(`DELETE FROM ${tabla}`)).rejects.toMatchObject({ sqlState: '45000' });
    }
  });
});
