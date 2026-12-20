import { createConnection, type Connection } from 'mariadb';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarMariaDbDePruebas } from '../modulos/acceso/mariadb-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const huella = "UNHEX(REPEAT('ab', 32))";
const compra = `INSERT INTO compras (id, sucursal_id, proveedor_id, usuario_id, solicitud_id, origen, recibida_en)
  VALUES (?, ?, ?, ?, ?, 'compra', UTC_TIMESTAMP(6))`;
const detalle = `INSERT INTO detalle_compra
  (id, compra_id, sucursal_id, variante_id, presentacion_id, escala, factor, cantidad_presentacion,
   cantidad_base, importe, costo_unitario_base) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

describe.runIf(Boolean(binarios))('integridad de inventario en MariaDB aislada', () => {
  let base: Awaited<ReturnType<typeof iniciarMariaDbDePruebas>>;

  beforeAll(async () => {
    base = await iniciarMariaDbDePruebas(binarios!);
    await base.administrador.query("GRANT INSERT ON ferreteria_mya.claves_escaneo TO 'acceso_pruebas'@'127.0.0.1'");
  }, 55_000);
  afterAll(async () => base?.cerrar());

  beforeEach(async () => {
    const sql = base.administrador;
    await sql.beginTransaction();
    await sql.query(`
      INSERT INTO sucursales (id, codigo, nombre) VALUES (1, 'CENTRO', 'Centro'), (2, 'NORTE', 'Norte');
      INSERT INTO usuarios (id, perfil_id, nombre_usuario, nombre, contrasena_hash)
        SELECT 1, id, 'deposito-local', 'Cuenta de prueba', 'huella-ficticia' FROM perfiles WHERE codigo = 'deposito';
      INSERT INTO categorias (id, nombre) VALUES (1, 'Ferretería');
      INSERT INTO productos (id, categoria_id, nombre, clave_identidad) VALUES (1, 1, 'Artículo de prueba', 'articulo');
      INSERT INTO variantes (id, producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
        SELECT 1, 1, id, escala, 'MYA-0001', 'Arandela M8', 'arandela-m8' FROM unidades WHERE codigo = 'u'
        UNION ALL SELECT 2, 1, id, escala, 'MYA-0002', 'Material a granel', 'material' FROM unidades WHERE codigo = 'kg'
        UNION ALL SELECT 3, 1, id, escala, 'MYA-0003', 'Cable', 'cable' FROM unidades WHERE codigo = 'm';
      INSERT INTO presentaciones (id, variante_id, unidad_id, escala, codigo, nombre, factor)
        SELECT 1, id, unidad_id, escala, 'base', 'Unidad', 1 FROM variantes WHERE id = 1
        UNION ALL SELECT 2, id, unidad_id, escala, 'caja-12', 'Caja de doce', 12 FROM variantes WHERE id = 1
        UNION ALL SELECT 3, id, unidad_id, escala, 'g', 'Gramos', 0.001 FROM variantes WHERE id = 2
        UNION ALL SELECT 4, id, unidad_id, escala, 'cm', 'Centímetros', 0.01 FROM variantes WHERE id = 3;
      INSERT INTO proveedores (id, nombre, identificador_comercial)
        VALUES (1, 'Proveedor A', 'FICTICIO-A'), (2, 'Proveedor B', NULL);
    `);
  });
  afterEach(async () => base?.administrador.rollback());

  function solicitud(id: number, sucursal: number, operacion: 'compra' | 'ajuste') {
    return base.administrador.query(`INSERT INTO solicitudes_idempotentes (id, usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (?, 1, ?, ?, ?, ${huella})`, [id, sucursal, operacion, 'solicitud-' + id]);
  }

  async function ingresarLote() {
    const sql = base.administrador;
    await solicitud(1, 1, 'compra');
    await sql.query(compra, [1, 1, 1, 1, 1]);
    await sql.query(detalle, [1, 1, 1, 1, 2, 0, '12', '3', '36', '3600', '100']);
    await sql.query(`
      INSERT INTO existencias (sucursal_id, variante_id, unidad_id, escala, saldo, minimo)
      SELECT suc.id, v.id, v.unidad_id, v.escala, IF(suc.id = 1, 36, 0), 6 FROM sucursales AS suc
        CROSS JOIN variantes AS v WHERE v.id = 1;
      INSERT INTO lotes (id, detalle_compra_id, sucursal_id, variante_id, escala, codigo, ubicacion, cantidad_inicial, saldo)
        VALUES (1, 1, 1, 1, 0, 'LOTE-M8', 'Contenedor A', 36, 36);
      INSERT INTO movimientos_stock (id, lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo,
        cantidad, saldo_anterior, saldo_posterior) VALUES (1, 1, 1, 1, 0, 1, 1, 'entrada', 36, 0, 36);
    `);
  }

  it('retiene los códigos dados de baja y rechaza una asociación ambigua entre ámbitos', async () => {
    const sql = base.administrador;
    await sql.query("INSERT INTO claves_escaneo VALUES ('00012345678905', 'global'), ('0042', 'proveedor')");
    const asociar = `INSERT INTO codigos_producto
      (id, presentacion_id, proveedor_id, ambito, tipo, valor_original, valor_normalizado) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    await sql.query(asociar, [1, 2, null, 'global', 'gtin', '012345678905', '00012345678905']);
    await sql.query(asociar, [2, 1, 1, 'proveedor', 'proveedor', '0042', '0042']);
    await sql.query(asociar, [3, 2, 2, 'proveedor', 'proveedor', '0042', '0042']);
    const [presentacion] = await sql.query<{ factor: string }[]>(`SELECT p.factor FROM codigos_producto AS c
      JOIN presentaciones AS p ON p.id = c.presentacion_id WHERE c.valor_normalizado = '0042' AND c.proveedor_id = 2`);
    expect(presentacion.factor).toBe('12.0000');
    await expect(sql.query(asociar, [4, 1, 1, 'proveedor', 'proveedor', '00012345678905', '00012345678905']))
      .rejects.toMatchObject({ errno: 1452 });
    await sql.query('UPDATE codigos_producto SET activo = 0 WHERE id = 1');
    await expect(sql.query(asociar, [4, 1, null, 'global', 'gtin', '012345678905', '00012345678905']))
      .rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query('UPDATE codigos_producto SET presentacion_id = 1 WHERE id = 1')).rejects.toMatchObject({ errno: 1048 });
    await expect(sql.query("UPDATE variantes SET codigo_interno = 'MYA-0004' WHERE id = 1")).rejects.toMatchObject({ errno: 1048 });
    await expect(sql.query("INSERT INTO claves_escaneo VALUES ('MYA-0001', 'global')")).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query("INSERT INTO productos (categoria_id, nombre, clave_identidad) VALUES (1, 'Duplicado', 'articulo')"))
      .rejects.toMatchObject({ errno: 1062 });
  });

  it('admite un solo alta concurrente de la misma clave de escaneo', async () => {
    const config = base.configuracion.baseDatos!;
    const opciones = {
      host: config.host, port: config.puerto, user: config.usuario, password: config.contrasena, database: 'ferreteria_mya',
    };
    const conexiones: Connection[] = [];
    try {
      conexiones.push(await createConnection(opciones));
      conexiones.push(await createConnection(opciones));
      const resultados = await Promise.allSettled(conexiones.map(conexion =>
        conexion.query("INSERT INTO claves_escaneo VALUES ('codigo-concurrente', 'global')")));
      expect(resultados.filter(resultado => resultado.status === 'fulfilled')).toHaveLength(1);
      expect(resultados.find(resultado => resultado.status === 'rejected')).toMatchObject({ reason: { errno: 1062 } });
    } finally {
      await Promise.all(conexiones.map(conexion => conexion.end()));
    }
  });

  it('verifica recuento inicial pendiente, conversión exacta, costo y vínculos por sucursal', async () => {
    const sql = base.administrador;
    const contar = `INSERT INTO conteos_iniciales
      (id, sucursal_id, usuario_id, variante_id, presentacion_id, escala, factor, cantidad_presentacion, cantidad_base)
      VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)`;
    await sql.query(contar, [1, 1, 2, 3, 4, '0.001', '750', '0.7500']);
    await sql.query(contar, [2, 1, 3, 4, 4, '0.01', '125', '1.25']);
    await expect(sql.query(contar, [3, 1, 1, 1, 0, '1', '1.5', '1.5'])).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(contar, [3, 1, 2, 3, 4, '0.001', '0.05', '0.0001'])).rejects.toMatchObject({ errno: 4025 });
    expect(await sql.query('SELECT 1 FROM existencias')).toHaveLength(0);
    expect(await sql.query('SELECT 1 FROM lotes')).toHaveLength(0);
    await solicitud(1, 1, 'compra');
    await expect(sql.query(compra, [1, 2, 1, 1, 1])).rejects.toMatchObject({ errno: 1452 });
    await sql.query(compra, [1, 1, 1, 1, 1]);
    await expect(sql.query(compra, [2, 1, 1, 1, 1])).rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query(detalle, [1, 1, 1, 1, 2, 0, '12', '1', '12', '1000', '83.33']))
      .rejects.toMatchObject({ errno: 4025 });
    await sql.query(detalle, [1, 1, 1, 1, 2, 0, '12', '1', '12', '1000', '83.3333']);
    await expect(sql.query('UPDATE detalle_compra SET importe = 1 WHERE id = 1')).rejects.toMatchObject({ sqlState: '45000' });
    await expect(sql.query("UPDATE variantes SET unidad_id = (SELECT id FROM unidades WHERE codigo = 'm') WHERE id = 2"))
      .rejects.toMatchObject({ errno: 1451 });
    await expect(sql.query('UPDATE presentaciones SET factor = 24 WHERE id = 2')).rejects.toMatchObject({ errno: 1451 });
    await expect(sql.query('UPDATE conteos_iniciales SET detalle_compra_id = 1, conciliado_en = UTC_TIMESTAMP(6) WHERE id = 1'))
      .rejects.toMatchObject({ errno: 1452 });
    await solicitud(2, 1, 'compra');
    await sql.query(compra.replace("'compra'", "'carga_inicial'"), [2, 1, 1, 1, 2]);
    await sql.query(detalle, [2, 2, 1, 2, 3, 4, '0.001', '750', '0.7500', '90.00', '120.0000']);
    await sql.query(`
      UPDATE conteos_iniciales SET proveedor_id = 1, importe = 90, detalle_compra_id = 2, conciliado_en = UTC_TIMESTAMP(6)
        WHERE id = 1 AND detalle_compra_id IS NULL;
      INSERT INTO existencias (sucursal_id, variante_id, unidad_id, escala, saldo)
        SELECT 1, id, unidad_id, escala, 0.7500 FROM variantes WHERE id = 2;
      INSERT INTO lotes (id, detalle_compra_id, sucursal_id, variante_id, escala, codigo, cantidad_inicial, saldo)
        VALUES (2, 2, 1, 2, 4, 'LOTE-INICIAL', 0.7500, 0.7500);
      INSERT INTO movimientos_stock (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id, tipo,
        cantidad, saldo_anterior, saldo_posterior) VALUES (2, 1, 2, 4, 1, 2, 'entrada', 0.7500, 0, 0.7500);
    `);
    expect(await sql.query(`SELECT c.cantidad_base, e.saldo FROM conteos_iniciales AS c
      JOIN existencias AS e ON e.sucursal_id = c.sucursal_id AND e.variante_id = c.variante_id
      WHERE c.detalle_compra_id = 2`)).toEqual([{ cantidad_base: '0.7500', saldo: '0.7500' }]);
    expect(await sql.query('SELECT id FROM conteos_iniciales WHERE conciliado_en IS NULL')).toEqual([{ id: 2n }]);
  });

  it('mantiene saldos por lote y sede y permite revertir una escritura intermedia', async () => {
    const sql = base.administrador;
    await ingresarLote();
    await expect(sql.query('UPDATE existencias SET saldo = -1 WHERE sucursal_id = 1')).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query('UPDATE lotes SET saldo = -1 WHERE id = 1')).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query("UPDATE lotes SET codigo = 'LOTE-OTRO' WHERE id = 1")).rejects.toMatchObject({ errno: 1048 });
    await expect(sql.query('DELETE FROM movimientos_stock WHERE id = 1')).rejects.toMatchObject({ sqlState: '45000' });

    await solicitud(2, 1, 'ajuste');
    await sql.query('SAVEPOINT antes_ajuste');
    await sql.query('UPDATE lotes SET saldo = saldo - 1 WHERE id = 1');
    await sql.query('UPDATE existencias SET saldo = saldo - 1 WHERE sucursal_id = 1 AND variante_id = 1');
    const ajustar = `INSERT INTO movimientos_stock (lote_id, sucursal_id, variante_id, escala, usuario_id, solicitud_id,
      tipo, cantidad, saldo_anterior, saldo_posterior, motivo) VALUES (1, 1, 1, 0, 1, 2, 'ajuste', -1, 36, 35, ?)`;
    await expect(sql.query(ajustar, [null])).rejects.toMatchObject({ errno: 4025 });
    await sql.query('ROLLBACK TO SAVEPOINT antes_ajuste');
    expect(await sql.query('SELECT saldo FROM existencias ORDER BY sucursal_id'))
      .toEqual([{ saldo: '36.0000' }, { saldo: '0.0000' }]);
    expect(await sql.query('SELECT saldo FROM lotes')).toEqual([{ saldo: '36.0000' }]);
    await sql.query('UPDATE lotes SET saldo = 35 WHERE id = 1');
    await sql.query('UPDATE existencias SET saldo = 35 WHERE sucursal_id = 1 AND variante_id = 1');
    await sql.query(ajustar, ['Recuento del contenedor']);
    await expect(sql.query(ajustar, ['Reintento'])).rejects.toMatchObject({ errno: 1062 });
    expect(await sql.query('SELECT saldo_posterior FROM movimientos_stock ORDER BY id'))
      .toEqual([{ saldo_posterior: '36.0000' }, { saldo_posterior: '35.0000' }]);
  });

  it('protege versiones de precios y metadatos de adjuntos privados', async () => {
    const sql = base.administrador;
    await ingresarLote();
    await sql.query('INSERT INTO precios (variante_id, precio, margen_objetivo) VALUES (1, 1500, 25)');
    await sql.query('INSERT INTO precios_sucursal (sucursal_id, variante_id, precio) VALUES (2, 1, 1600)');
    await sql.query('UPDATE precios SET precio = 1650, version = 2 WHERE variante_id = 1 AND version = 1');
    expect((await sql.query('UPDATE precios SET precio = 1700, version = 2 WHERE variante_id = 1 AND version = 1')).affectedRows).toBe(0);
    const registrar = 'INSERT INTO historial_precios (variante_id, usuario_id, version, precio_anterior, precio_nuevo) VALUES (1, 1, 2, 1500, 1650)';
    await sql.query(registrar);
    await expect(sql.query(registrar)).rejects.toMatchObject({ errno: 1062 });
    await expect(sql.query('UPDATE historial_precios SET precio_nuevo = 1')).rejects.toMatchObject({ sqlState: '45000' });
    const efectivos = await sql.query(`SELECT COALESCE(es.precio, g.precio) AS precio FROM sucursales AS s
      CROSS JOIN precios AS g LEFT JOIN precios_sucursal AS es ON es.sucursal_id = s.id AND es.variante_id = g.variante_id
      ORDER BY s.id`);
    expect(efectivos).toEqual([{ precio: '1650.0000' }, { precio: '1600.0000' }]);
    const adjuntar = `INSERT INTO adjuntos_compra (compra_id, usuario_id, clave_almacenamiento, formato, bytes, huella)
      VALUES (1, 1, ?, 'webp', ?, ${huella})`;
    await expect(sql.query(adjuntar, ['../publico', 1000])).rejects.toMatchObject({ errno: 4025 });
    await expect(sql.query(adjuntar, ['imagen-ficticia', 10485761])).rejects.toMatchObject({ errno: 4025 });
    await sql.query(adjuntar, ['imagen-ficticia', 10485760]);
  });
});
