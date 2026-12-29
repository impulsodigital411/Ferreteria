import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crearConexion } from '../../infraestructura/conexion.js';
import { registrarEventoAuditoria } from '../../servicios/auditoria.js';
import { construirServidor } from '../../servidor.js';
import { crearHashContrasena } from '../acceso/contrasenas.js';
import { iniciarMariaDbDePruebas } from '../acceso/mariadb-pruebas.js';
import type { CambioPermiso } from './asignaciones.js';
import type { ClavePermiso, EfectoPermiso } from './catalogo.js';
import { resolverEfecto } from './evaluador.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const contrasenaFicticia = 'frase de permiso de prueba';
const origen = 'http://127.0.0.1:5173';
const cabeceras = { origin: origen, 'x-proteccion-csrf': '1' };
const cuentaPruebas = "'acceso_pruebas'@'127.0.0.1'";
type PeticionSucursal = FastifyRequest<{ Params: { sucursalId: string } }>;

it('aplica la regla individual, la del perfil y la denegación por defecto en ese orden', () => {
  expect(resolverEfecto(undefined)).toBe('denegar');
  expect(resolverEfecto({ individual: null, perfil: null })).toBe('denegar');
  expect(resolverEfecto({ individual: null, perfil: 'conceder' })).toBe('conceder');
  expect(resolverEfecto({ individual: 'conceder', perfil: 'denegar' })).toBe('conceder');
  expect(resolverEfecto({ individual: 'denegar', perfil: 'conceder' })).toBe('denegar');
});

describe.runIf(Boolean(binarios))('permisos y auditoría con MariaDB local aislada', () => {
  let base: Awaited<ReturnType<typeof iniciarMariaDbDePruebas>>;
  let servidor: FastifyInstance;
  let datosIniciales: string;

  beforeAll(async () => {
    base = await iniciarMariaDbDePruebas(binarios!);
    datosIniciales = await readFile(new URL('../../../../../database/migraciones/004_cargar_perfiles_y_permisos.sql', import.meta.url), 'utf8');
    const administrador = base.administrador;
    for (const tabla of ['perfil_permisos', 'usuario_permisos']) {
      await administrador.query(`GRANT INSERT, UPDATE, DELETE ON ferreteria_mya.${tabla} TO ${cuentaPruebas}`);
    }
    await administrador.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    await administrador.query("INSERT INTO sucursales (id, codigo, nombre) VALUES (1, 'CENTRO', 'Centro'), (2, 'NORTE', 'Norte'), (3, 'SUR', 'Sur')");
    for (const [id, nombre, perfil] of [
      [1, 'admin-prueba', 'administrador'], [2, 'empleado-prueba', 'vendedor'],
      [3, 'encargado-prueba', 'encargado'], [4, 'deposito-prueba', 'deposito'],
    ] as const) {
      await administrador.query(`INSERT INTO usuarios (id, nombre_usuario, nombre, perfil_id, contrasena_hash)
        SELECT ?, ?, ?, id, ? FROM perfiles WHERE codigo = ?`, [id, nombre, nombre, await crearHashContrasena(contrasenaFicticia), perfil]);
    }
    await administrador.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (1, 1), (1, 2), (2, 1), (2, 2), (3, 1), (4, 1)');
  }, 55_000);

  async function iniciarServidor() {
    ({ servidor } = await construirServidor(base.configuracion));
    for (const [ruta, permiso] of [
      ['costos', 'costos.consultar'], ['ganancias', 'ganancias.consultar'], ['stock', 'inventario.consultar_otras_sucursales'],
      ['cobros', 'caja.cobrar'],
    ] as const) {
      servidor.get<{ Params: { sucursalId: string } }>(`/ensayo/${ruta}/:sucursalId`, {
        preHandler: servidor.permisos.exigir<PeticionSucursal>(permiso, (solicitud) => solicitud.params.sucursalId),
      }, async () => ({ autorizado: true }));
    }
    servidor.post<{ Body: CambioPermiso }>('/ensayo/permisos', async (solicitud, respuesta) => ({
      cambiado: await servidor.permisos.cambiarPermiso(solicitud, respuesta, solicitud.body),
    }));
    servidor.get('/ensayo/auditoria-global', {
      preHandler: servidor.permisos.exigir({ permiso: 'auditoria.consultar_global', vistaAuditoria: 'auditoria.consultar_avanzada' }),
    }, async () => ({ autorizado: true }));
    servidor.post('/ensayo/auditoria', async (solicitud, respuesta) => {
      await servidor.permisos.ejecutar(solicitud, respuesta, { permiso: 'inventario.ajustar' }, async (consultar, contexto) => {
        const evento = { tipo: 'inventario.ajustar', entidad: 'movimiento_inventario', referencia: '45',
          detalle: { token: 'dato-ficticio-que-se-descarta' } } as const;
        await registrarEventoAuditoria(consultar, contexto, evento);
      });
      return respuesta.code(204).send();
    });
  }

  beforeEach(async () => {
    await base.administrador.query('DELETE FROM perfil_permisos');
    await base.administrador.query('DELETE FROM usuario_permisos');
    await base.administrador.query('DELETE FROM configuraciones');
    await base.administrador.query(datosIniciales);
    await iniciarServidor();
  });
  afterEach(async () => servidor?.close());
  afterAll(async () => base?.cerrar());

  async function iniciarSesion(nombreUsuario: string, sucursalId = '1') {
    const respuesta = await servidor.inject({ method: 'POST', url: '/api/v1/acceso/login', headers: cabeceras,
      payload: { nombreUsuario, contrasena: contrasenaFicticia, sucursalId } });
    expect(respuesta.statusCode).toBe(200);
    const cookie = respuesta.headers['set-cookie'];
    if (typeof cookie !== 'string') throw new Error('Falta la cookie de la cuenta ficticia');
    return cookie.split(';', 1)[0];
  }

  async function consultarContexto(cookie: string) {
    const respuesta = await servidor.inject({ url: '/api/v1/acceso/contexto', headers: { ...cabeceras, cookie } });
    expect(respuesta.statusCode).toBe(200);
    return respuesta.json() as {
      sucursalActiva: { id: string };
      capacidades: Record<'proveedores' | 'compras' | 'comprasRegistrar' | 'comprasAdjuntos'
        | 'inventario' | 'inventarioAjustar' | 'inventarioOtrasSucursales'
        | 'cajas' | 'cajasAdministrar' | 'cajaAbrir' | 'cajaRegistrarMovimiento' | 'cajaCerrar', boolean>;
    };
  }

  function visitar(ruta: string, cookie?: string) {
    return servidor.inject({ url: `/ensayo/${ruta}`, headers: cookie ? { ...cabeceras, cookie } : cabeceras });
  }

  function modificar(cookie: string, cambio: CambioPermiso) {
    return servidor.inject({ method: 'POST', url: '/ensayo/permisos', headers: { ...cabeceras, cookie }, payload: cambio });
  }

  async function idPerfil(codigo: string) {
    const [perfil] = await base.administrador.query<{ id: string }[]>('SELECT CAST(id AS CHAR) AS id FROM perfiles WHERE codigo = ?', [codigo]);
    return perfil.id;
  }

  async function asignar(capa: 'perfil' | 'usuario', permiso: ClavePermiso, efecto: EfectoPermiso, usuarioId = '2') {
    const [modulo, accion] = permiso.split('.');
    const tabla = capa === 'perfil' ? 'perfil_permisos' : 'usuario_permisos';
    const columna = capa === 'perfil' ? 'perfil_id' : 'usuario_id';
    const id = capa === 'perfil' ? await idPerfil('vendedor') : usuarioId;
    await base.administrador.query(`INSERT INTO ${tabla} (${columna}, permiso_id, efecto)
      SELECT CAST(? AS UNSIGNED), id, ? FROM permisos WHERE modulo = ? AND accion = ?
      ON DUPLICATE KEY UPDATE efecto = VALUES(efecto)`, [id, efecto, modulo, accion]);
  }

  function contarEventos(idSolicitud: string) {
    return base.administrador.query<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM eventos_auditoria
      WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [idSolicitud]);
  }

  it('concede el cobro a Vendedor y Encargado en su sede activa', async () => {
    const vendedor = await iniciarSesion('empleado-prueba');
    const encargado = await iniciarSesion('encargado-prueba');
    const deposito = await iniciarSesion('deposito-prueba');
    expect((await visitar('cobros/1', vendedor)).statusCode).toBe(200);
    expect((await visitar('cobros/1', encargado)).statusCode).toBe(200);
    expect((await visitar('cobros/1', deposito)).statusCode).toBe(403);
    expect((await visitar('cobros/2', vendedor)).statusCode).toBe(403);
  });

  it('expone capacidades limitadas de proveedores, compras e inventario y las recalcula al cambiar de sucursal', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    const administrador = await iniciarSesion('admin-prueba');
    const deposito = await iniciarSesion('deposito-prueba');
    const inicial = await consultarContexto(empleado);
    expect(inicial).toMatchObject({
      sucursalActiva: { id: '1' },
      capacidades: {
        proveedores: false, compras: false, comprasRegistrar: false, comprasAdjuntos: false,
        inventario: true, inventarioAjustar: false, inventarioOtrasSucursales: true,
        cajas: true, cajasAdministrar: false, cajaAbrir: false, cajaRegistrarMovimiento: false, cajaCerrar: false,
      },
    });
    expect((await consultarContexto(deposito)).capacidades).toMatchObject({
      cajas: false, cajasAdministrar: false, cajaAbrir: false, cajaRegistrarMovimiento: false, cajaCerrar: false,
    });
    expect((await consultarContexto(administrador)).capacidades).toMatchObject({
      proveedores: true, compras: true, comprasRegistrar: true, comprasAdjuntos: true,
      inventario: true, inventarioAjustar: true, inventarioOtrasSucursales: true,
      cajas: true, cajasAdministrar: true, cajaAbrir: true, cajaRegistrarMovimiento: true, cajaCerrar: true,
    });

    for (const permiso of ['proveedores.editar', 'compras.consultar', 'compras.registrar',
      'compras.consultar_adjuntos', 'auditoria.consultar_avanzada', 'inventario.ajustar',
      'configuraciones.editar', 'caja.abrir', 'caja.cerrar', 'caja.registrar_movimiento'] as const) {
      await asignar('perfil', permiso, 'conceder');
    }
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({
      proveedores: true, compras: true, comprasRegistrar: true, comprasAdjuntos: true,
      inventario: true, inventarioAjustar: true, inventarioOtrasSucursales: true,
      cajas: true, cajasAdministrar: true, cajaAbrir: true, cajaRegistrarMovimiento: true, cajaCerrar: true,
    });
    await asignar('usuario', 'auditoria.consultar_avanzada', 'denegar');
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({ comprasAdjuntos: false, compras: true });
    await asignar('usuario', 'compras.registrar', 'denegar');
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({ comprasRegistrar: false, compras: true });
    await asignar('usuario', 'configuraciones.editar', 'denegar');
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({ cajasAdministrar: false, cajas: true });
    await asignar('usuario', 'caja.registrar_movimiento', 'denegar');
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({ cajaRegistrarMovimiento: false, cajas: true });

    const cambio = await servidor.inject({ method: 'PATCH', url: '/api/v1/sucursales/activa',
      headers: { ...cabeceras, cookie: empleado }, payload: { sucursalId: '2' } });
    expect(cambio.statusCode).toBe(200);
    expect(await consultarContexto(empleado)).toMatchObject({
      sucursalActiva: { id: '2' },
      capacidades: {
        proveedores: true, compras: true, comprasRegistrar: false, comprasAdjuntos: false,
        inventario: true, inventarioAjustar: true, inventarioOtrasSucursales: true,
      },
    });
    await asignar('usuario', 'inventario.consultar', 'denegar');
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({
      inventario: false, inventarioAjustar: true, inventarioOtrasSucursales: false,
    });
    for (const permiso of ['caja.cobrar', 'caja.abrir', 'caja.cerrar', 'caja.registrar_movimiento'] as const) {
      await asignar('usuario', permiso, 'denegar');
    }
    expect((await consultarContexto(empleado)).capacidades).toMatchObject({
      cajas: false, cajasAdministrar: false, cajaAbrir: false, cajaRegistrarMovimiento: false, cajaCerrar: false,
    });
  });

  it('exige sesión y permiso separado para costos y ganancias en el acceso directo', async () => {
    expect((await visitar('costos/1')).statusCode).toBe(401);
    const empleado = await iniciarSesion('empleado-prueba');
    expect((await visitar('costos/1', empleado)).statusCode).toBe(403);
    await asignar('perfil', 'costos.consultar', 'conceder');
    expect((await visitar('costos/1', empleado)).statusCode).toBe(200);
    expect((await visitar('ganancias/1', empleado)).statusCode).toBe(403);
    await asignar('usuario', 'costos.consultar', 'denegar');
    expect((await visitar('costos/1', empleado)).statusCode).toBe(403);
  });

  it('aplica una concesión individual sobre la denegación del perfil durante la sesión', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    await asignar('perfil', 'costos.consultar', 'denegar');
    expect((await visitar('costos/1', empleado)).statusCode).toBe(403);
    await asignar('usuario', 'costos.consultar', 'conceder');
    expect((await visitar('costos/1', empleado)).statusCode).toBe(200);
  });

  it('cambia permisos sobre una sesión vigente y audita el cambio una vez', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    const administrador = await iniciarSesion('admin-prueba');
    const permiso = { destino: 'perfil', id: await idPerfil('vendedor'), permiso: 'costos.consultar', efecto: 'conceder' } as const;
    const concedido = await modificar(administrador, permiso);
    expect(concedido.statusCode).toBe(200);
    expect(concedido.json()).toEqual({ cambiado: true });
    expect((await visitar('costos/1', empleado)).statusCode).toBe(200);

    const repetido = await modificar(administrador, permiso);
    expect(repetido.json()).toEqual({ cambiado: false });
    expect(Number((await contarEventos(String(repetido.headers['x-request-id'])))[0].total)).toBe(0);
    const retirado = await modificar(administrador, { ...permiso, efecto: null });
    expect(retirado.json()).toEqual({ cambiado: true });
    expect((await visitar('costos/1', empleado)).statusCode).toBe(403);

    const [evento] = await base.administrador.query<{ usuario: string; sucursal_id: null; referencia: string; detalle: string }[]>(`
      SELECT CAST(usuario_id AS CHAR) AS usuario, sucursal_id, referencia, CAST(detalle AS CHAR) AS detalle
      FROM eventos_auditoria WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [concedido.headers['x-request-id']]);
    expect(evento).toMatchObject({ usuario: '1', sucursal_id: null, referencia: permiso.id });
    expect(JSON.parse(evento.detalle)).toEqual({ idSolicitud: concedido.headers['x-request-id'], permiso: permiso.permiso, anterior: null, nuevo: 'conceder' });
  });

  it('reserva la administración y protege el perfil y los usuarios Administrador', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    const administrador = await iniciarSesion('admin-prueba');
    const cambio = { destino: 'usuario', id: '2', permiso: 'ganancias.consultar', efecto: 'conceder' } as const;
    expect((await modificar(empleado, cambio)).statusCode).toBe(403);
    await asignar('usuario', 'permisos.administrar', 'conceder');
    expect((await modificar(empleado, cambio)).statusCode).toBe(403);
    expect((await modificar(administrador, { ...cambio, permiso: 'permisos.administrar' })).statusCode).toBe(403);
    expect((await modificar(administrador, { ...cambio, permiso: 'sucursales.reasignar' })).statusCode).toBe(403);
    expect((await modificar(administrador, { ...cambio, id: '1' })).statusCode).toBe(403);
    expect((await modificar(administrador, { ...cambio, destino: 'perfil', id: await idPerfil('administrador') })).statusCode).toBe(403);
    await asignar('usuario', 'ganancias.consultar', 'denegar', '1');
    expect((await visitar('ganancias/1', administrador)).statusCode).toBe(200);
    expect((await visitar('ganancias/1', empleado)).statusCode).toBe(403);
  });

  it('aísla costos por sucursal y limita la excepción a stock externo autorizado', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    const administrador = await iniciarSesion('admin-prueba');
    await asignar('perfil', 'costos.consultar', 'conceder');
    expect((await visitar('costos/2', empleado)).statusCode).toBe(403);
    expect((await visitar('costos/2', administrador)).statusCode).toBe(403);
    expect((await visitar('stock/2', empleado)).statusCode).toBe(200);
    await asignar('usuario', 'inventario.consultar', 'denegar');
    expect((await visitar('stock/2', empleado)).statusCode).toBe(403);
    await asignar('usuario', 'inventario.consultar', 'conceder');
    expect((await visitar('stock/2', empleado)).statusCode).toBe(200);
    expect((await visitar('stock/3', empleado)).statusCode).toBe(403);

    const clave = 'inventario.consulta_otras_sucursales';
    await base.administrador.query("INSERT INTO configuraciones (sucursal_id, clave, valor) VALUES (NULL, ?, 'false')", [clave]);
    expect((await visitar('stock/2', empleado)).statusCode).toBe(403);
    await base.administrador.query("INSERT INTO configuraciones (sucursal_id, clave, valor) VALUES (1, ?, 'true')", [clave]);
    expect((await visitar('stock/2', empleado)).statusCode).toBe(200);
    await base.administrador.query("UPDATE configuraciones SET valor = '\"true\"' WHERE sucursal_id = 1 AND clave = ?", [clave]);
    expect((await visitar('stock/2', empleado)).statusCode).toBe(403);
  });

  it('revalida la asignación de la sucursal activa en cada solicitud', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    await asignar('perfil', 'costos.consultar', 'conceder');
    expect((await visitar('costos/1', empleado)).statusCode).toBe(200);
    await base.administrador.query('UPDATE usuario_sucursales SET revocada_en = UTC_TIMESTAMP(6) WHERE usuario_id = 2 AND sucursal_id = 1');
    try {
      expect((await visitar('costos/1', empleado)).statusCode).toBe(401);
    } finally {
      await base.administrador.query('UPDATE usuario_sucursales SET revocada_en = NULL WHERE usuario_id = 2 AND sucursal_id = 1');
    }
  });

  it('exige el permiso de la vista y el alcance global para consultar auditoría global', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    await asignar('perfil', 'auditoria.consultar_global', 'conceder');
    await asignar('perfil', 'auditoria.consultar_simple', 'conceder');
    expect((await visitar('auditoria-global', empleado)).statusCode).toBe(403);
    await asignar('perfil', 'auditoria.consultar_avanzada', 'conceder');
    expect((await visitar('auditoria-global', empleado)).statusCode).toBe(200);
  });

  it('revierte el cambio de permisos si MariaDB rechaza el evento de auditoría', async () => {
    const administrador = await iniciarSesion('admin-prueba');
    await base.administrador.query(`REVOKE INSERT ON ferreteria_mya.eventos_auditoria FROM ${cuentaPruebas}`);
    try {
      const respuesta = await modificar(administrador, { destino: 'usuario', id: '2', permiso: 'costos.consultar', efecto: 'conceder' });
      expect(respuesta.statusCode).toBe(500);
      const [cambio] = await base.administrador.query<{ total: bigint }[]>('SELECT COUNT(*) AS total FROM usuario_permisos WHERE usuario_id = 2');
      expect(Number(cambio.total)).toBe(0);
      expect(Number((await contarEventos(String(respuesta.headers['x-request-id'])))[0].total)).toBe(0);
    } finally {
      await base.administrador.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    }
  });

  it('registra actor, sede, fecha y referencia sin aceptar detalles libres y conserva la inmutabilidad', async () => {
    const empleado = await iniciarSesion('empleado-prueba');
    await asignar('perfil', 'inventario.ajustar', 'conceder');
    const respuesta = await servidor.inject({ method: 'POST', url: '/ensayo/auditoria', headers: { ...cabeceras, cookie: empleado } });
    expect(respuesta.statusCode).toBe(204);
    const [evento] = await base.administrador.query<{
      id: string; usuario: string; sucursal: string; segundos: bigint; referencia: string; detalle: string;
    }[]>(`SELECT CAST(id AS CHAR) AS id, CAST(usuario_id AS CHAR) AS usuario, CAST(sucursal_id AS CHAR) AS sucursal,
      TIMESTAMPDIFF(SECOND, ocurrido_en, UTC_TIMESTAMP(6)) AS segundos, referencia, CAST(detalle AS CHAR) AS detalle
      FROM eventos_auditoria WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [respuesta.headers['x-request-id']]);
    expect(evento).toMatchObject({ usuario: '2', sucursal: '1', referencia: '45' });
    expect(Number(evento.segundos)).toBeGreaterThanOrEqual(0);
    expect(Number(evento.segundos)).toBeLessThan(20);
    expect(JSON.parse(evento.detalle)).toEqual({ idSolicitud: respuesta.headers['x-request-id'] });
    await expect(base.administrador.query('UPDATE eventos_auditoria SET referencia = ? WHERE id = CAST(? AS UNSIGNED)', ['46', evento.id]))
      .rejects.toMatchObject({ sqlState: '45000' });
    await expect(base.administrador.query('DELETE FROM eventos_auditoria WHERE id = CAST(? AS UNSIGNED)', [evento.id]))
      .rejects.toMatchObject({ sqlState: '45000' });
  });

  it('rechaza la auditoría fuera de una transacción', async () => {
    const conexion = crearConexion(base.configuracion.baseDatos, () => {});
    try {
      await expect(registrarEventoAuditoria(conexion.consultar, { usuarioId: '2', sucursalId: '1', idSolicitud: randomUUID() },
        { tipo: 'inventario.ajustar', entidad: 'movimiento_inventario', referencia: '45' })).rejects.toThrow('transacción activa');
    } finally {
      await conexion.cerrar();
    }
  });
});
