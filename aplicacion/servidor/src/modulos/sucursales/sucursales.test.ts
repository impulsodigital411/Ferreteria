import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLAVE_STOCK_EXTERNO } from '../configuraciones/valores.js';
import { cuentaPruebas, iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const general = '/configuraciones/general/' + CLAVE_STOCK_EXTERNO;
const local = '/configuraciones/sucursales/1/' + CLAVE_STOCK_EXTERNO;

describe.runIf(Boolean(binarios))('sucursales y configuración con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let operador: string;

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro');
    operador = await prueba.ingresar('operador');
  }, 55_000);
  afterAll(async () => prueba?.cerrar());

  it('protege el mantenimiento global y conserva la sucursal dada de baja', async () => {
    expect((await prueba.pedir('GET', '/sucursales', operador)).statusCode).toBe(403);
    expect((await prueba.pedir('GET', '/sucursales/2', operador)).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/sucursales.administrar', admin, { efecto: 'conceder' })).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/sucursales/1', operador)).statusCode).toBe(200);
    expect((await prueba.pedir('PATCH', '/sucursales/2', operador, { nombre: 'Otra sede' })).statusCode).toBe(403);
    expect((await prueba.pedir('GET', '/sucursales', operador)).statusCode).toBe(403);
    expect((await prueba.pedir('POST', '/sucursales', operador, { codigo: 'fuera', nombre: 'Fuera' })).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/sucursales.administrar', admin, { efecto: null })).statusCode).toBe(200);
    const alta = await prueba.pedir('POST', '/sucursales', admin, { codigo: 'oeste', nombre: 'Oeste' });
    expect(alta.statusCode).toBe(201);
    const id = alta.json().id;
    expect((await prueba.pedir('POST', '/sucursales', admin, { codigo: 'OESTE', nombre: 'Duplicada' })).statusCode).toBe(409);
    expect((await prueba.pedir('PATCH', '/sucursales/' + id, admin, { nombre: 'Oeste nuevo' })).json().nombre).toBe('Oeste nuevo');
    expect((await prueba.pedir('DELETE', '/sucursales/' + id, admin)).statusCode).toBe(204);
    expect((await prueba.pedir('GET', '/sucursales/' + id, admin)).json().activa).toBe(false);
    expect((await prueba.pedir('GET', '/sucursales?busqueda=oeste&activo=false', admin)).json().total).toBe(1);
  });

  it('cambia solo la sesión presentada a una asignación posterior al ingreso y revoca su acceso al retirarla', async () => {
    const independiente = await prueba.ingresar('operador');
    const antes = await prueba.db.query<{ id: string; creada: string }[]>(
      'SELECT CAST(id AS CHAR) AS id, CAST(creada_en AS CHAR) AS creada FROM sesiones WHERE usuario_id = 3 ORDER BY id');
    expect((await prueba.pedir('GET', '/sucursales/autorizadas', operador)).json().sucursales.map((s: {id: string}) => s.id)).toEqual(['1']);
    expect((await prueba.pedir('PATCH', '/sucursales/activa', operador, { sucursalId: '2' })).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/sucursales/2/usuarios/3', operador)).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/sucursales/2/usuarios/3', admin)).json().cambiado).toBe(true);
    expect((await prueba.pedir('PUT', '/sucursales/2/usuarios/3', admin)).json().cambiado).toBe(false);
    const cambio = await prueba.pedir('PATCH', '/sucursales/activa', operador, { sucursalId: '2' });
    expect(cambio.statusCode).toBe(200);
    expect(cambio.json().sucursalActiva.id).toBe('2');
    expect((await prueba.pedir('GET', '/acceso/sesion', independiente)).json().sucursalActiva.id).toBe('1');
    const despues = await prueba.db.query<{ id: string; creada: string }[]>(
      'SELECT CAST(id AS CHAR) AS id, CAST(creada_en AS CHAR) AS creada FROM sesiones WHERE usuario_id = 3 ORDER BY id');
    expect(despues).toEqual(antes);
    const [evento] = await prueba.db.query<{ sucursal: string; detalle: string }[]>(`SELECT CAST(sucursal_id AS CHAR) AS sucursal,
      CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria
      WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [cambio.headers['x-request-id']]);
    expect(evento.sucursal).toBe('2');
    expect(JSON.parse(evento.detalle)).toMatchObject({ operacion: 'cambio_sucursal', sucursalAnteriorId: '1' });

    expect((await prueba.pedir('DELETE', '/sucursales/2/usuarios/3', admin)).json().cambiado).toBe(true);
    expect((await prueba.pedir('GET', '/acceso/sesion', operador)).statusCode).toBe(401);
    expect((await prueba.pedir('GET', '/acceso/sesion', independiente)).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/sucursales/2/usuarios', admin)).json().asignaciones)
      .toEqual(expect.arrayContaining([expect.objectContaining({ usuarioId: '3', vigente: false, revocadaEn: expect.any(String) })]));
    expect((await prueba.pedir('PUT', '/sucursales/2/usuarios/3', admin)).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/acceso/sesion', operador)).statusCode).toBe(401);
    operador = independiente;
  });

  it('revoca las sesiones de una sede desactivada y conserva sus asignaciones', async () => {
    expect((await prueba.pedir('PUT', '/sucursales/3/usuarios/3', admin)).statusCode).toBe(200);
    const sur = await prueba.ingresar('operador', '3');
    expect((await prueba.pedir('DELETE', '/sucursales/3', admin)).statusCode).toBe(204);
    expect((await prueba.pedir('GET', '/acceso/sesion', sur)).statusCode).toBe(401);
    expect((await prueba.pedir('GET', '/acceso/sesion', operador)).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/sucursales/3/usuarios', admin)).json().asignaciones[0])
      .toMatchObject({ usuarioId: '3', vigente: false, revocadaEn: null });
    expect((await prueba.pedir('PATCH', '/sucursales/3', admin, { activa: true })).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/acceso/sesion', sur)).statusCode).toBe(401);
  });

  it('resuelve valores predeterminado, general y local, exige permiso y rechaza sobrescrituras', async () => {
    expect((await prueba.pedir('GET', general, admin)).json()).toMatchObject({ valor: null, version: '0', valorEfectivo: true, origen: 'predeterminado' });
    expect((await prueba.pedir('PUT', general, operador, { valor: false, version: '0' })).statusCode).toBe(403);
    expect((await prueba.pedir('GET', local, operador)).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/configuraciones.editar', admin, { efecto: 'conceder' })).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/configuraciones/sucursales/2/' + CLAVE_STOCK_EXTERNO, operador)).statusCode).toBe(403);
    expect((await prueba.pedir('GET', local.replace(CLAVE_STOCK_EXTERNO, 'desconocida'), operador)).statusCode).toBe(404);
    expect((await prueba.pedir('PUT', general, admin, { valor: 'false', version: '0' })).statusCode).toBe(400);
    expect((await prueba.pedir('PUT', general, admin, { valor: false, version: '0' })).json()).toMatchObject({ version: '1', valorEfectivo: false });
    expect((await prueba.pedir('GET', local, operador)).json()).toMatchObject({ version: '0', valorEfectivo: false, origen: 'general' });
    const primera = await prueba.pedir('PUT', local, operador, { valor: true, version: '0' });
    expect(primera.json()).toMatchObject({ version: '1', valorEfectivo: true, origen: 'sucursal' });
    const concurrentes = await Promise.all([
      prueba.pedir('PUT', local, operador, { valor: false, version: '1' }),
      prueba.pedir('PUT', local, admin, { valor: true, version: '1' }),
    ]);
    expect(concurrentes.map(respuesta => respuesta.statusCode).sort()).toEqual([200, 409]);
    expect((await prueba.pedir('GET', local, operador)).json().version).toBe('2');
    const [evento] = await prueba.db.query<{ actor: string; sucursal: string; detalle: string }[]>(`
      SELECT CAST(usuario_id AS CHAR) AS actor, CAST(sucursal_id AS CHAR) AS sucursal, CAST(detalle AS CHAR) AS detalle
      FROM eventos_auditoria WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [primera.headers['x-request-id']]);
    expect(evento).toMatchObject({ actor: '3', sucursal: '1' });
    expect(JSON.parse(evento.detalle)).toMatchObject({ configuracion: { clave: CLAVE_STOCK_EXTERNO, anterior: null, nuevo: true, version: '1' } });
  });

  it('revierte la versión de una configuración y la asignación si falla la auditoría', async () => {
    const antes = (await prueba.pedir('GET', general, admin)).json();
    await prueba.db.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      expect((await prueba.pedir('PUT', general, admin, { valor: true, version: antes.version })).statusCode).toBe(500);
      expect((await prueba.pedir('DELETE', '/sucursales/2/usuarios/3', admin)).statusCode).toBe(500);
    } finally {
      await prueba.db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
    expect((await prueba.pedir('GET', general, admin)).json()).toEqual(antes);
    expect((await prueba.pedir('GET', '/sucursales/autorizadas', operador)).json().sucursales)
      .toEqual(expect.arrayContaining([expect.objectContaining({ id: '2' })]));
  });

  it('serializa desactivaciones y bajas de asignación que afectarían al último Administrador', async () => {
    const norte = await prueba.ingresar('admin-norte');
    const [sede, asignacion] = await Promise.all([
      prueba.pedir('DELETE', '/sucursales/1', admin),
      prueba.pedir('DELETE', '/sucursales/2/usuarios/2', norte),
    ]);
    expect([sede.statusCode, asignacion.statusCode]).toContain(409);
    const [activa, vigente] = await Promise.all([
      prueba.pedir('GET', '/acceso/sesion', admin),
      prueba.pedir('GET', '/acceso/sesion', norte),
    ]);
    expect([activa.statusCode, vigente.statusCode].sort()).toEqual([200, 401]);
    if (activa.statusCode === 200) {
      expect((await prueba.pedir('DELETE', '/sucursales/1/usuarios/1', admin)).statusCode).toBe(409);
    } else {
      expect((await prueba.pedir('DELETE', '/sucursales/2', norte)).statusCode).toBe(409);
    }
  });
});
