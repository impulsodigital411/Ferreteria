import { expect, test as base, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearHashContrasena } from '../../servidor/src/modulos/acceso/contrasenas.js';
import { contrasenaFicticia, iniciarAdministracionDePruebas } from '../../servidor/src/modulos/usuarios/administracion-pruebas.js';

type Entorno = Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
const capturas = fileURLToPath(new URL('../../../documentacion/sistema/capturas/', import.meta.url));
const test = base.extend<object, { entorno: Entorno }>({
  entorno: [async ({}, usar) => {
    const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
    if (!binarios) throw new Error('Definí FERRETERIA_PRUEBAS_MARIADB_BIN para ejecutar contra MariaDB aislada.');
    const entorno = await iniciarAdministracionDePruebas(binarios);
    try {
      const [version] = await entorno.db.query<{ version: string }[]>('SELECT VERSION() AS version');
      expect(version.version).toMatch(/^10\.4\./);
      const historial = await entorno.db.query<{ nombre: string }[]>('SELECT nombre FROM _migraciones ORDER BY id');
      expect(historial.map(fila => fila.nombre)).toEqual([
        '003_crear_base_operativa.sql', '004_cargar_perfiles_y_permisos.sql', '005_habilitar_administracion.sql',
        '006_crear_inventario.sql', '007_crear_ventas_y_caja.sql',
      ]);
      await entorno.db.query("UPDATE usuarios SET nombre = 'Marina Sosa' WHERE id = 1");
      await entorno.db.query("UPDATE usuarios SET nombre = 'Pablo Rivas' WHERE id = 2");
      await entorno.db.query("UPDATE usuarios SET nombre = 'Lucía Torres' WHERE id = 3");
      await entorno.db.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (1,2), (3,2)');
      const huella = await crearHashContrasena(contrasenaFicticia);
      for (const [usuario, nombre, perfil, activo] of [
        ['mateo.gil', 'Mateo Gil', 'encargado', 1], ['valentina.vera', 'Valentina Vera', 'deposito', 1],
        ['nicolas.ruiz', 'Nicolás Ruiz', 'vendedor', 1], ['sofia.lopez', 'Sofía López', 'vendedor', 0],
        ['andres.molina', 'Andrés Molina', 'deposito', 1], ['celeste.diaz', 'Celeste Díaz', 'encargado', 1],
        ['bruno.paz', 'Bruno Paz', 'vendedor', 1], ['martin.silva', 'Martín Silva', 'vendedor', 1],
      ]) {
        await entorno.db.query(`INSERT INTO usuarios (nombre_usuario, nombre, perfil_id, contrasena_hash, activo)
          SELECT ?, ?, id, ?, ? FROM perfiles WHERE codigo = ?`, [usuario, nombre, huella, activo, perfil]);
      }
      await entorno.db.query(`INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
        SELECT 3, id, 'conceder' FROM permisos WHERE (modulo = 'sucursales' AND accion = 'administrar')
          OR (modulo = 'configuraciones' AND accion = 'editar')`);
      await entorno.api.listen({ host: '127.0.0.1', port: 3001 });
      await usar(entorno);
    } finally {
      await entorno.cerrar();
    }
  }, { scope: 'worker', timeout: 45_000 }],
});

async function ingresar(page: Page, usuario: string, sede?: string, destino = 'Usuarios') {
  await page.goto('/');
  await page.getByLabel('Usuario', { exact: true }).fill(usuario);
  await page.getByLabel('Contraseña', { exact: true }).fill(contrasenaFicticia);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  if (sede) {
    await expect(page.getByRole('heading', { name: 'Elegí una sucursal' })).toBeVisible();
    await page.getByLabel('Sucursal', { exact: true }).selectOption(sede);
    await page.getByRole('button', { name: 'Ingresar a la sucursal' }).click();
  }
  await expect(page.getByRole('heading', { name: destino, exact: true })).toBeVisible();
}

async function crearUsuarioDePrueba(entorno: Entorno, datos: {
  nombreUsuario: string; nombre: string; perfil: string; sucursales: string[]; permisos?: string[];
}) {
  const huella = await crearHashContrasena(contrasenaFicticia);
  const alta = await entorno.db.query<{ insertId: bigint }>(`INSERT INTO usuarios (nombre_usuario, nombre, perfil_id, contrasena_hash, activo)
    SELECT ?, ?, id, ?, 1 FROM perfiles WHERE codigo = ?`, [datos.nombreUsuario, datos.nombre, huella, datos.perfil]);
  const usuarioId = String(alta.insertId);
  for (const sucursalId of datos.sucursales) {
    await entorno.db.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (CAST(? AS UNSIGNED), ?)',
      [usuarioId, sucursalId]);
  }
  for (const permiso of datos.permisos ?? []) await asignarPermisoUsuario(entorno, usuarioId, permiso, 'conceder');
  return usuarioId;
}

async function asignarPermisoUsuario(entorno: Entorno, usuarioId: string, permiso: string, efecto: 'conceder' | 'denegar') {
  const [modulo, accion] = permiso.split('.');
  await entorno.db.query(`INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
    SELECT CAST(? AS UNSIGNED), id, ? FROM permisos WHERE modulo = ? AND accion = ?
    ON DUPLICATE KEY UPDATE efecto = VALUES(efecto)`, [usuarioId, efecto, modulo, accion]);
}

async function sembrarCompraConAdjunto(entorno: Entorno, baseId: number) {
  await entorno.db.query('INSERT INTO categorias (id, nombre) VALUES (?, ?)', [baseId, 'Categoría capacidades ' + baseId]);
  await entorno.db.query('INSERT INTO productos (id, categoria_id, nombre, clave_identidad) VALUES (?, ?, ?, ?)',
    [baseId, baseId, 'Producto capacidades ' + baseId, 'producto-capacidades-' + baseId]);
  await entorno.db.query(`INSERT INTO variantes (id, producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
    SELECT ?, ?, id, escala, ?, ?, ? FROM unidades WHERE codigo = 'u'`,
  [baseId, baseId, 'MYA-CAP' + baseId, 'Variante capacidades ' + baseId, 'producto-capacidades-' + baseId]);
  await entorno.db.query(`INSERT INTO presentaciones (id, variante_id, unidad_id, escala, codigo, nombre, factor)
    SELECT ?, ?, unidad_id, escala, 'base', 'Unidad', 1 FROM variantes WHERE id = ?`, [baseId, baseId, baseId]);
  const proveedorNombre = 'Proveedor capacidades ' + baseId;
  const referencia = 'Compra capacidades ' + baseId;
  await entorno.db.query('INSERT INTO proveedores (id, nombre, identificador_comercial, contacto) VALUES (?, ?, ?, ?)',
    [baseId, proveedorNombre, 'CAP-' + baseId, 'compras-' + baseId + '@proveedor.test']);
  const admin = await iniciarSesionDePrueba(entorno, 'admin-centro', '1', '127.0.1.200');
  const alta = await entorno.pedir('POST', '/compras', admin, {
    proveedorId: String(baseId), referencia, recibidaEn: '2026-12-20', claveIdempotencia: `compra-${randomUUID()}`,
    detalles: [{ varianteId: String(baseId), presentacionId: String(baseId), cantidad: '2', importe: '987.65' }],
  });
  expect(alta.statusCode).toBe(201);
  const compraId = String(alta.json().id);
  const adjunto = await entorno.api.inject({
    method: 'POST', url: `/api/v1/compras/${compraId}/adjuntos`,
    headers: { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1', cookie: admin, 'content-type': 'image/png' },
    payload: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
  });
  expect(adjunto.statusCode).toBe(201);
  return { proveedorNombre, varianteNombre: 'Variante capacidades ' + baseId, referencia, compraId };
}

async function iniciarSesionDePrueba(entorno: Entorno, nombreUsuario: string, sucursalId: string, ip: string) {
  const respuesta = await entorno.api.inject({
    method: 'POST', url: '/api/v1/acceso/login', remoteAddress: ip,
    headers: { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' },
    payload: { nombreUsuario, contrasena: contrasenaFicticia, sucursalId },
  });
  expect(respuesta.statusCode).toBe(200);
  const cookie = respuesta.headers['set-cookie'];
  if (typeof cookie !== 'string') throw new Error('No se pudo iniciar la sesión ficticia');
  return cookie.split(';', 1)[0];
}

async function abrirConSesion(page: Page, entorno: Entorno, nombreUsuario: string, sucursalId: string, hash: string, ip: string) {
  const cookie = await iniciarSesionDePrueba(entorno, nombreUsuario, sucursalId, ip);
  await page.context().addCookies([{
    name: 'ferreteria_sesion', value: cookie.slice(cookie.indexOf('=') + 1),
    domain: '127.0.0.1', path: '/api/v1', httpOnly: true, sameSite: 'Strict',
  }]);
  await page.goto('/#' + hash);
}

test('ingreso, persistencia y administración de usuarios en escritorio', async ({ page, entorno }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  const invalidas = await entorno.pedir('POST', '/acceso/login', undefined, { nombreUsuario: 'admin-centro', contrasena: 'incorrecta' });
  expect(invalidas.statusCode).toBe(401);
  expect(invalidas.json()).not.toHaveProperty('sucursales');
  await ingresar(page, 'admin-centro', '1');
  await expect(page.getByRole('button', { name: 'Cambiar sucursal activa: Centro' })).toBeVisible();
  await expect(page.getByText('1–10 de 11 registros')).toBeVisible();
  await page.screenshot({ path: resolve(capturas, 'administracion-escritorio.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page.getByText('Martín Silva')).toBeVisible();
  await page.getByRole('button', { name: 'Plegar menú' }).click();
  await expect(page.getByRole('button', { name: 'Expandir menú' })).toBeVisible();
  await page.getByRole('button', { name: 'Expandir menú' }).click();
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const alta = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await alta.getByLabel('Nombre completo').fill('Julia Peralta');
  await alta.getByLabel('Nombre de usuario').fill('julia.peralta');
  await alta.getByLabel('Perfil', { exact: true }).selectOption({ label: 'Vendedor' });
  await alta.getByLabel('Contraseña', { exact: true }).fill(contrasenaFicticia);
  await alta.getByRole('button', { name: 'Crear usuario' }).click();
  await expect(alta).toBeHidden();
  await page.getByRole('searchbox', { name: 'Buscar usuarios' }).fill('Julia Peralta');
  await page.getByRole('button', { name: 'Editar a Julia Peralta' }).click();
  const editar = page.getByRole('dialog', { name: 'Editar usuario' });
  await editar.getByLabel('Nombre completo').fill('Julia Pereyra');
  await editar.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editar).toBeHidden();
  await page.getByRole('searchbox', { name: 'Buscar usuarios' }).fill('Julia Pereyra');
  await page.getByRole('button', { name: 'Desactivar a Julia Pereyra' }).click();
  await page.getByRole('dialog', { name: 'Desactivar usuario' }).getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Julia Pereyra' })).toContainText('Inactivo');
  await page.getByRole('button', { name: 'Reactivar a Julia Pereyra' }).click();
  await page.getByRole('dialog', { name: 'Reactivar usuario' }).getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('button', { name: 'Desactivar a Julia Pereyra' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Usuarios', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  const cookies = await page.context().cookies('http://127.0.0.1:3001/api/v1');
  expect(cookies.find(cookie => cookie.name === 'ferreteria_sesion')).toMatchObject({ httpOnly: true, sameSite: 'Strict' });
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
});

test('perfiles personalizados y permisos explícitos de perfil y usuario', async ({ page, entorno }) => {
  await ingresar(page, 'admin-norte');
  await page.getByRole('link', { name: 'Perfiles', exact: true }).click();
  await page.getByRole('button', { name: 'Nuevo perfil' }).click();
  const alta = page.getByRole('dialog', { name: 'Nuevo perfil' });
  await alta.getByLabel('Nombre del perfil').fill('Soporte operativo');
  await alta.getByLabel('Código').fill('soporte-operativo');
  await alta.getByRole('button', { name: 'Crear perfil' }).click();
  await page.getByRole('button', { name: 'Editar perfil Soporte operativo' }).click();
  const editar = page.getByRole('dialog', { name: 'Editar perfil' });
  await editar.getByLabel('Descripción').fill('Responsable de configuración de sede.');
  await editar.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.getByRole('button', { name: 'Permisos del perfil Soporte operativo' }).click();
  const reglas = page.getByRole('dialog', { name: 'Permisos explícitos' });
  const regla = reglas.getByRole('listitem').filter({ has: page.getByRole('combobox', { name: 'configuraciones.editar', exact: true }) });
  await regla.getByLabel('configuraciones.editar', { exact: true }).selectOption('conceder');
  await regla.getByRole('button', { name: 'Guardar' }).click();
  await expect(regla.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  const [perfil] = await entorno.db.query<{ efecto: string }[]>(`SELECT pp.efecto FROM perfil_permisos AS pp
    JOIN perfiles AS p ON p.id = pp.perfil_id JOIN permisos AS c ON c.id = pp.permiso_id
    WHERE p.codigo = 'soporte-operativo' AND c.modulo = 'configuraciones' AND c.accion = 'editar'`);
  expect(perfil?.efecto).toBe('conceder');
  await reglas.getByRole('button', { name: 'Cerrar ventana' }).click();
  await page.getByRole('button', { name: 'Desactivar perfil Soporte operativo' }).click();
  await page.getByRole('dialog', { name: 'Desactivar perfil' }).getByRole('button', { name: 'Desactivar' }).click();
  await page.getByRole('button', { name: 'Reactivar perfil Soporte operativo' }).click();
  await page.getByRole('dialog', { name: 'Reactivar perfil' }).getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('button', { name: 'Desactivar perfil Soporte operativo' })).toBeVisible();
  await page.getByRole('link', { name: 'Usuarios', exact: true }).click();
  await page.getByRole('button', { name: 'Permisos de Lucía Torres' }).click();
  const individual = reglas.getByRole('listitem').filter({ has: page.getByRole('combobox', { name: 'inventario.consultar', exact: true }) });
  await individual.getByLabel('inventario.consultar', { exact: true }).selectOption('denegar');
  await individual.getByRole('button', { name: 'Guardar' }).click();
  await expect(individual.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  const [usuario] = await entorno.db.query<{ efecto: string }[]>(`SELECT up.efecto FROM usuario_permisos AS up
    JOIN permisos AS p ON p.id = up.permiso_id WHERE up.usuario_id = 3 AND p.modulo = 'inventario' AND p.accion = 'consultar'`);
  expect(usuario?.efecto).toBe('denegar');
});

test('alta y edición de sucursales, asignación y revocación', async ({ page, entorno }) => {
  await ingresar(page, 'admin-norte');
  await page.getByRole('link', { name: 'Sucursales', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva sucursal' }).click();
  const alta = page.getByRole('dialog', { name: 'Nueva sucursal', exact: true });
  await alta.getByLabel('Nombre de la sucursal').fill('Mostrador Este');
  await alta.getByLabel('Código').fill('ESTE');
  await alta.getByRole('button', { name: 'Crear sucursal' }).click();
  await page.getByRole('button', { name: 'Editar sucursal Mostrador Este' }).click();
  const editar = page.getByRole('dialog', { name: 'Editar sucursal' });
  await editar.getByLabel('Nombre de la sucursal').fill('Sucursal Este');
  await editar.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.getByRole('button', { name: 'Asignaciones de Sucursal Este' }).click();
  const asignaciones = page.getByRole('dialog', { name: 'Asignaciones de sucursal' });
  await asignaciones.getByLabel('Usuario para asignar').selectOption({ label: 'Lucía Torres (operador)' });
  await asignaciones.getByRole('button', { name: 'Asignar', exact: true }).click();
  await expect(asignaciones.getByRole('row').filter({ hasText: 'operador' })).toContainText('Activo');
  await asignaciones.getByRole('button', { name: 'Revocar asignación de operador' }).click();
  await page.getByRole('dialog', { name: 'Revocar asignación' }).getByRole('button', { name: 'Revocar' }).click();
  await expect(asignaciones.getByRole('row').filter({ hasText: 'operador' })).toContainText('Inactivo');
  await asignaciones.getByRole('button', { name: 'Cerrar ventana' }).click();
  await page.getByRole('button', { name: 'Desactivar sucursal Sucursal Este' }).click();
  await page.getByRole('dialog', { name: 'Desactivar sucursal' }).getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('button', { name: 'Reactivar sucursal Sucursal Este' })).toBeVisible();
});

test('configuración general y local con conflicto de versiones real', async ({ page, entorno }) => {
  await ingresar(page, 'admin-norte');
  await page.getByRole('link', { name: 'Configuración', exact: true }).click();
  const valor = page.getByLabel('Consulta de stock externo');
  await expect(valor).toHaveValue('');
  const rival = await page.context().newPage();
  await rival.goto('/#/configuracion');
  await expect(rival.getByLabel('Consulta de stock externo')).toHaveValue('');
  await valor.selectOption('false');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Configuración guardada.' })).toBeVisible();
  await rival.getByLabel('Consulta de stock externo').selectOption('true');
  const respuesta = rival.waitForResponse(r => r.url().includes('/configuraciones/general/') && r.request().method() === 'PUT');
  await rival.getByRole('button', { name: 'Guardar cambios' }).click();
  expect((await respuesta).status()).toBe(409);
  await expect(rival.getByRole('alert')).toContainText('Otra operación cambió este valor');
  await rival.getByRole('button', { name: 'Reintentar' }).click();
  await expect(rival.getByLabel('Consulta de stock externo')).toHaveValue('false');
  await rival.close();
  await page.getByRole('button', { name: 'Sucursal activa', exact: true }).click();
  await expect(page.getByText('Deshabilitada', { exact: true })).toBeVisible();
  await valor.selectOption('true');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Habilitada', { exact: true })).toBeVisible();
});

test('proveedores, compras, adjuntos e inventario con datos aislados', async ({ page, entorno }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  await entorno.db.query("INSERT INTO categorias (id, nombre) VALUES (1, 'Herramientas')");
  await entorno.db.query("INSERT INTO productos (id, categoria_id, nombre, clave_identidad) VALUES (1, 1, 'Taladro', 'taladro-13')");
  await entorno.db.query(`INSERT INTO variantes (id, producto_id, unidad_id, escala, codigo_interno, nombre, clave_variante)
    SELECT 1, 1, id, escala, 'MYA-TALADRO1', 'Taladro 13 mm', 'taladro-13' FROM unidades WHERE codigo = 'u'`);
  await entorno.db.query(`INSERT INTO presentaciones (id, variante_id, unidad_id, escala, codigo, nombre, factor)
    SELECT 1, 1, unidad_id, escala, 'base', 'Unidad', 1 FROM variantes WHERE id = 1`);
  await ingresar(page, 'admin-centro', '1', 'Usuarios');

  await page.getByRole('link', { name: 'Proveedores', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Proveedores', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo proveedor' }).click();
  const altaProveedor = page.getByRole('dialog', { name: 'Nuevo proveedor' });
  await altaProveedor.getByLabel('Nombre').fill('Corralón Norte');
  await altaProveedor.getByLabel('Identificador comercial').fill('PROV-01');
  await altaProveedor.getByLabel('Contacto').fill('ventas@corralon.test');
  await altaProveedor.getByRole('button', { name: 'Crear proveedor' }).click();
  await expect(altaProveedor).toBeHidden();
  await page.getByRole('button', { name: 'Editar proveedor Corralón Norte' }).click();
  const editarProveedor = page.getByRole('dialog', { name: 'Editar proveedor' });
  await editarProveedor.getByLabel('Nombre').fill('Corralón Norte SRL');
  await editarProveedor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editarProveedor).toBeHidden();
  await page.getByRole('button', { name: 'Desactivar proveedor Corralón Norte SRL' }).click();
  await page.getByRole('dialog', { name: 'Desactivar proveedor' }).getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Corralón Norte SRL' })).toContainText('Inactivo');
  await page.getByRole('button', { name: 'Reactivar proveedor Corralón Norte SRL' }).click();
  await page.getByRole('dialog', { name: 'Reactivar proveedor' }).getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('button', { name: 'Desactivar proveedor Corralón Norte SRL' })).toBeVisible();

  await page.getByRole('link', { name: 'Compras', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Registrar recepción', exact: true }).click();
  const recepcion = page.getByRole('dialog', { name: 'Registrar recepción' });
  await recepcion.getByLabel('Proveedor ID').fill('1');
  await recepcion.getByLabel('Referencia', { exact: true }).fill('Remito 100');
  await recepcion.getByLabel('Variante ID').fill('1');
  await recepcion.getByLabel('Presentación ID').fill('1');
  await recepcion.getByLabel('Cantidad', { exact: true }).fill('3');
  await recepcion.getByLabel('Importe', { exact: true }).fill('3600.00');
  await recepcion.getByLabel('Referencia del proveedor').fill('F-100');
  await recepcion.getByLabel('Ubicación').fill('Estante A');
  await recepcion.getByRole('button', { name: 'Registrar recepción', exact: true }).click();
  await expect(recepcion).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Remito 100' })).toContainText('3600.00');
  await page.getByRole('button', { name: 'Ver detalle de compra 1' }).click();
  const detalle = page.getByRole('dialog', { name: 'Detalle de compra #1' });
  await expect(detalle.getByText('Corralón Norte SRL')).toBeVisible();
  await expect(detalle.getByRole('row').filter({ hasText: 'F-100' })).toContainText('Saldo 3.0000 de 3.0000');
  await detalle.getByRole('button', { name: 'Consultar adjuntos' }).click();
  await expect(detalle.getByText('La compra no tiene adjuntos cargados.')).toBeVisible();
  await detalle.getByLabel('Imagen adjunta').setInputFiles({
    name: 'foto.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
  });
  await detalle.getByRole('button', { name: 'Cargar adjunto' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Adjunto privado cargado.' })).toBeVisible();
  await expect(detalle.getByRole('row').filter({ hasText: 'PNG' })).toBeVisible();
  await detalle.getByRole('button', { name: 'Ver adjunto 1' }).click();
  await expect(detalle.getByRole('img', { name: 'Adjunto 1' })).toBeVisible();
  await detalle.getByRole('button', { name: 'Cerrar ventana' }).click();

  await page.getByRole('link', { name: 'Proveedores', exact: true }).click();
  await page.getByRole('button', { name: 'Ver ingresos de Corralón Norte SRL' }).click();
  const historial = page.getByRole('dialog', { name: 'Historial de ingresos' });
  await expect(historial.getByRole('row').filter({ hasText: 'Remito 100' })).toContainText('3600.00');
  await historial.getByRole('button', { name: 'Cerrar ventana' }).click();

  await page.getByRole('link', { name: 'Inventario', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inventario', exact: true })).toBeVisible();
  const existencia = page.getByRole('row').filter({ hasText: 'Taladro 13 mm' });
  await expect(existencia).toContainText('3.0000');
  await expect(existencia).toContainText('Sin mínimo');
  await page.getByRole('button', { name: 'Editar mínimo de Taladro 13 mm' }).click();
  const minimo = page.getByRole('dialog', { name: 'Configurar mínimo' });
  await minimo.getByLabel('Saldo mínimo').fill('5');
  await minimo.getByRole('button', { name: 'Guardar mínimo' }).click();
  await expect(minimo).toBeHidden();
  await expect(existencia).toContainText('5.0000');
  await expect(existencia).toContainText('Bajo mínimo');

  await page.getByRole('button', { name: 'Lotes', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Corralón Norte SRL' })).toContainText('3.0000');
  await page.getByRole('button', { name: /^Ajustar lote LOTE-/ }).click();
  const ajuste = page.getByRole('dialog', { name: 'Nuevo ajuste de inventario' });
  await ajuste.getByLabel('Motivo').fill('Rotura');
  await ajuste.getByLabel('Cantidad', { exact: true }).fill('-1');
  await ajuste.getByRole('button', { name: 'Registrar ajuste' }).click();
  await expect(ajuste).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Ajuste registrado: Rotura' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Rotura' })).toContainText('-1.0000');
  await page.getByRole('button', { name: 'Lotes', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Corralón Norte SRL' })).toContainText('2.0000');
  await page.getByRole('button', { name: 'Movimientos', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Rotura' })).toContainText('Ajuste');
  await expect(page.getByRole('row').filter({ hasText: 'Recepción de mercadería' })).toContainText('Entrada');

  await page.getByRole('button', { name: 'Conteos iniciales', exact: true }).click();
  await page.getByRole('button', { name: 'Nuevo conteo' }).click();
  const nuevoConteo = page.getByRole('dialog', { name: 'Nuevo conteo inicial' });
  await nuevoConteo.getByLabel('Variante ID').fill('1');
  await nuevoConteo.getByLabel('Presentación ID').fill('1');
  await nuevoConteo.getByLabel('Cantidad', { exact: true }).fill('4');
  await nuevoConteo.getByRole('button', { name: 'Registrar conteo' }).click();
  await expect(nuevoConteo).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Pendiente' })).toBeVisible();
  await page.getByRole('button', { name: 'Conciliar conteo 1' }).click();
  const conciliacion = page.getByRole('dialog', { name: 'Conciliar conteo #1' });
  await conciliacion.getByLabel('Proveedor ID').fill('1');
  await conciliacion.getByLabel('Importe', { exact: true }).fill('4000.00');
  await conciliacion.getByLabel('Referencia').fill('Conteo inicial');
  await conciliacion.getByRole('button', { name: 'Conciliar conteo' }).click();
  await expect(conciliacion).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Conciliado' })).toContainText('Compra #2');
  await page.getByRole('button', { name: 'Existencias', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Taladro 13 mm' })).toContainText('6.0000');
});

test('capacidades limitadas de inventario, rutas directas y cambio de sucursal', async ({ page, entorno }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  const datos = await sembrarCompraConAdjunto(entorno, 800);
  await crearUsuarioDePrueba(entorno, { nombreUsuario: 'inventario.limitado', nombre: 'Irene Límite',
    perfil: 'vendedor', sucursales: ['1', '2'] });
  await abrirConSesion(page, entorno, 'inventario.limitado', '1', '/inventario', '127.0.1.201');
  await expect(page.getByRole('heading', { name: 'Inventario', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Proveedores', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Compras', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Existencias', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lotes', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Movimientos', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajustes', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Conteos iniciales', exact: true })).toHaveCount(0);
  await expect(page.getByRole('row').filter({ hasText: datos.varianteNombre })).toContainText('2.0000');
  await expect(page.getByRole('button', { name: 'Editar mínimo de ' + datos.varianteNombre })).toHaveCount(0);
  await page.getByRole('button', { name: 'Lotes', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: datos.proveedorNombre })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Ajustar lote LOTE-/ })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Costo unitario base' })).toHaveCount(0);
  await expect(page.getByText('987.65')).toHaveCount(0);

  await page.goto('/#/proveedores');
  await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
  await page.goto('/#/compras');
  await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
  await page.goto('/#/inventario');
  await expect(page.getByRole('heading', { name: 'Inventario', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Cambiar sucursal activa: Centro' }).click();
  const selector = page.getByRole('dialog', { name: 'Cambiar sucursal activa' });
  await selector.getByLabel('Sucursal', { exact: true }).selectOption('2');
  const respuestaContexto = page.waitForResponse(respuesta =>
    respuesta.url().endsWith('/api/v1/acceso/contexto') && respuesta.request().method() === 'GET');
  await selector.getByRole('button', { name: 'Cambiar sucursal', exact: true }).click();
  expect(await (await respuestaContexto).json()).toMatchObject({
    sucursalActiva: { id: '2' },
    capacidades: {
      proveedores: false, compras: false, comprasRegistrar: false, comprasAdjuntos: false,
      inventario: true, inventarioAjustar: false, inventarioOtrasSucursales: true,
    },
  });
  await expect(page.getByRole('button', { name: 'Cambiar sucursal activa: Norte' })).toBeVisible();
  await expect(page.getByText(/Consulta de Norte\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajustes', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Conteos iniciales', exact: true })).toHaveCount(0);
  await page.goto('/#/compras');
  await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
});

test('las compras limitadas ocultan acciones, costos y adjuntos no autorizados', async ({ page, entorno }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  const datos = await sembrarCompraConAdjunto(entorno, 810);
  const usuarioId = await crearUsuarioDePrueba(entorno, { nombreUsuario: 'compras.limitado', nombre: 'Carla Límite',
    perfil: 'vendedor', sucursales: ['1'], permisos: ['compras.consultar'] });
  await abrirConSesion(page, entorno, 'compras.limitado', '1', '/compras', '127.0.1.202');
  await expect(page.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Proveedores', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Registrar recepción', exact: true })).toHaveCount(0);
  await expect(page.getByRole('row').filter({ hasText: datos.referencia })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Importe total' })).toHaveCount(0);
  await expect(page.getByText('987.65')).toHaveCount(0);

  const detalleApi = await page.request.get(`http://127.0.0.1:3001/api/v1/compras/${datos.compraId}`,
    { headers: { 'X-Proteccion-CSRF': '1' } });
  expect(detalleApi.status()).toBe(200);
  const compra = await detalleApi.json();
  expect(compra).not.toHaveProperty('importeTotal');
  expect(compra.detalles[0]).not.toHaveProperty('importe');
  expect(compra.detalles[0]).not.toHaveProperty('costoUnitarioBase');
  const adjuntosApi = await page.request.get(`http://127.0.0.1:3001/api/v1/compras/${datos.compraId}/adjuntos`,
    { headers: { 'X-Proteccion-CSRF': '1' } });
  expect(adjuntosApi.status()).toBe(403);
  const cargaApi = await page.request.post(`http://127.0.0.1:3001/api/v1/compras/${datos.compraId}/adjuntos`, {
    headers: { 'X-Proteccion-CSRF': '1', Origin: 'http://127.0.0.1:5173', 'Content-Type': 'image/png' },
    data: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
  });
  expect(cargaApi.status()).toBe(403);

  await page.getByRole('button', { name: 'Ver detalle de compra ' + datos.compraId }).click();
  const detalle = page.getByRole('dialog', { name: 'Detalle de compra #' + datos.compraId });
  await expect(detalle.getByText(datos.proveedorNombre)).toBeVisible();
  await expect(detalle.getByRole('columnheader', { name: 'Importe', exact: true })).toHaveCount(0);
  await expect(detalle.getByRole('columnheader', { name: 'Costo unitario base' })).toHaveCount(0);
  await expect(detalle.getByText('987.65')).toHaveCount(0);
  await expect(detalle.getByRole('heading', { name: 'Adjuntos privados' })).toHaveCount(0);
  await detalle.getByRole('button', { name: 'Cerrar ventana' }).click();

  await asignarPermisoUsuario(entorno, usuarioId, 'compras.registrar', 'conceder');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar recepción', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver detalle de compra ' + datos.compraId }).click();
  const detalleConCarga = page.getByRole('dialog', { name: 'Detalle de compra #' + datos.compraId });
  await expect(detalleConCarga.getByRole('heading', { name: 'Adjuntos privados' })).toBeVisible();
  await expect(detalleConCarga.getByRole('button', { name: 'Consultar adjuntos' })).toHaveCount(0);
  await expect(detalleConCarga.getByRole('button', { name: /^Ver adjunto / })).toHaveCount(0);
  await detalleConCarga.getByRole('button', { name: 'Cerrar ventana' }).click();

  await asignarPermisoUsuario(entorno, usuarioId, 'compras.consultar_adjuntos', 'conceder');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver detalle de compra ' + datos.compraId }).click();
  const detalleSinAuditoria = page.getByRole('dialog', { name: 'Detalle de compra #' + datos.compraId });
  await expect(detalleSinAuditoria.getByRole('button', { name: 'Consultar adjuntos' })).toHaveCount(0);
  const adjuntosSinAuditoria = await page.request.get(
    `http://127.0.0.1:3001/api/v1/compras/${datos.compraId}/adjuntos`,
    { headers: { 'X-Proteccion-CSRF': '1' } });
  expect(adjuntosSinAuditoria.status()).toBe(403);
});

test('proveedores limita el historial y expone las compras solo con su permiso', async ({ page, entorno }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  const datos = await sembrarCompraConAdjunto(entorno, 820);
  const usuarioId = await crearUsuarioDePrueba(entorno, { nombreUsuario: 'proveedores.limitado', nombre: 'Pablo Límite',
    perfil: 'vendedor', sucursales: ['1'], permisos: ['proveedores.editar'] });
  await abrirConSesion(page, entorno, 'proveedores.limitado', '1', '/proveedores', '127.0.1.203');
  await expect(page.getByRole('heading', { name: 'Proveedores', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Compras', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nuevo proveedor' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar proveedor ' + datos.proveedorNombre })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver ingresos de ' + datos.proveedorNombre })).toHaveCount(0);
  await page.goto('/#/compras');
  await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();

  await page.goto('/#/proveedores');
  await expect(page.getByRole('heading', { name: 'Proveedores', exact: true })).toBeVisible();
  await asignarPermisoUsuario(entorno, usuarioId, 'compras.consultar', 'conceder');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Proveedores', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Compras', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver ingresos de ' + datos.proveedorNombre }).click();
  const historial = page.getByRole('dialog', { name: 'Historial de ingresos' });
  await expect(historial.getByRole('row').filter({ hasText: datos.referencia })).toBeVisible();
  await expect(historial.getByRole('columnheader', { name: 'Importe total' })).toHaveCount(0);
  await expect(historial.getByText('987.65')).toHaveCount(0);
  await historial.getByRole('button', { name: 'Cerrar ventana' }).click();

  await page.getByRole('link', { name: 'Compras', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar recepción', exact: true })).toHaveCount(0);
  await expect(page.getByRole('row').filter({ hasText: datos.referencia })).toBeVisible();
  await expect(page.getByText('987.65')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver detalle de compra ' + datos.compraId }).click();
  const detalle = page.getByRole('dialog', { name: 'Detalle de compra #' + datos.compraId });
  await expect(detalle.getByRole('columnheader', { name: 'Importe', exact: true })).toHaveCount(0);
  await expect(detalle.getByRole('heading', { name: 'Adjuntos privados' })).toHaveCount(0);
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('navegación y cambio de sede con expiración de sesión', async ({ page, entorno }) => {
    await ingresar(page, 'operador', '1', 'Sucursales');
    await expect(page.getByRole('button', { name: 'Nueva sucursal' })).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Sucursales' }).getByText('Centro', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Cambiar sucursal activa: Centro' }).click();
    const selector = page.getByRole('dialog', { name: 'Cambiar sucursal activa' });
    await selector.getByLabel('Sucursal', { exact: true }).selectOption('2');
    await selector.getByRole('button', { name: 'Cambiar sucursal', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Cambiar sucursal activa: Norte' })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    const menu = page.getByRole('dialog', { name: 'Administración' });
    await expect(menu.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
    await expect(menu.getByRole('link', { name: 'Perfiles' })).toHaveCount(0);
    await menu.getByRole('link', { name: 'Configuración' }).click();
    await expect(page.getByLabel('Consulta de stock externo')).toBeVisible();
    await expect(page.getByRole('button', { name: 'General', exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.screenshot({ path: resolve(capturas, 'administracion-celular.png'), animations: 'disabled', scale: 'css' });
    const privada = await page.request.get('http://127.0.0.1:3001/api/v1/usuarios', { headers: { 'X-Proteccion-CSRF': '1' } });
    expect(privada.status()).toBe(403);
    await page.goto('/#/usuarios');
    await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
    await entorno.db.query(`UPDATE sesiones SET expira_en = TIMESTAMPADD(MICROSECOND, 1, creada_en)
      WHERE usuario_id = 3 AND revocada_en IS NULL`);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  });
});
