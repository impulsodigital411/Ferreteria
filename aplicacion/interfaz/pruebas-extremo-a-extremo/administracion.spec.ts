import { expect, test as base, type Page } from '@playwright/test';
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
        '006_crear_inventario.sql',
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
