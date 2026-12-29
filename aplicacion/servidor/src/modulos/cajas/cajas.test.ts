import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { iniciarAdministracionDePruebas } from '../usuarios/administracion-pruebas.js';
import { registrarMovimientoCajaVinculado } from './cajas.js';

const binarios = process.env.FERRETERIA_PRUEBAS_MARIADB_BIN;
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

describe.runIf(Boolean(binarios))('cajas, sesiones, movimientos y arqueos con MariaDB aislada', () => {
  let prueba: Awaited<ReturnType<typeof iniciarAdministracionDePruebas>>;
  let admin: string;
  let adminNorte: string;
  let secuencia = 0;

  beforeAll(async () => {
    prueba = await iniciarAdministracionDePruebas(binarios!);
    prueba.api.post('/api/v1/ensayo-caja/movimiento', async (solicitud, respuesta) => {
      const cuerpo = solicitud.body as
        | { origen: 'venta'; sesionCajaId: string; pagoId: string; importe: string }
        | { origen: 'devolucion'; sesionCajaId: string; reintegroId: string; importe: string };
      const resultado = await prueba.api.permisos.ejecutar(solicitud, respuesta, { permiso: 'ventas.registrar' },
        async (consultar, contexto) => {
          const base = {
            contexto,
            sesionCajaId: cuerpo.sesionCajaId,
            usuarioId: contexto.usuarioId,
            medio: 'efectivo' as const,
            importe: BigInt(cuerpo.importe),
          };
          if (cuerpo.origen === 'venta') {
            return registrarMovimientoCajaVinculado(consultar, { ...base, origen: 'venta', pagoId: cuerpo.pagoId });
          }
          return registrarMovimientoCajaVinculado(consultar, {
            ...base, origen: 'devolucion', reintegroId: cuerpo.reintegroId,
          });
        });
      return respuesta.code(201).send(resultado);
    });
    admin = await prueba.ingresar('admin-centro', '1');
    adminNorte = await prueba.ingresar('admin-norte', '2');
  }, 55_000);

  afterEach(async () => {
    await prueba.db.query(`UPDATE sesiones_caja
      SET cerrada_por_id = 1, monto_declarado = 0, cerrada_en = UTC_TIMESTAMP(6)
      WHERE cerrada_en IS NULL`);
    await prueba.db.query(`
      DELETE up FROM usuario_permisos AS up
      JOIN permisos AS p ON p.id = up.permiso_id
      WHERE up.usuario_id = 3
        AND (p.modulo = 'caja' OR (p.modulo = 'configuraciones' AND p.accion = 'editar'))`);
    await prueba.db.query(`UPDATE usuario_sucursales
      SET revocada_en = GREATEST(asignada_en, UTC_TIMESTAMP(6))
      WHERE usuario_id = 3 AND sucursal_id = 2 AND revocada_en IS NULL`);
  });

  afterAll(async () => prueba?.cerrar());

  function nuevoCodigo(prefijo = 'CAJA') {
    secuencia += 1;
    return `${prefijo}-${secuencia}-${randomUUID().slice(0, 6)}`.toUpperCase();
  }

  async function crearCaja(
    cookie = admin, codigo = nuevoCodigo(), nombre = 'Caja de prueba',
  ) {
    const respuesta = await prueba.pedir('POST', '/cajas', cookie, { codigo, nombre });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json() as { id: string; sucursalId: string; codigo: string; nombre: string; activa: boolean };
  }

  function pedirConClave(
    metodo: 'POST' | 'PATCH' | 'GET', ruta: string, cookie: string, payload: object | undefined, clave: string,
  ) {
    return prueba.api.inject({
      method: metodo,
      url: `/api/v1${ruta}`,
      headers: { ...cabeceras, cookie, 'idempotency-key': clave },
      payload,
    });
  }

  async function otorgar(modulo: string, accion: string, efecto: 'conceder' | 'denegar' = 'conceder') {
    await prueba.db.query(`
      INSERT INTO usuario_permisos (usuario_id, permiso_id, efecto)
      SELECT 3, id, ? FROM permisos WHERE modulo = ? AND accion = ?
      ON DUPLICATE KEY UPDATE efecto = VALUES(efecto)`, [efecto, modulo, accion]);
  }

  async function quitarPermiso(modulo: string, accion: string) {
    await prueba.db.query(`
      DELETE up FROM usuario_permisos AS up
      JOIN permisos AS p ON p.id = up.permiso_id
      WHERE up.usuario_id = 3 AND p.modulo = ? AND p.accion = ?`, [modulo, accion]);
  }

  async function contar(tabla: string, condicion: string, parametros: unknown[]) {
    const [fila] = await prueba.db.query<{ total: bigint }[]>(
      `SELECT COUNT(*) AS total FROM ${tabla} WHERE ${condicion}`, parametros);
    return Number(fila.total);
  }

  async function ultimoEvento(entidad: string, referencia: string) {
    const [fila] = await prueba.db.query<{
      tipo: string; entidad: string; referencia: string; detalle: string; sucursal_id: string | null;
      usuario_id: string;
    }[]>(`SELECT tipo, entidad, referencia, CAST(detalle AS CHAR) AS detalle,
      CAST(sucursal_id AS CHAR) AS sucursal_id, CAST(usuario_id AS CHAR) AS usuario_id
      FROM eventos_auditoria WHERE entidad = ? AND referencia = ? ORDER BY id DESC LIMIT 1`, [entidad, referencia]);
    return fila;
  }

  async function eventoPorSolicitud(idSolicitud: string) {
    const [fila] = await prueba.db.query<{ tipo: string; entidad: string; referencia: string; detalle: string }[]>(`
      SELECT tipo, entidad, referencia, CAST(detalle AS CHAR) AS detalle
      FROM eventos_auditoria WHERE JSON_UNQUOTE(JSON_EXTRACT(detalle, '$.idSolicitud')) = ?`, [idSolicitud]);
    return fila;
  }

  it('administra cajas con configuraciones.editar, audita cambios y aísla por sucursal', async () => {
    const operador = await prueba.ingresar('operador', '1');
    expect((await prueba.pedir('GET', '/cajas', operador)).statusCode).toBe(200);
    await otorgar('caja', 'cobrar', 'denegar');
    expect((await prueba.pedir('GET', '/cajas', operador)).statusCode).toBe(403);
    await quitarPermiso('caja', 'cobrar');
    expect((await prueba.pedir('GET', '/cajas', operador)).statusCode).toBe(200);
    expect((await prueba.pedir('POST', '/cajas', operador, { codigo: 'SIN-PERMISO', nombre: 'No autorizada' })).statusCode)
      .toBe(403);

    const codigo = nuevoCodigo('PRINCIPAL');
    const creada = await prueba.pedir('POST', '/cajas', admin, { codigo: codigo.toLowerCase(), nombre: 'Caja Principal' });
    expect(creada.statusCode).toBe(201);
    expect(creada.headers.location).toBe(`/api/v1/cajas/${creada.json().id}`);
    expect(creada.json()).toMatchObject({
      sucursalId: '1', codigo: codigo.toUpperCase(), nombre: 'Caja Principal', activa: true,
    });
    const caja = creada.json() as { id: string; codigo: string };
    const eventoAlta = await ultimoEvento('caja', caja.id);
    expect(eventoAlta).toMatchObject({
      tipo: 'configuraciones.editar', entidad: 'caja', referencia: caja.id, sucursal_id: '1', usuario_id: '1',
    });
    expect(JSON.parse(eventoAlta.detalle)).toEqual({
      idSolicitud: expect.stringMatching(/^[0-9a-f-]{36}$/), operacion: 'alta',
    });

    for (const cuerpo of [
      { codigo: '', nombre: 'Vacía' }, { codigo: 'con espacio', nombre: 'Inválida' },
      { codigo: 'VALIDO', nombre: '' }, { codigo: 'VALIDO', nombre: 'Extra', extra: 1 }, { codigo: 'SOLO' },
    ]) {
      expect((await prueba.pedir('POST', '/cajas', admin, cuerpo)).statusCode).toBe(400);
    }
    expect((await prueba.pedir('POST', '/cajas', admin, { codigo, nombre: 'Duplicada' })).statusCode).toBe(409);
    const cajaNorte = await crearCaja(adminNorte, codigo, 'Mismo código en Norte');

    const listado = await prueba.pedir('GET', `/cajas?busqueda=${encodeURIComponent(codigo)}`, admin);
    expect(listado.statusCode).toBe(200);
    expect(listado.json()).toMatchObject({ sucursalId: '1', total: 1, cajas: [{ id: caja.id }] });
    const inactivas = await prueba.pedir('GET', '/cajas?activo=false&limite=100', admin);
    expect(inactivas.json().cajas.every((fila: { activa: boolean }) => !fila.activa)).toBe(true);
    for (const consulta of ['activo=si', 'pagina=0', 'limite=101', 'extra=1']) {
      expect((await prueba.pedir('GET', `/cajas?${consulta}`, admin)).statusCode).toBe(400);
    }
    expect((await prueba.pedir('GET', `/cajas/${caja.id}`, admin)).statusCode).toBe(200);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}`, adminNorte)).statusCode).toBe(404);
    expect((await prueba.pedir('GET', '/cajas/0', admin)).statusCode).toBe(400);
    expect((await prueba.pedir('GET', '/cajas/999999', admin)).statusCode).toBe(404);

    const editada = await prueba.pedir('PATCH', `/cajas/${caja.id}`, admin, { nombre: 'Caja Renombrada' });
    expect(editada.statusCode).toBe(200);
    expect(editada.json().nombre).toBe('Caja Renombrada');
    const eventoEdicion = await ultimoEvento('caja', caja.id);
    expect(JSON.parse(eventoEdicion.detalle)).toMatchObject({ operacion: 'edicion', campos: ['nombre'] });

    await otorgar('configuraciones', 'editar');
    const editadaOperador = await prueba.pedir('PATCH', `/cajas/${caja.id}`, operador, { nombre: 'Renombrada por operador' });
    expect(editadaOperador.statusCode).toBe(200);
    expect((await prueba.pedir('PATCH', `/cajas/${caja.id}`, adminNorte, { nombre: 'No permitido' })).statusCode).toBe(404);
    const creadaOperador = await prueba.pedir('POST', '/cajas', operador, {
      codigo: nuevoCodigo('OPERADOR'), nombre: 'Caja de operador',
    });
    expect(creadaOperador.statusCode).toBe(201);
    expect(creadaOperador.json().sucursalId).toBe('1');

    const segunda = await crearCaja(admin, nuevoCodigo('SEGUNDA'));
    expect((await prueba.pedir('PATCH', `/cajas/${caja.id}`, admin, { codigo: segunda.codigo })).statusCode).toBe(409);
    expect((await prueba.pedir('PATCH', `/cajas/${caja.id}`, admin, {})).statusCode).toBe(400);
    expect((await prueba.pedir('PATCH', `/cajas/${caja.id}`, admin, { activa: 'false' })).statusCode).toBe(400);

    expect((await prueba.pedir('DELETE', `/cajas/${caja.id}`, admin)).statusCode).toBe(204);
    const desactivada = await prueba.pedir('GET', `/cajas/${caja.id}`, admin);
    expect(desactivada.json().activa).toBe(false);
    const eventoBaja = await ultimoEvento('caja', caja.id);
    expect(JSON.parse(eventoBaja.detalle)).toMatchObject({ operacion: 'desactivacion', campos: ['activa'] });
    expect((await prueba.pedir('DELETE', `/cajas/${caja.id}`, admin)).statusCode).toBe(204);
    const reactivada = await prueba.pedir('PATCH', `/cajas/${caja.id}`, admin, { activa: true });
    expect(reactivada.statusCode).toBe(200);
    expect(reactivada.json().activa).toBe(true);

    expect(cajaNorte.sucursalId).toBe('2');
    expect((await prueba.pedir('GET', `/cajas/${cajaNorte.id}`, admin)).statusCode).toBe(404);
  }, 30_000);

  it('abre sesiones con idempotencia, concurrencia, permisos y aislamiento', async () => {
    const caja = await crearCaja(admin, nuevoCodigo('APERTURA'), 'Caja Apertura');
    const cajaNorte = await crearCaja(adminNorte, nuevoCodigo('NORTE'), 'Caja Norte');
    const cajaInactiva = await crearCaja(admin, nuevoCodigo('INACTIVA'), 'Caja Inactiva');
    expect((await prueba.pedir('PATCH', `/cajas/${cajaInactiva.id}`, admin, { activa: false })).statusCode).toBe(200);
    const operador = await prueba.ingresar('operador', '1');

    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador, { fondoInicial: '100' }, `aper-${randomUUID()}`)).statusCode)
      .toBe(403);
    await otorgar('caja', 'abrir');

    const clave = `aper-${randomUUID()}`;
    for (const cuerpo of [{ fondoInicial: '100' }, { fondoInicial: '100', extra: true }]) {
      expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones`, operador, cuerpo)).statusCode).toBe(400);
    }
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador,
      { fondoInicial: '100', claveIdempotencia: `${clave}-cuerpo` }, clave)).statusCode).toBe(400);
    for (const fondoInicial of ['-1', '1.001', 'abc', '']) {
      expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador,
        { fondoInicial }, `aper-${randomUUID()}`)).statusCode).toBe(400);
    }
    expect((await pedirConClave('POST', '/cajas/999999/sesiones', operador,
      { fondoInicial: '100' }, `aper-${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedirConClave('POST', `/cajas/${cajaNorte.id}/sesiones`, operador,
      { fondoInicial: '100' }, `aper-${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedirConClave('POST', `/cajas/${cajaInactiva.id}/sesiones`, operador,
      { fondoInicial: '100' }, `aper-${randomUUID()}`)).statusCode).toBe(409);

    const abierta = await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador,
      { fondoInicial: '500', claveIdempotencia: clave }, clave);
    expect(abierta.statusCode).toBe(201);
    const sesion = abierta.json() as { id: string; cajaId: string; estado: string; fondoInicial: string };
    expect(abierta.headers.location).toBe(`/api/v1/cajas/${caja.id}/sesiones/${sesion.id}`);
    expect(sesion).toMatchObject({
      cajaId: caja.id, estado: 'abierta', fondoInicial: '500.00',
      caja: { id: caja.id, codigo: caja.codigo, nombre: 'Caja Apertura' },
      sucursalId: '1', abiertaPor: { id: '3' }, cerradaEn: null, cerradaPor: null, montoDeclarado: null,
    });
    expect(abierta.json().abiertaEn).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
    expect(await contar('sesiones_caja', 'caja_id = CAST(? AS UNSIGNED)', [caja.id])).toBe(1);
    expect(await contar('solicitudes_idempotentes', "operacion = 'caja_abrir' AND clave = ?", [clave])).toBe(1);
    const eventoApertura = await ultimoEvento('sesion_caja', sesion.id);
    expect(eventoApertura).toMatchObject({ tipo: 'caja.abrir', sucursal_id: '1', usuario_id: '3' });
    expect(JSON.parse(eventoApertura.detalle)).toMatchObject({ operacion: 'alta' });

    const repetida = await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador,
      { fondoInicial: '500', claveIdempotencia: clave }, clave);
    expect(repetida.statusCode).toBe(201);
    expect(repetida.json().id).toBe(sesion.id);
    expect(await contar('sesiones_caja', 'caja_id = CAST(? AS UNSIGNED)', [caja.id])).toBe(1);
    expect(await contar('eventos_auditoria', "entidad = 'sesion_caja' AND referencia = ?", [sesion.id])).toBe(1);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador,
      { fondoInicial: '400', claveIdempotencia: clave }, clave)).statusCode).toBe(409);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones`, operador,
      { fondoInicial: '500' }, `aper-${randomUUID()}`)).statusCode).toBe(409);
    expect(await contar('sesiones_caja', 'caja_id = CAST(? AS UNSIGNED)', [caja.id])).toBe(1);

    const cajaConcurrente = await crearCaja(admin, nuevoCodigo('CONC'), 'Caja Concurrente');
    const claveConcurrente = `aper-${randomUUID()}`;
    const cuerpoConcurrente = { fondoInicial: '25', claveIdempotencia: claveConcurrente };
    const [concurrenteA, concurrenteB] = await Promise.all([
      prueba.pedir('POST', `/cajas/${cajaConcurrente.id}/sesiones`, operador, cuerpoConcurrente),
      prueba.pedir('POST', `/cajas/${cajaConcurrente.id}/sesiones`, operador, cuerpoConcurrente),
    ]);
    expect([concurrenteA.statusCode, concurrenteB.statusCode]).toEqual([201, 201]);
    expect(concurrenteA.json().id).toBe(concurrenteB.json().id);
    expect(await contar('sesiones_caja', 'caja_id = CAST(? AS UNSIGNED)', [cajaConcurrente.id])).toBe(1);
    expect(await contar('solicitudes_idempotentes',
      "operacion = 'caja_abrir' AND clave = ?", [claveConcurrente])).toBe(1);

    const cajaCarrera = await crearCaja(admin, nuevoCodigo('CARRERA'), 'Caja Carrera');
    const [carreraAdmin, carreraOperador] = await Promise.all([
      pedirConClave('POST', `/cajas/${cajaCarrera.id}/sesiones`, admin,
        { fondoInicial: '15' }, `aper-${randomUUID()}`),
      pedirConClave('POST', `/cajas/${cajaCarrera.id}/sesiones`, operador,
        { fondoInicial: '20' }, `aper-${randomUUID()}`),
    ]);
    expect([carreraAdmin.statusCode, carreraOperador.statusCode].sort()).toEqual([201, 409]);
    expect(await contar('sesiones_caja',
      'caja_id = CAST(? AS UNSIGNED) AND cerrada_en IS NULL', [cajaCarrera.id])).toBe(1);

    const cajaHeader = await crearCaja(admin, nuevoCodigo('HEADER'), 'Caja Encabezado');
    const claveHeader = `aper-${randomUUID()}`;
    const abiertaHeader = await pedirConClave('POST', `/cajas/${cajaHeader.id}/sesiones`, operador,
      { fondoInicial: '20' }, claveHeader);
    expect(abiertaHeader.statusCode).toBe(201);
    expect(await contar('solicitudes_idempotentes', "operacion = 'caja_abrir' AND clave = ?", [claveHeader])).toBe(1);

    const listadoAbiertas = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones?estado=abierta`, operador);
    expect(listadoAbiertas.statusCode).toBe(200);
    expect(listadoAbiertas.json()).toMatchObject({
      sucursalId: '1', cajaId: caja.id, total: 1, sesiones: [{ id: sesion.id, estado: 'abierta' }],
    });
    const listadoCerradas = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones?estado=cerrada`, operador);
    expect(listadoCerradas.json().total).toBe(0);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones?estado=otro`, operador)).statusCode).toBe(400);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones?extra=1`, operador)).statusCode).toBe(400);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones`, adminNorte)).statusCode).toBe(404);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesion.id}`, operador)).statusCode).toBe(200);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesion.id}`, adminNorte)).statusCode).toBe(404);
    expect((await prueba.pedir('GET', `/cajas/${cajaNorte.id}/sesiones/${sesion.id}`, adminNorte)).statusCode).toBe(404);

    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesion.id}/cierre`, operador,
      { montoDeclarado: '500' }, `cierre-${randomUUID()}`)).statusCode).toBe(403);
  }, 40_000);

  it('registra movimientos, calcula resumen, arqueos y cierre inmutable con idempotencia', async () => {
    const caja = await crearCaja(admin, nuevoCodigo('VIDA'), 'Caja Ciclo');
    const cajaOtra = await crearCaja(admin, nuevoCodigo('OTRA'), 'Caja Otra');
    const operador = await prueba.ingresar('operador', '1');
    await otorgar('caja', 'abrir');
    const claveApertura = `aper-${randomUUID()}`;
    const apertura = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones`, operador, {
      fondoInicial: '500', claveIdempotencia: claveApertura,
    });
    expect(apertura.statusCode).toBe(201);
    const sesionId = apertura.json().id as string;

    const movimientoInicial = {
      tipo: 'ingreso', medio: 'efectivo', importe: '10.00', motivo: 'Prueba sin permiso', claveIdempotencia: `mov-${randomUUID()}`,
    };
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, movimientoInicial)).statusCode)
      .toBe(403);
    await otorgar('caja', 'registrar_movimiento');

    for (const cuerpo of [
      { tipo: 'ingreso', medio: 'efectivo', importe: '10', motivo: 'x' },
      { tipo: 'otro', medio: 'efectivo', importe: '10', motivo: 'x', claveIdempotencia: `mov-${randomUUID()}` },
      { tipo: 'ingreso', medio: 'cheque', importe: '10', motivo: 'x', claveIdempotencia: `mov-${randomUUID()}` },
      { tipo: 'ingreso', medio: 'efectivo', importe: '0', motivo: 'x', claveIdempotencia: `mov-${randomUUID()}` },
      { tipo: 'ingreso', medio: 'efectivo', importe: '-1', motivo: 'x', claveIdempotencia: `mov-${randomUUID()}` },
      { tipo: 'ingreso', medio: 'efectivo', importe: '1.001', motivo: 'x', claveIdempotencia: `mov-${randomUUID()}` },
      { tipo: 'ingreso', medio: 'efectivo', importe: '10', motivo: '   ', claveIdempotencia: `mov-${randomUUID()}` },
      { tipo: 'ingreso', medio: 'efectivo', importe: '10', motivo: 'x', claveIdempotencia: `mov-${randomUUID()}`, extra: 1 },
    ]) {
      expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, cuerpo)).statusCode)
        .toBe(400);
    }
    const movimientoValido = { tipo: 'ingreso', medio: 'efectivo', importe: '1', motivo: 'x' };
    expect((await pedirConClave('POST', `/cajas/999999/sesiones/${sesionId}/movimientos`, operador,
      movimientoValido, `mov-${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedirConClave('POST', `/cajas/${cajaOtra.id}/sesiones/${sesionId}/movimientos`, operador,
      movimientoValido, `mov-${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/999999/movimientos`, operador,
      movimientoValido, `mov-${randomUUID()}`)).statusCode).toBe(404);

    const claveEfectivoIngreso = `mov-${randomUUID()}`;
    const ingresoEfectivo = { tipo: 'ingreso', medio: 'efectivo', importe: '100.50', motivo: 'Venta de contado', claveIdempotencia: claveEfectivoIngreso };
    const movEfectivo = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, ingresoEfectivo);
    expect(movEfectivo.statusCode).toBe(201);
    expect(movEfectivo.json()).toMatchObject({
      sesionCajaId: sesionId, tipo: 'ingreso', medio: 'efectivo', importe: '100.50', origen: 'manual',
      motivo: 'Venta de contado', pagoId: null, reintegroId: null, usuario: { id: '3' },
    });
    expect(await contar('movimientos_caja', 'sesion_caja_id = CAST(? AS UNSIGNED)', [sesionId])).toBe(1);
    const eventoMovimiento = await ultimoEvento('movimiento_caja', movEfectivo.json().id);
    expect(eventoMovimiento).toMatchObject({ tipo: 'caja.registrar_movimiento', sucursal_id: '1', usuario_id: '3' });
    expect(JSON.parse(eventoMovimiento.detalle)).toMatchObject({ operacion: 'alta' });

    const movEfectivoRepetido = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, ingresoEfectivo);
    expect(movEfectivoRepetido.statusCode).toBe(201);
    expect(movEfectivoRepetido.json().id).toBe(movEfectivo.json().id);
    expect(await contar('movimientos_caja', 'sesion_caja_id = CAST(? AS UNSIGNED)', [sesionId])).toBe(1);
    expect(await contar('eventos_auditoria', "entidad = 'movimiento_caja' AND referencia = ?", [movEfectivo.json().id])).toBe(1);
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador,
      { ...ingresoEfectivo, importe: '101.50' })).statusCode).toBe(409);

    const egresoEfectivo = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, {
      tipo: 'egreso', medio: 'efectivo', importe: '20.25', motivo: 'Compra de café', claveIdempotencia: `mov-${randomUUID()}`,
    });
    expect(egresoEfectivo.statusCode).toBe(201);

    const claveTransferencia = `mov-${randomUUID()}`;
    const cuerpoTransferencia = {
      tipo: 'ingreso', medio: 'transferencia', importe: '300', motivo: 'Transferencia cliente', claveIdempotencia: claveTransferencia,
    };
    const [transferenciaA, transferenciaB] = await Promise.all([
      prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, cuerpoTransferencia),
      prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, cuerpoTransferencia),
    ]);
    expect([transferenciaA.statusCode, transferenciaB.statusCode]).toEqual([201, 201]);
    expect(transferenciaA.json().id).toBe(transferenciaB.json().id);
    expect(await contar('movimientos_caja',
      "sesion_caja_id = CAST(? AS UNSIGNED) AND medio = 'transferencia'", [sesionId])).toBe(1);

    const [tarjetaA, tarjetaB] = await Promise.all([
      pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador,
        { tipo: 'ingreso', medio: 'tarjeta', importe: '25', motivo: 'Tarjeta cliente' }, `mov-${randomUUID()}`),
      pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador,
        { tipo: 'ingreso', medio: 'tarjeta', importe: '25', motivo: 'Tarjeta cliente' }, `mov-${randomUUID()}`),
    ]);
    expect([tarjetaA.statusCode, tarjetaB.statusCode]).toEqual([201, 201]);
    expect(tarjetaA.json().id).not.toBe(tarjetaB.json().id);
    const egresoTarjeta = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, {
      tipo: 'egreso', medio: 'tarjeta', importe: '40', motivo: 'Reverso de tarjeta', claveIdempotencia: `mov-${randomUUID()}`,
    });
    expect(egresoTarjeta.statusCode).toBe(201);

    const listadoEfectivo = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos?medio=efectivo`, operador);
    expect(listadoEfectivo.statusCode).toBe(200);
    expect(listadoEfectivo.json()).toMatchObject({ sesionCajaId: sesionId, total: 2 });
    expect(listadoEfectivo.json().movimientos).toHaveLength(2);
    expect(listadoEfectivo.json().movimientos.every((fila: { medio: string }) => fila.medio === 'efectivo')).toBe(true);
    const listadoTarjeta = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos?tipo=ingreso&medio=tarjeta`, operador);
    expect(listadoTarjeta.json().total).toBe(2);
    for (const consulta of ['tipo=otro', 'medio=cheque', 'origen=otro', 'pagina=0', 'limite=101', 'extra=1']) {
      expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos?${consulta}`, operador)).statusCode).toBe(400);
    }
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, adminNorte)).statusCode).toBe(404);
    expect((await prueba.pedir('GET', `/cajas/${cajaOtra.id}/sesiones/${sesionId}/movimientos`, operador)).statusCode).toBe(404);

    const resumenInicial = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/resumen`, operador);
    expect(resumenInicial.statusCode).toBe(200);
    expect(resumenInicial.json()).toMatchObject({
      sesion: { id: sesionId, estado: 'abierta' },
      medios: {
        efectivo: { fondoInicial: '500.00', ingresos: '100.50', egresos: '20.25', esperado: '580.25', cantidad: 2, arqueo: null },
        transferencia: { fondoInicial: '0.00', ingresos: '300.00', egresos: '0.00', esperado: '300.00', cantidad: 1, arqueo: null },
        tarjeta: { fondoInicial: '0.00', ingresos: '50.00', egresos: '40.00', esperado: '10.00', cantidad: 3, arqueo: null },
      },
      totales: { fondoInicial: '500.00', ingresos: '450.50', egresos: '60.25', esperado: '890.25' },
    });
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/resumen`, adminNorte)).statusCode).toBe(404);

    const cuerpoArqueoBase = { medio: 'efectivo', montoDeclarado: '580.25' };
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador,
      { ...cuerpoArqueoBase, claveIdempotencia: `arq-${randomUUID()}` })).statusCode).toBe(403);
    await otorgar('caja', 'cerrar');

    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, cuerpoArqueoBase)).statusCode)
      .toBe(400);
    for (const cuerpo of [
      { medio: 'cheque', montoDeclarado: '0', claveIdempotencia: `arq-${randomUUID()}` },
      { medio: 'efectivo', montoDeclarado: '-1', claveIdempotencia: `arq-${randomUUID()}` },
      { medio: 'efectivo', montoDeclarado: '0', claveIdempotencia: `arq-${randomUUID()}`, extra: true },
    ]) {
      expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, cuerpo)).statusCode).toBe(400);
    }
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/999999/arqueos`, operador,
      { medio: 'efectivo', montoDeclarado: '0' }, `arq-${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, adminNorte,
      { medio: 'efectivo', montoDeclarado: '0' }, `arq-${randomUUID()}`)).statusCode).toBe(404);

    const claveArqueoEfectivo = `arq-${randomUUID()}`;
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'efectivo', montoDeclarado: '570', claveIdempotencia: claveArqueoEfectivo,
    })).statusCode).toBe(400);
    const arqueoEfectivo = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'efectivo', montoDeclarado: '570', motivo: 'Faltante de cambio', claveIdempotencia: claveArqueoEfectivo,
    });
    expect(arqueoEfectivo.statusCode).toBe(201);
    expect(arqueoEfectivo.json()).toMatchObject({
      sesionCajaId: sesionId, medio: 'efectivo', montoEsperado: '580.25', montoDeclarado: '570.00',
      diferencia: '-10.25', motivo: 'Faltante de cambio', usuario: { id: '3' },
    });
    const arqueoRepetido = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'efectivo', montoDeclarado: '570', motivo: 'Faltante de cambio', claveIdempotencia: claveArqueoEfectivo,
    });
    expect(arqueoRepetido.statusCode).toBe(201);
    expect(arqueoRepetido.json().id).toBe(arqueoEfectivo.json().id);
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'efectivo', montoDeclarado: '571', motivo: 'Otro', claveIdempotencia: claveArqueoEfectivo,
    })).statusCode).toBe(409);
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'efectivo', montoDeclarado: '580.25', claveIdempotencia: `arq-${randomUUID()}`,
    })).statusCode).toBe(409);
    expect(await contar('arqueos_caja',
      "sesion_caja_id = CAST(? AS UNSIGNED) AND medio = 'efectivo'", [sesionId])).toBe(1);
    const eventoArqueo = await ultimoEvento('arqueo_caja', arqueoEfectivo.json().id);
    expect(eventoArqueo).toMatchObject({ tipo: 'caja.cerrar', sucursal_id: '1', usuario_id: '3' });
    expect(JSON.parse(eventoArqueo.detalle)).toMatchObject({ operacion: 'alta' });

    const arqueoTransferencia = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'transferencia', montoDeclarado: '300', claveIdempotencia: `arq-${randomUUID()}`,
    });
    expect(arqueoTransferencia.statusCode).toBe(201);
    expect(arqueoTransferencia.json()).toMatchObject({
      medio: 'transferencia', montoEsperado: '300.00', montoDeclarado: '300.00', diferencia: '0.00', motivo: null,
    });
    const arqueoTarjeta = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'tarjeta', montoDeclarado: '12.50', motivo: 'Sobrante de cierre', claveIdempotencia: `arq-${randomUUID()}`,
    });
    expect(arqueoTarjeta.statusCode).toBe(201);
    expect(arqueoTarjeta.json()).toMatchObject({
      medio: 'tarjeta', montoEsperado: '10.00', montoDeclarado: '12.50', diferencia: '2.50',
    });

    const resumenArqueado = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/resumen`, operador);
    expect(resumenArqueado.json().medios.efectivo.arqueo).toMatchObject({
      id: arqueoEfectivo.json().id, montoDeclarado: '570.00', diferencia: '-10.25',
    });
    expect(resumenArqueado.json().medios.transferencia.arqueo).toMatchObject({ diferencia: '0.00' });
    expect(resumenArqueado.json().medios.tarjeta.arqueo).toMatchObject({ diferencia: '2.50' });
    expect(resumenArqueado.json().totales).toEqual({
      fondoInicial: '500.00', ingresos: '450.50', egresos: '60.25', esperado: '890.25',
    });

    expect((await prueba.pedir('PATCH', `/cajas/${caja.id}`, admin, { activa: false })).statusCode).toBe(409);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}`, admin)).json().activa).toBe(true);

    const cuerpoCierreInvalido = { montoDeclarado: '890.25' };
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador, cuerpoCierreInvalido)).statusCode)
      .toBe(400);
    for (const cuerpo of [
      { montoDeclarado: '-1', claveIdempotencia: `cierre-${randomUUID()}` },
      { montoDeclarado: '1.001', claveIdempotencia: `cierre-${randomUUID()}` },
      { montoDeclarado: '0', claveIdempotencia: `cierre-${randomUUID()}`, extra: true },
    ]) {
      expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador, cuerpo)).statusCode).toBe(400);
    }
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/999999/cierre`, operador,
      { montoDeclarado: '0' }, `cierre-${randomUUID()}`)).statusCode).toBe(404);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, adminNorte,
      { montoDeclarado: '0' }, `cierre-${randomUUID()}`)).statusCode).toBe(404);

    const claveCierre = `cierre-${randomUUID()}`;
    const cuerpoCierre = { montoDeclarado: '890.25', claveIdempotencia: claveCierre };
    const [cierreA, cierreB] = await Promise.all([
      prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador, cuerpoCierre),
      prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador, cuerpoCierre),
    ]);
    expect([cierreA.statusCode, cierreB.statusCode]).toEqual([200, 200]);
    expect(cierreA.json()).toMatchObject({
      id: sesionId, estado: 'cerrada', montoDeclarado: '890.25', cerradaPor: { id: '3' },
    });
    expect(cierreA.json().cerradaEn).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
    expect(await contar('eventos_auditoria', "entidad = 'sesion_caja' AND referencia = ? AND tipo = 'caja.cerrar'", [sesionId])).toBe(1);
    const eventoCierre = await ultimoEvento('sesion_caja', sesionId);
    expect(JSON.parse(eventoCierre.detalle)).toMatchObject({ operacion: 'edicion' });

    const cierreRepetido = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador, cuerpoCierre);
    expect(cierreRepetido.statusCode).toBe(200);
    expect(cierreRepetido.json().id).toBe(sesionId);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador,
      { montoDeclarado: '890.25' }, `cierre-${randomUUID()}`)).statusCode).toBe(409);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/movimientos`, operador, {
      tipo: 'ingreso', medio: 'efectivo', importe: '1', motivo: 'Cerrada',
    }, `mov-${randomUUID()}`)).statusCode).toBe(409);
    expect((await pedirConClave('POST', `/cajas/${caja.id}/sesiones/${sesionId}/arqueos`, operador, {
      medio: 'efectivo', montoDeclarado: '580.25',
    }, `arq-${randomUUID()}`)).statusCode).toBe(409);
    const resumenCerrado = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/resumen`, operador);
    expect(resumenCerrado.statusCode).toBe(200);
    expect(resumenCerrado.json().sesion).toMatchObject({ id: sesionId, estado: 'cerrada', montoDeclarado: '890.25' });

    const nuevaApertura = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones`, operador, {
      fondoInicial: '0', claveIdempotencia: `aper-${randomUUID()}`,
    });
    expect(nuevaApertura.statusCode).toBe(201);
    expect(nuevaApertura.json().id).not.toBe(sesionId);
    expect(nuevaApertura.json().estado).toBe('abierta');
    expect((await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}`, operador)).json().estado).toBe('cerrada');
    expect((await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${nuevaApertura.json().id}/cierre`, operador, {
      montoDeclarado: '0', claveIdempotencia: `cierre-${randomUUID()}`,
    })).statusCode).toBe(200);
    expect((await prueba.pedir('DELETE', `/cajas/${caja.id}`, admin)).statusCode).toBe(204);
    expect((await prueba.pedir('GET', `/cajas/${caja.id}`, admin)).json().activa).toBe(false);
  }, 50_000);

  it('impide cambiar de sucursal al responsable de una caja abierta', async () => {
    await prueba.db.query(`INSERT INTO usuario_sucursales (usuario_id, sucursal_id, asignada_en)
      VALUES (3, 2, UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE asignada_en = VALUES(asignada_en), revocada_en = NULL`);
    const caja = await crearCaja(admin, nuevoCodigo('SUCURSAL'), 'Caja para cambio de sucursal');
    const operador = await prueba.ingresar('operador', '1');
    await otorgar('caja', 'abrir');
    await otorgar('caja', 'cerrar');
    const apertura = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones`, operador, {
      fondoInicial: '10', claveIdempotencia: `aper-${randomUUID()}`,
    });
    expect(apertura.statusCode).toBe(201);
    const sesionId = apertura.json().id as string;

    const bloqueado = await prueba.pedir('PATCH', '/sucursales/activa', operador, { sucursalId: '2' });
    expect(bloqueado.statusCode).toBe(409);
    expect(bloqueado.json()).toMatchObject({ ok: false, codigo: 'conflicto' });
    const contexto = await prueba.pedir('GET', '/acceso/contexto', operador);
    expect(contexto.statusCode).toBe(200);
    expect(contexto.json().sucursalActiva.id).toBe('1');
    expect(await contar('eventos_auditoria',
      "tipo = 'sesiones.cambiar_sucursal' AND referencia = '3'", [])).toBe(0);

    const cierre = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones/${sesionId}/cierre`, operador, {
      montoDeclarado: '10', claveIdempotencia: `cierre-${randomUUID()}`,
    });
    expect(cierre.statusCode).toBe(200);
    const permitido = await prueba.pedir('PATCH', '/sucursales/activa', operador, { sucursalId: '2' });
    expect(permitido.statusCode).toBe(200);
    expect(permitido.json().sucursalActiva.id).toBe('2');
    expect(await contar('eventos_auditoria',
      "tipo = 'sesiones.cambiar_sucursal' AND referencia = '3'", [])).toBe(1);
  }, 25_000);

  it('registra movimientos vinculados de venta y devolución en la misma transacción con auditoría', async () => {
    const caja = await crearCaja(admin, nuevoCodigo('VINCULADO'), 'Caja Vinculados');
    const apertura = await prueba.pedir('POST', `/cajas/${caja.id}/sesiones`, admin, {
      fondoInicial: '50', claveIdempotencia: `aper-${randomUUID()}`,
    });
    expect(apertura.statusCode).toBe(201);
    const sesionId = apertura.json().id as string;

    const claveVenta = `venta-${randomUUID()}`;
    const solVenta = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (1, 1, 'venta_prueba', ?, UNHEX(SHA2(?, 256)))`, [claveVenta, claveVenta]);
    const venta = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO ventas (sucursal_id, sesion_caja_id, vendedor_id, solicitud_id, subtotal, total)
      VALUES (1, CAST(? AS UNSIGNED), 1, CAST(? AS UNSIGNED), '10.00', '10.00')`,
    [sesionId, String(solVenta.insertId)]);
    const ventaId = String(venta.insertId);
    const pago = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO pagos (venta_id, sucursal_id, sesion_caja_id, cobrador_id, medio, importe)
      VALUES (CAST(? AS UNSIGNED), 1, CAST(? AS UNSIGNED), 1, 'efectivo', '10.00')`, [ventaId, sesionId]);
    const pagoId = String(pago.insertId);

    const movimientoVenta = await prueba.api.inject({
      method: 'POST', url: '/api/v1/ensayo-caja/movimiento',
      headers: { ...cabeceras, cookie: admin },
      payload: { origen: 'venta', sesionCajaId: sesionId, pagoId, importe: '1000' },
    });
    expect(movimientoVenta.statusCode).toBe(201);
    const movimientoVentaId = movimientoVenta.json().movimientoId as string;
    const [filaVenta] = await prueba.db.query<{
      origen: string; tipo: string; importe: string; pagoId: string | null; reintegroId: string | null; solicitudId: string | null;
    }[]>(`SELECT origen, tipo, CAST(importe AS CHAR) AS importe, CAST(pago_id AS CHAR) AS pagoId,
      CAST(reintegro_id AS CHAR) AS reintegroId, CAST(solicitud_id AS CHAR) AS solicitudId
      FROM movimientos_caja WHERE id = CAST(? AS UNSIGNED)`, [movimientoVentaId]);
    expect(filaVenta).toMatchObject({
      origen: 'venta', tipo: 'ingreso', importe: '10.00', pagoId, reintegroId: null, solicitudId: null,
    });
    const eventoVenta = await eventoPorSolicitud(String(movimientoVenta.headers['x-request-id']));
    expect(eventoVenta).toMatchObject({
      tipo: 'caja.cobrar', entidad: 'movimiento_caja', referencia: movimientoVentaId,
    });
    expect(JSON.parse(eventoVenta.detalle)).toMatchObject({ operacion: 'alta' });

    const claveDevolucion = `devolucion-${randomUUID()}`;
    const solDevolucion = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO solicitudes_idempotentes (usuario_id, sucursal_id, operacion, clave, huella)
      VALUES (1, 1, 'devolucion_prueba', ?, UNHEX(SHA2(?, 256)))`, [claveDevolucion, claveDevolucion]);
    const devolucion = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO devoluciones (venta_id, sucursal_id, tipo, solicitante_id, autorizador_id, autorizada_en,
        ejecutor_id, solicitud_id, motivo, total)
      VALUES (CAST(? AS UNSIGNED), 1, 'devolucion_parcial', 1, 1, UTC_TIMESTAMP(6) - INTERVAL 1 SECOND,
        1, CAST(? AS UNSIGNED), 'Devolución de prueba', '5.00')`, [ventaId, String(solDevolucion.insertId)]);
    const reintegro = await prueba.db.query<{ insertId: bigint }>(`
      INSERT INTO reintegros (devolucion_id, venta_id, pago_id, sucursal_id, sesion_caja_id, usuario_id, medio, importe)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), 1,
        CAST(? AS UNSIGNED), 1, 'efectivo', '5.00')`,
    [String(devolucion.insertId), ventaId, pagoId, sesionId]);
    const reintegroId = String(reintegro.insertId);

    const movimientoDevolucion = await prueba.api.inject({
      method: 'POST', url: '/api/v1/ensayo-caja/movimiento',
      headers: { ...cabeceras, cookie: admin },
      payload: { origen: 'devolucion', sesionCajaId: sesionId, reintegroId, importe: '500' },
    });
    expect(movimientoDevolucion.statusCode).toBe(201);
    const movimientoDevolucionId = movimientoDevolucion.json().movimientoId as string;
    const [filaDevolucion] = await prueba.db.query<{
      origen: string; tipo: string; importe: string; pagoId: string | null; reintegroId: string | null; solicitudId: string | null;
    }[]>(`SELECT origen, tipo, CAST(importe AS CHAR) AS importe, CAST(pago_id AS CHAR) AS pagoId,
      CAST(reintegro_id AS CHAR) AS reintegroId, CAST(solicitud_id AS CHAR) AS solicitudId
      FROM movimientos_caja WHERE id = CAST(? AS UNSIGNED)`, [movimientoDevolucionId]);
    expect(filaDevolucion).toMatchObject({
      origen: 'devolucion', tipo: 'egreso', importe: '5.00', pagoId: null, reintegroId, solicitudId: null,
    });
    const eventoDevolucion = await eventoPorSolicitud(String(movimientoDevolucion.headers['x-request-id']));
    expect(eventoDevolucion).toMatchObject({
      tipo: 'ventas.devolver', entidad: 'movimiento_caja', referencia: movimientoDevolucionId,
    });

    const resumen = await prueba.pedir('GET', `/cajas/${caja.id}/sesiones/${sesionId}/resumen`, admin);
    expect(resumen.statusCode).toBe(200);
    expect(resumen.json().medios.efectivo).toMatchObject({
      fondoInicial: '50.00', ingresos: '10.00', egresos: '5.00', esperado: '55.00', cantidad: 2,
    });
  }, 30_000);
});
