import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { contrasenaFicticia, cuentaPruebas, iniciarAdministracionDePruebas } from './administracion-pruebas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;

describe.runIf(Boolean(binarios))('administración de usuarios y perfiles con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let operador: string;

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    admin = await prueba.ingresar('admin-centro');
    operador = await prueba.ingresar('operador');
  }, 55_000);
  afterAll(async () => prueba?.cerrar());

  async function perfil(codigo: string) {
    const [fila] = await prueba.db.query<{ id: string }[]>('SELECT CAST(id AS CHAR) AS id FROM perfiles WHERE codigo = ?', [codigo]);
    return fila.id;
  }

  it('protege el acceso directo y permite altas, edición, consulta, filtros y paginación', async () => {
    expect((await prueba.pedir('GET', '/usuarios', operador)).statusCode).toBe(403);
    expect((await prueba.pedir('POST', '/perfiles', operador, { codigo: 'privado', nombre: 'Privado' })).statusCode).toBe(403);
    expect((await prueba.pedir('GET', '/usuarios')).statusCode).toBe(401);
    const creado = await prueba.pedir('POST', '/perfiles', admin, { codigo: 'auxiliar', nombre: 'Auxiliar' });
    expect(creado.statusCode).toBe(201);
    const perfilId = creado.json().id;
    expect((await prueba.pedir('POST', '/perfiles', admin, { codigo: 'Auxiliar', nombre: 'Duplicado' })).statusCode).toBe(409);
    const datos = { nombreUsuario: 'empleada', nombre: 'Empleada de prueba', perfilId, contrasena: contrasenaFicticia };
    const alta = await prueba.pedir('POST', '/usuarios', admin, datos);
    expect(alta.statusCode).toBe(201);
    const usuario = alta.json();
    expect(usuario).toMatchObject({ nombreUsuario: 'empleada', perfil: { id: perfilId }, activo: true });
    expect(alta.payload).not.toMatch(/contrasena|hash|token/);
    expect((await prueba.pedir('POST', '/usuarios', admin, { ...datos, nombreUsuario: 'EMPLEADA' })).statusCode).toBe(409);
    expect((await prueba.pedir('POST', '/usuarios', admin, { ...datos, perfilId: '0' })).statusCode).toBe(400);
    expect((await prueba.pedir('PATCH', '/usuarios/' + usuario.id, admin, { nombre: 'Empleada editada' })).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/usuarios/' + usuario.id, admin)).json().nombre).toBe('Empleada editada');
    const filtrada = (await prueba.pedir('GET', `/usuarios?busqueda=editada&activo=true&perfilId=${perfilId}&limite=1`, admin)).json();
    expect(filtrada).toMatchObject({ total: 1, pagina: 1, limite: 1, usuarios: [{ id: usuario.id }] });
    expect((await prueba.pedir('GET', '/usuarios?pagina=0', admin)).statusCode).toBe(400);
    expect((await prueba.pedir('DELETE', '/usuarios/' + usuario.id, admin)).statusCode).toBe(204);
    expect((await prueba.pedir('GET', '/usuarios/' + usuario.id, admin)).json().activo).toBe(false);
  });

  it('administra reglas sin permitir escalamiento y protege el perfil de sistema', async () => {
    const administrador = await perfil('administrador');
    const vendedor = await perfil('vendedor');
    expect((await prueba.pedir('PATCH', '/perfiles/' + administrador, admin, { nombre: 'Otro' })).statusCode).toBe(403);
    expect((await prueba.pedir('DELETE', '/perfiles/' + administrador, admin)).statusCode).toBe(403);
    expect((await prueba.pedir('POST', '/perfiles', admin, { codigo: 'Administrador', nombre: 'Duplicado' })).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/costos.consultar', operador, { efecto: 'conceder' })).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/usuarios.administrar', admin, { efecto: 'conceder' })).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', '/usuarios/1/permisos/costos.consultar', admin, { efecto: 'denegar' })).statusCode).toBe(403);
    expect((await prueba.pedir('PUT', `/perfiles/${vendedor}/permisos/costos.consultar`, admin, { efecto: 'conceder' })).statusCode).toBe(200);
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/costos.consultar', admin, { efecto: 'denegar' })).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/usuarios/3/permisos', admin)).json()).toEqual({ permisos: [{ permiso: 'costos.consultar', efecto: 'denegar' }] });
    expect((await prueba.pedir('PUT', '/usuarios/3/permisos/costos.consultar', admin, { efecto: null })).json().cambiado).toBe(true);
    expect((await prueba.pedir('GET', '/usuarios/3', operador)).statusCode).toBe(403);
  });

  it('revoca sesiones por cambio de credencial, perfil, desactivación y baja del perfil', async () => {
    const vendedor = await perfil('vendedor');
    const personalizado = await prueba.pedir('POST', '/perfiles', admin, { codigo: 'temporal', nombre: 'Temporal' });
    const perfilId = personalizado.json().id;
    const alta = await prueba.pedir('POST', '/usuarios', admin, {
      nombreUsuario: 'revocable', nombre: 'Revocable', perfilId: vendedor, contrasena: contrasenaFicticia,
    });
    expect(alta.statusCode).toBe(201);
    const id = alta.json().id;
    await prueba.db.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (?, 1)', [id]);
    const anterior = await prueba.ingresar('revocable');
    const otra = await prueba.ingresar('revocable');
    const clave = 'nueva clave ficticia';
    const cambio = await prueba.pedir('PATCH', '/usuarios/' + id, admin, { contrasena: clave });
    expect(cambio.statusCode).toBe(200);
    for (const cookie of [anterior, otra]) expect((await prueba.pedir('GET', '/acceso/sesion', cookie)).statusCode).toBe(401);
    const actual = await prueba.ingresar('revocable', '1', clave);
    expect((await prueba.pedir('PATCH', '/usuarios/' + id, admin, { perfilId })).statusCode).toBe(200);
    expect((await prueba.pedir('GET', '/acceso/sesion', actual)).statusCode).toBe(401);
    const conPerfil = await prueba.ingresar('revocable', '1', clave);
    expect((await prueba.pedir('DELETE', '/perfiles/' + perfilId, admin)).statusCode).toBe(204);
    expect((await prueba.pedir('GET', '/acceso/sesion', conPerfil)).statusCode).toBe(401);
    expect((await prueba.pedir('PATCH', '/usuarios/' + id, admin, { perfilId: vendedor })).statusCode).toBe(200);
    const final = await prueba.ingresar('revocable', '1', clave);
    expect((await prueba.pedir('DELETE', '/usuarios/' + id, admin)).statusCode).toBe(204);
    expect((await prueba.pedir('GET', '/acceso/sesion', final)).statusCode).toBe(401);
    const [sesiones] = await prueba.db.query<{ total: bigint; revocadas: bigint }[]>(
      'SELECT COUNT(*) AS total, COUNT(revocada_en) AS revocadas FROM sesiones WHERE usuario_id = ?', [id]);
    expect(Number(sesiones.total)).toBe(5);
    expect(sesiones.revocadas).toBe(sesiones.total);
    const [evento] = await prueba.db.query<{ detalle: string }[]>(
      'SELECT CAST(detalle AS CHAR) AS detalle FROM eventos_auditoria WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, \'$.idSolicitud\')) = ?',
      [cambio.headers['x-request-id']]);
    expect(JSON.parse(evento.detalle)).toEqual({ idSolicitud: cambio.headers['x-request-id'], operacion: 'edicion', campos: ['credencial'] });
  });

  it('revierte las modificaciones si la auditoría falla', async () => {
    await prueba.db.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      expect((await prueba.pedir('POST', '/perfiles', admin, { codigo: 'revertir', nombre: 'Revertir' })).statusCode).toBe(500);
      expect(await prueba.db.query("SELECT id FROM perfiles WHERE codigo = 'revertir'")).toHaveLength(0);
    } finally {
      await prueba.db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
  });

  it('serializa la degradación y desactivación concurrentes para conservar un Administrador operativo', async () => {
    const norte = await prueba.ingresar('admin-norte');
    const vendedor = await perfil('vendedor');
    const [desactivado, degradado] = await Promise.all([
      prueba.pedir('DELETE', '/usuarios/1', admin),
      prueba.pedir('PATCH', '/usuarios/2', norte, { perfilId: vendedor }),
    ]);
    expect([desactivado.statusCode, degradado.statusCode]).toContain(409);
    expect(desactivado.statusCode === 204 || degradado.statusCode === 200).toBe(true);
    const [restante] = await prueba.db.query<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM usuarios u
      JOIN perfiles p ON p.id = u.perfil_id WHERE p.codigo = 'administrador' AND u.activo = 1`);
    expect(Number(restante.total)).toBe(1);
  });
});
