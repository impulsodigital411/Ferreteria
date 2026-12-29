import { expect, test as base, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { crearHashContrasena } from '../../servidor/src/modulos/acceso/contrasenas.js';
import { contrasenaFicticia, iniciarAdministracionDePruebas } from '../../servidor/src/modulos/usuarios/administracion-pruebas.js';

type Entorno = Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
const apiBase = 'http://127.0.0.1:3001/api/v1';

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
      await entorno.api.listen({ host: '127.0.0.1', port: 3001 });
      await usar(entorno);
    } finally {
      await entorno.cerrar();
    }
  }, { scope: 'worker', timeout: 45_000 }],
});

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
  await page.context().clearCookies();
  const cookie = await iniciarSesionDePrueba(entorno, nombreUsuario, sucursalId, ip);
  await page.context().addCookies([{
    name: 'ferreteria_sesion', value: cookie.slice(cookie.indexOf('=') + 1),
    domain: '127.0.0.1', path: '/api/v1', httpOnly: true, sameSite: 'Strict',
  }]);
  await page.goto('about:blank');
  await page.goto('/#' + hash);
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
  for (const permiso of datos.permisos ?? []) {
    const [modulo, accion] = permiso.split('.');
    await entorno.db.query(`INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
      SELECT CAST(? AS UNSIGNED), id, 'conceder' FROM permisos WHERE modulo = ? AND accion = ?`,
    [usuarioId, modulo, accion]);
  }
  return usuarioId;
}

async function crearCajaPorApi(entorno: Entorno, cookie: string, codigo: string, nombre: string) {
  const respuesta = await entorno.pedir('POST', '/cajas', cookie, { codigo, nombre });
  expect(respuesta.statusCode, respuesta.body).toBe(201);
  return String(respuesta.json().id);
}

async function abrirSesionPorApi(entorno: Entorno, cookie: string, cajaId: string, fondoInicial: string) {
  const respuesta = await entorno.pedir('POST', `/cajas/${cajaId}/sesiones`, cookie, {
    fondoInicial, claveIdempotencia: `e2e-apertura-${randomUUID()}`,
  });
  expect(respuesta.statusCode, respuesta.body).toBe(201);
  return String(respuesta.json().id);
}

function pedirDesdePagina(page: Page, metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE', ruta: string, datos?: object) {
  return page.request.fetch(apiBase + ruta, {
    method: metodo,
    headers: { 'X-Proteccion-CSRF': '1', Origin: 'http://127.0.0.1:5173' },
    ...(datos !== undefined ? { data: datos } : {}),
  });
}

async function obtenerIdsDeSesion(entorno: Entorno, cajaId: string, codigoCaja: string) {
  const [registro] = await entorno.db.query<{ caja_id: string; sesion_id: string }[]>(`
    SELECT CAST(c.id AS CHAR) AS caja_id, CAST(s.id AS CHAR) AS sesion_id
    FROM cajas AS c
    JOIN sesiones_caja AS s ON s.caja_id = c.id AND s.sucursal_id = c.sucursal_id
    WHERE c.id = CAST(? AS UNSIGNED) AND c.codigo = ? AND c.sucursal_id = 1
    ORDER BY s.id DESC LIMIT 1`, [cajaId, codigoCaja]);
  if (!registro) throw new Error('No se encontró la sesión de caja creada por la interfaz');
  return registro;
}

test('apertura, ingresos, egresos, arqueo y cierre de caja', async ({ page, entorno }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 1080 });
  await abrirConSesion(page, entorno, 'admin-centro', '1', '/cajas', '127.0.1.220');
  await expect(page.getByRole('heading', { name: 'Cajas', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Nueva caja' }).click();
  const alta = page.getByRole('dialog', { name: 'Nueva caja' });
  await alta.getByLabel('Nombre de la caja').fill('Caja Principal E2E');
  await alta.getByLabel('Código', { exact: true }).fill('PRINCIPAL-E2E');
  await alta.getByRole('button', { name: 'Crear caja' }).click();
  await expect(alta).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Caja Principal E2E' })).toContainText('PRINCIPAL-E2E');

  await page.getByRole('button', { name: 'Ver sesiones de Caja Principal E2E' }).click();
  await expect(page.getByRole('heading', { name: 'Sesiones de Caja Principal E2E' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir sesión' }).click();
  const apertura = page.getByRole('dialog', { name: 'Abrir sesión en Caja Principal E2E' });
  await apertura.getByLabel('Fondo inicial').fill('100.00');
  await apertura.getByRole('button', { name: 'Abrir sesión' }).click();
  await expect(apertura).toBeHidden();
  await expect(page.getByRole('heading', { name: /^Resumen de la sesión #\d+$/ })).toBeVisible();

  const [caja] = await entorno.db.query<{ id: string }[]>(
    "SELECT CAST(id AS CHAR) AS id FROM cajas WHERE codigo = 'PRINCIPAL-E2E' AND sucursal_id = 1");
  if (!caja) throw new Error('No se encontró la caja creada por la interfaz');
  const { sesion_id: sesionId } = await obtenerIdsDeSesion(entorno, caja.id, 'PRINCIPAL-E2E');

  const resumen = page.getByRole('table', { name: 'Resumen por medio' });
  const filaEfectivo = resumen.getByRole('row').filter({ hasText: 'Efectivo' });
  await expect(filaEfectivo.getByRole('cell')).toHaveText([
    'Efectivo', '100.00', '0.00', '0.00', '100.00', '0', 'Pendiente', '—', '—',
  ]);

  await page.getByRole('button', { name: 'Registrar movimiento' }).click();
  let dialogo = page.getByRole('dialog', { name: 'Registrar movimiento manual' });
  await dialogo.getByLabel('Tipo').selectOption('ingreso');
  await dialogo.getByLabel('Medio').selectOption('efectivo');
  await dialogo.getByLabel('Importe', { exact: true }).fill('50.00');
  await dialogo.getByLabel('Motivo', { exact: true }).fill('Reposición de cambio');
  await dialogo.getByRole('button', { name: 'Registrar movimiento' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Movimiento manual #\d+ registrado\./ })).toBeVisible();
  await expect(resumen.getByRole('row').filter({ hasText: 'Efectivo' }).getByRole('cell')).toHaveText([
    'Efectivo', '100.00', '50.00', '0.00', '150.00', '1', 'Pendiente', '—', '—',
  ]);
  await expect(page.getByRole('table', { name: 'Movimientos de la sesión' })
    .getByRole('row').filter({ hasText: 'Reposición de cambio' })).toBeVisible();

  await page.getByRole('button', { name: 'Registrar movimiento' }).click();
  dialogo = page.getByRole('dialog', { name: 'Registrar movimiento manual' });
  await dialogo.getByLabel('Tipo').selectOption('egreso');
  await dialogo.getByLabel('Medio').selectOption('transferencia');
  await dialogo.getByLabel('Importe', { exact: true }).fill('20.00');
  await dialogo.getByLabel('Motivo', { exact: true }).fill('Pago de proveedor');
  await dialogo.getByRole('button', { name: 'Registrar movimiento' }).click();
  await expect(dialogo).toBeHidden();
  await expect(resumen.getByRole('row').filter({ hasText: 'Transferencia' }).getByRole('cell')).toHaveText([
    'Transferencia', '0.00', '0.00', '20.00', '-20.00', '1', 'Pendiente', '—', '—',
  ]);
  const totales = page.locator('dl[aria-label="Totales de la sesión"]');
  await expect(totales.locator('div').filter({ hasText: 'Ingresos' }).locator('dd')).toHaveText('50.00');
  await expect(totales.locator('div').filter({ hasText: 'Egresos' }).locator('dd')).toHaveText('20.00');
  await expect(totales.locator('div').filter({ hasText: 'Esperado' }).locator('dd')).toHaveText('130.00');

  await page.getByRole('button', { name: 'Registrar arqueo' }).click();
  dialogo = page.getByRole('dialog', { name: 'Registrar arqueo' });
  await expect(dialogo.getByLabel('Medio')).toHaveValue('efectivo');
  await dialogo.getByLabel('Monto declarado', { exact: true }).fill('145.00');
  await expect(dialogo.getByText('-5.00', { exact: true })).toBeVisible();
  await expect(dialogo.getByLabel('Motivo de la diferencia')).toHaveAttribute('required', '');
  await dialogo.getByLabel('Motivo de la diferencia').fill('Faltante de efectivo');
  await dialogo.getByRole('button', { name: 'Registrar arqueo' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Arqueo de efectivo registrado con diferencia -5.00.' }))
    .toBeVisible();
  const filaEfectivoArqueada = resumen.getByRole('row').filter({ hasText: 'Efectivo' });
  await expect(filaEfectivoArqueada.locator('td[data-etiqueta="Arqueo"]')).toContainText('145.00');
  await expect(filaEfectivoArqueada.locator('td[data-etiqueta="Diferencia"]')).toHaveText('-5.00');
  await expect(filaEfectivoArqueada.locator('td[data-etiqueta="Motivo"]')).toHaveText('Faltante de efectivo');

  const contenido = page.getByRole('main');
  await contenido.getByRole('button', { name: 'Cerrar sesión' }).click();
  dialogo = page.getByRole('dialog', { name: 'Cerrar sesión' });
  await expect(dialogo).toContainText('Total esperado de la sesión: 130.00');
  await dialogo.getByLabel('Monto declarado al cierre').fill('130.00');
  await dialogo.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Sesión cerrada.' })).toBeVisible();
  await expect(contenido.getByText(/La sesión está cerrada/)).toBeVisible();
  await expect(contenido.getByRole('button', { name: 'Registrar movimiento' })).toHaveCount(0);
  await expect(contenido.getByRole('button', { name: 'Registrar arqueo' })).toHaveCount(0);
  await expect(contenido.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0);

  const [cerrada] = await entorno.db.query<{ cerrada_en: Date | null; monto_declarado: string | null }[]>(
    'SELECT cerrada_en, CAST(monto_declarado AS CHAR) AS monto_declarado FROM sesiones_caja WHERE id = CAST(? AS UNSIGNED)',
    [sesionId]);
  expect(cerrada?.cerrada_en).not.toBeNull();
  expect(cerrada?.monto_declarado).toBe('130.00');
  const [movimientos] = await entorno.db.query<{ total: string }[]>(
    "SELECT COUNT(*) AS total FROM movimientos_caja WHERE sesion_caja_id = CAST(? AS UNSIGNED) AND origen = 'manual'",
    [sesionId]);
  expect(Number(movimientos.total)).toBe(2);
  const [arqueos] = await entorno.db.query<{ total: string; diferencia: string }[]>(`
    SELECT COUNT(*) AS total, CAST(MAX(diferencia) AS CHAR) AS diferencia
    FROM arqueos_caja WHERE sesion_caja_id = CAST(? AS UNSIGNED)`, [sesionId]);
  expect(Number(arqueos.total)).toBe(1);
  expect(arqueos.diferencia).toBe('-5.00');

  await contenido.getByRole('button', { name: 'Volver a sesiones' }).click();
  await expect(page.getByRole('heading', { name: 'Sesiones de Caja Principal E2E' })).toBeVisible();
  const filaSesion = page.getByRole('table', { name: 'Sesiones de Caja Principal E2E' })
    .getByRole('row').filter({ hasText: '#' + sesionId });
  await expect(filaSesion).toContainText('Cerrada');
  await expect(filaSesion).toContainText('130.00');
  const botonDetalle = filaSesion.getByRole('button', { name: 'Abrir detalle de sesión ' + sesionId });
  await expect(botonDetalle).toHaveText('Ver detalle');
});

test('permisos de lectura, apertura y operación de caja', async ({ page, entorno }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 1080 });
  const admin = await iniciarSesionDePrueba(entorno, 'admin-centro', '1', '127.0.1.230');
  const cajaPermisosId = await crearCajaPorApi(entorno, admin, 'PERMISOS-E2E', 'Caja Permisos E2E');
  const sesionAbiertaId = await abrirSesionPorApi(entorno, admin, cajaPermisosId, '50.00');
  const cajaAperturaId = await crearCajaPorApi(entorno, admin, 'APERTURA-E2E', 'Caja Apertura E2E');

  await crearUsuarioDePrueba(entorno, {
    nombreUsuario: 'cajas.lectura', nombre: 'Lía Lectura', perfil: 'vendedor', sucursales: ['1'],
  });
  await crearUsuarioDePrueba(entorno, {
    nombreUsuario: 'cajas.apertura', nombre: 'Ana Apertura', perfil: 'vendedor', sucursales: ['1'], permisos: ['caja.abrir'],
  });
  await crearUsuarioDePrueba(entorno, {
    nombreUsuario: 'cajas.deposito', nombre: 'Damián Depósito', perfil: 'deposito', sucursales: ['1'],
  });

  await abrirConSesion(page, entorno, 'cajas.lectura', '1', '/cajas', '127.0.1.231');
  await expect(page.getByRole('heading', { name: 'Cajas', exact: true })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Caja Permisos E2E' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nueva caja' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editar caja Caja Permisos E2E' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Desactivar caja Caja Permisos E2E' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Ver sesiones de Caja Permisos E2E' }).click();
  await expect(page.getByRole('heading', { name: 'Sesiones de Caja Permisos E2E' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir sesión' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Abrir detalle de sesión ' + sesionAbiertaId }).click();
  await expect(page.getByRole('heading', { name: /^Resumen de la sesión #\d+$/ })).toBeVisible();
  const contenido = page.getByRole('main');
  await expect(contenido.getByText('Tu perfil solo permite consultar esta sesión.')).toBeVisible();
  await expect(contenido.getByRole('button', { name: 'Registrar movimiento' })).toHaveCount(0);
  await expect(contenido.getByRole('button', { name: 'Registrar arqueo' })).toHaveCount(0);
  await expect(contenido.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0);

  const lecturaCajas = await pedirDesdePagina(page, 'GET', '/cajas');
  expect(lecturaCajas.status()).toBe(200);
  const listadoLectura = await lecturaCajas.json();
  expect(listadoLectura.sucursalId).toBe('1');
  expect(listadoLectura.cajas).toContainEqual(expect.objectContaining({ id: cajaPermisosId, codigo: 'PERMISOS-E2E' }));
  expect((await pedirDesdePagina(page, 'POST', '/cajas', { codigo: 'NO-AUTORIZADA', nombre: 'No autorizada' })).status())
    .toBe(403);
  expect((await pedirDesdePagina(page, 'DELETE', `/cajas/${cajaPermisosId}`)).status()).toBe(403);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaAperturaId}/sesiones`, {
    fondoInicial: '10.00', claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaPermisosId}/sesiones/${sesionAbiertaId}/movimientos`, {
    tipo: 'ingreso', medio: 'efectivo', importe: '1.00', motivo: 'No autorizado',
    claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaPermisosId}/sesiones/${sesionAbiertaId}/arqueos`, {
    medio: 'efectivo', montoDeclarado: '50.00', claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaPermisosId}/sesiones/${sesionAbiertaId}/cierre`, {
    montoDeclarado: '50.00', claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);

  await abrirConSesion(page, entorno, 'cajas.apertura', '1', '/cajas', '127.0.1.232');
  await expect(page.getByRole('heading', { name: 'Cajas', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nueva caja' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver sesiones de Caja Apertura E2E' }).click();
  await expect(page.getByRole('heading', { name: 'Sesiones de Caja Apertura E2E' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir sesión' }).click();
  const apertura = page.getByRole('dialog', { name: 'Abrir sesión en Caja Apertura E2E' });
  await apertura.getByLabel('Fondo inicial').fill('30.00');
  await apertura.getByRole('button', { name: 'Abrir sesión' }).click();
  await expect(apertura).toBeHidden();
  await expect(page.getByRole('heading', { name: /^Resumen de la sesión #\d+$/ })).toBeVisible();
  const contenidoApertura = page.getByRole('main');
  await expect(contenidoApertura.getByText('Tu perfil solo permite consultar esta sesión.')).toBeVisible();
  await expect(contenidoApertura.getByRole('button', { name: 'Registrar movimiento' })).toHaveCount(0);
  await expect(contenidoApertura.getByRole('button', { name: 'Registrar arqueo' })).toHaveCount(0);
  await expect(contenidoApertura.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0);

  const [sesionApertura] = await entorno.db.query<{ id: string; fondo_inicial: string; cerrada_en: Date | null }[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(fondo_inicial AS CHAR) AS fondo_inicial, cerrada_en
    FROM sesiones_caja WHERE caja_id = CAST(? AS UNSIGNED) ORDER BY id DESC LIMIT 1`, [cajaAperturaId]);
  expect(sesionApertura).toMatchObject({ fondo_inicial: '30.00', cerrada_en: null });
  const sesionAperturaId = sesionApertura.id;
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaAperturaId}/sesiones/${sesionAperturaId}/movimientos`, {
    tipo: 'ingreso', medio: 'efectivo', importe: '1.00', motivo: 'No autorizado',
    claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaAperturaId}/sesiones/${sesionAperturaId}/arqueos`, {
    medio: 'efectivo', montoDeclarado: '30.00', claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaAperturaId}/sesiones/${sesionAperturaId}/cierre`, {
    montoDeclarado: '30.00', claveIdempotencia: `e2e-sin-permiso-${randomUUID()}`,
  })).status()).toBe(403);

  await abrirConSesion(page, entorno, 'cajas.deposito', '1', '/cajas', '127.0.1.233');
  await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cajas', exact: true })).toHaveCount(0);
  expect((await pedirDesdePagina(page, 'GET', '/cajas')).status()).toBe(403);
});

test('aislamiento de cajas y sesiones por sucursal', async ({ page, entorno }) => {
  await page.setViewportSize({ width: 1440, height: 1080 });
  const adminCentro = await iniciarSesionDePrueba(entorno, 'admin-centro', '1', '127.0.1.240');
  const cajaId = await crearCajaPorApi(entorno, adminCentro, 'AISLAMIENTO-E2E', 'Caja Centro E2E');
  const sesionId = await abrirSesionPorApi(entorno, adminCentro, cajaId, '75.00');
  const propia = await entorno.pedir('GET', `/cajas/${cajaId}/sesiones/${sesionId}/resumen`, adminCentro);
  expect(propia.statusCode).toBe(200);

  await abrirConSesion(page, entorno, 'admin-norte', '2', '/cajas', '127.0.1.241');
  await expect(page.getByRole('heading', { name: 'Cajas', exact: true })).toBeVisible();
  await expect(page.getByText('No hay cajas en la sucursal activa para los filtros indicados.')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Caja Centro E2E' })).toHaveCount(0);

  const listado = await pedirDesdePagina(page, 'GET', '/cajas');
  expect(listado.status()).toBe(200);
  expect(await listado.json()).toMatchObject({ sucursalId: '2', cajas: [], total: 0 });
  expect((await pedirDesdePagina(page, 'GET', `/cajas/${cajaId}`)).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'GET', `/cajas/${cajaId}/sesiones`)).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'GET', `/cajas/${cajaId}/sesiones/${sesionId}`)).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'GET', `/cajas/${cajaId}/sesiones/${sesionId}/resumen`)).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'GET', `/cajas/${cajaId}/sesiones/${sesionId}/movimientos`)).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaId}/sesiones`, {
    fondoInicial: '10.00', claveIdempotencia: `e2e-otra-sede-${randomUUID()}`,
  })).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'POST', `/cajas/${cajaId}/sesiones/${sesionId}/movimientos`, {
    tipo: 'ingreso', medio: 'efectivo', importe: '1.00', motivo: 'Otra sede',
    claveIdempotencia: `e2e-otra-sede-${randomUUID()}`,
  })).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'PATCH', `/cajas/${cajaId}`, { nombre: 'No permitido' })).status()).toBe(404);
  expect((await pedirDesdePagina(page, 'DELETE', `/cajas/${cajaId}`)).status()).toBe(404);
});
