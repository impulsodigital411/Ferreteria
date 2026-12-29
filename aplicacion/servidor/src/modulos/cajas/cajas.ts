import { esTransaccionActiva, type Consultar } from '../../infraestructura/conexion.js';
import {
  MAXIMO_DECIMAL, formatearDecimal, formatearDecimalConSigno, leerDecimal, leerDecimalConSigno,
} from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { esIdPersistente } from '../../infraestructura/identificadores.js';
import { booleano, campos, codigo, filtrosListado, propagarDuplicado, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type CampoAuditable, type ContextoAuditoria } from '../../servicios/auditoria.js';
import {
  esCampoNulo, esDuplicado, esEstadoSesionCaja, esMedioCaja, esOrigenMovimientoCaja, esTipoMovimientoCaja,
  huellaJson, leerClaveIdempotencia, leerMotivoOpcional, leerResultadoId, MEDIOS_CAJA, positivo,
  reservarSolicitudIdempotente, type EstadoSesionCaja, type MedioCaja, type OrigenMovimientoCaja, type TipoMovimientoCaja,
} from './comunes.js';

type FilaCaja = { id: string; sucursalId: string; codigo: string; nombre: string; activa: number; creadaEn: string };

const seleccionCaja = `SELECT CAST(c.id AS CHAR) AS id, CAST(c.sucursal_id AS CHAR) AS sucursalId, c.codigo,
  c.nombre, c.activa, DATE_FORMAT(c.creada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS creadaEn FROM cajas AS c`;

const presentarCaja = (caja: FilaCaja) => ({ ...caja, activa: caja.activa === 1 });

async function buscarCaja(consultar: Consultar, sucursalId: string, id: string, bloquear = false) {
  const [caja] = await consultar<FilaCaja[]>(`${seleccionCaja}
    WHERE c.id = CAST(? AS UNSIGNED) AND c.sucursal_id = CAST(? AS UNSIGNED)${bloquear ? ' FOR UPDATE' : ''}`,
  [id, sucursalId]);
  if (!caja) throw new ErrorHttp(404);
  return caja;
}

export async function listarCajas(consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const { pagina, limite, desde, busqueda, activo } = filtrosListado(consulta);
  const filtro = `WHERE c.sucursal_id = CAST(? AS UNSIGNED)
    AND (? IS NULL OR LOCATE(?, c.codigo) > 0 OR LOCATE(?, c.nombre) > 0)
    AND (? IS NULL OR c.activa = ?)`;
  const valores = [sucursalId, busqueda, busqueda, busqueda, activo, activo];
  const filas = await consultar<FilaCaja[]>(`${seleccionCaja} ${filtro}
    ORDER BY c.nombre, c.id LIMIT ? OFFSET ?`, [...valores, limite, desde]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM cajas AS c ${filtro}`, valores);
  return { sucursalId, cajas: filas.map(presentarCaja), pagina, limite, total: Number(conteo.total) };
}

export async function consultarCaja(consultar: Consultar, contexto: ContextoAuditoria, id: string) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  return presentarCaja(await buscarCaja(consultar, sucursalId, id));
}

export async function crearCaja(consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const datos = campos(cuerpo, ['codigo', 'nombre']);
  const clave = codigo(datos.codigo, 32).toUpperCase();
  const nombre = texto(datos.nombre, 120);
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO cajas (sucursal_id, codigo, nombre) VALUES (CAST(? AS UNSIGNED), ?, ?)`,
  [sucursalId, clave, nombre]).catch(propagarDuplicado);
  const id = String(insertId);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'configuraciones.editar', entidad: 'caja', referencia: id, cambioDatos: { operacion: 'alta' },
  });
  return presentarCaja(await buscarCaja(consultar, sucursalId, id));
}

export async function editarCaja(consultar: Consultar, contexto: ContextoAuditoria, id: string, cuerpo: unknown) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const datos = campos(cuerpo, ['codigo', 'nombre', 'activa']);
  if (!Object.keys(datos).length) throw new ErrorHttp(400);
  const anterior = await buscarCaja(consultar, sucursalId, id, true);
  const clave = datos.codigo === undefined ? anterior.codigo : codigo(datos.codigo, 32).toUpperCase();
  const nombre = datos.nombre === undefined ? anterior.nombre : texto(datos.nombre, 120);
  const activa = datos.activa === undefined ? anterior.activa : Number(booleano(datos.activa));
  const cambios: CampoAuditable[] = [];
  if (clave !== anterior.codigo) cambios.push('codigo');
  if (nombre !== anterior.nombre) cambios.push('nombre');
  if (activa !== anterior.activa) cambios.push('activa');
  if (!cambios.length) return presentarCaja(anterior);

  const desactivada = anterior.activa === 1 && activa === 0;
  if (desactivada) {
    const [abierta] = await consultar<{ id: string }[]>(`
      SELECT CAST(id AS CHAR) AS id FROM sesiones_caja
      WHERE caja_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED) AND cerrada_en IS NULL
      FOR UPDATE`, [id, sucursalId]);
    if (abierta) throw new ErrorHttp(409);
  }

  await consultar(`UPDATE cajas SET codigo = ?, nombre = ?, activa = ? WHERE id = CAST(? AS UNSIGNED)`,
    [clave, nombre, activa, id]).catch(propagarDuplicado);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'configuraciones.editar', entidad: 'caja', referencia: id,
    cambioDatos: { operacion: desactivada ? 'desactivacion' : 'edicion', campos: cambios },
  });
  return presentarCaja(await buscarCaja(consultar, sucursalId, id));
}

type FilaSesion = {
  id: string;
  cajaId: string;
  cajaCodigo: string;
  cajaNombre: string;
  sucursalId: string;
  fondoInicial: string;
  abierta: number;
  abiertaEn: string;
  abiertaPorId: string;
  abiertaPorNombre: string;
  abiertaPorUsuario: string;
  cerradaEn: string | null;
  cerradaPorId: string | null;
  cerradaPorNombre: string | null;
  cerradaPorUsuario: string | null;
  montoDeclarado: string | null;
};

const seleccionSesion = `SELECT CAST(s.id AS CHAR) AS id, CAST(s.caja_id AS CHAR) AS cajaId,
    c.codigo AS cajaCodigo, c.nombre AS cajaNombre, CAST(s.sucursal_id AS CHAR) AS sucursalId,
    CAST(s.fondo_inicial AS CHAR) AS fondoInicial, s.cerrada_en IS NULL AS abierta,
    DATE_FORMAT(s.abierta_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS abiertaEn,
    CAST(ap.id AS CHAR) AS abiertaPorId, ap.nombre AS abiertaPorNombre, ap.nombre_usuario AS abiertaPorUsuario,
    DATE_FORMAT(s.cerrada_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS cerradaEn,
    CAST(cp.id AS CHAR) AS cerradaPorId, cp.nombre AS cerradaPorNombre, cp.nombre_usuario AS cerradaPorUsuario,
    CAST(s.monto_declarado AS CHAR) AS montoDeclarado
  FROM sesiones_caja AS s
  JOIN cajas AS c ON c.id = s.caja_id AND c.sucursal_id = s.sucursal_id
  JOIN usuarios AS ap ON ap.id = s.abierta_por_id
  LEFT JOIN usuarios AS cp ON cp.id = s.cerrada_por_id`;

const presentarSesion = (sesion: FilaSesion) => ({
  id: sesion.id,
  cajaId: sesion.cajaId,
  caja: { id: sesion.cajaId, codigo: sesion.cajaCodigo, nombre: sesion.cajaNombre },
  sucursalId: sesion.sucursalId,
  estado: sesion.abierta === 1 ? 'abierta' : 'cerrada' as EstadoSesionCaja,
  fondoInicial: formatearDecimal(leerDecimal(sesion.fondoInicial, 2, true), 2),
  abiertaEn: sesion.abiertaEn,
  abiertaPor: { id: sesion.abiertaPorId, nombre: sesion.abiertaPorNombre, nombreUsuario: sesion.abiertaPorUsuario },
  cerradaEn: sesion.cerradaEn,
  cerradaPor: sesion.cerradaPorId === null ? null : {
    id: sesion.cerradaPorId, nombre: sesion.cerradaPorNombre, nombreUsuario: sesion.cerradaPorUsuario,
  },
  montoDeclarado: sesion.montoDeclarado === null ? null : formatearDecimal(leerDecimal(sesion.montoDeclarado, 2, true), 2),
});

async function buscarSesionDetallada(
  consultar: Consultar, sucursalId: string, cajaId: string, sesionId: string,
) {
  const [sesion] = await consultar<FilaSesion[]>(`${seleccionSesion}
    WHERE s.id = CAST(? AS UNSIGNED) AND s.caja_id = CAST(? AS UNSIGNED) AND s.sucursal_id = CAST(? AS UNSIGNED)`,
  [sesionId, cajaId, sucursalId]);
  if (!sesion) throw new ErrorHttp(404);
  return presentarSesion(sesion);
}

export async function listarSesiones(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, consulta: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['estado', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  if (parametros.estado !== undefined && !esEstadoSesionCaja(parametros.estado)) throw new ErrorHttp(400);
  const estado = parametros.estado === undefined ? null : parametros.estado;
  await buscarCaja(consultar, sucursalId, cajaId);
  const condiciones = ['s.sucursal_id = CAST(? AS UNSIGNED)', 's.caja_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [sucursalId, cajaId];
  if (estado === 'abierta') condiciones.push('s.cerrada_en IS NULL');
  if (estado === 'cerrada') condiciones.push('s.cerrada_en IS NOT NULL');
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaSesion[]>(`${seleccionSesion} ${filtro}
    ORDER BY s.abierta_en DESC, s.id DESC LIMIT ? OFFSET ?`, [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM sesiones_caja AS s ${filtro}`, valores);
  return {
    sucursalId, cajaId, sesiones: filas.map(presentarSesion), pagina, limite, total: Number(conteo.total),
  };
}

export async function consultarSesion(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, sesionId: string,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  return buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);
}

function leerSolicitudApertura(cuerpo: unknown, cabeceraClave: unknown, cajaId: string) {
  const datos = campos(cuerpo, ['fondoInicial', 'claveIdempotencia']);
  const fondoInicial = leerDecimal(datos.fondoInicial, 2, true);
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = huellaJson({ cajaId, fondoInicial: formatearDecimal(fondoInicial, 2) });
  return { fondoInicial, claveIdempotencia, huella };
}

export async function abrirSesion(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, cuerpo: unknown, cabeceraClave: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const solicitud = leerSolicitudApertura(cuerpo, cabeceraClave, cajaId);
  const reserva = await reservarSolicitudIdempotente(
    consultar, contexto, 'caja_abrir', solicitud.claveIdempotencia, solicitud.huella);
  if (reserva.existente) {
    const sesionId = leerResultadoId(reserva.existente.resultado, 'sesionId');
    if (!sesionId) throw new ErrorHttp(409);
    return buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);
  }

  const caja = await buscarCaja(consultar, sucursalId, cajaId, true);
  if (caja.activa !== 1) throw new ErrorHttp(409);
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO sesiones_caja (caja_id, sucursal_id, abierta_por_id, solicitud_id, fondo_inicial)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?)`,
  [cajaId, sucursalId, contexto.usuarioId, reserva.solicitudId, formatearDecimal(solicitud.fondoInicial, 2)])
    .catch(error => {
      if (esDuplicado(error)) throw new ErrorHttp(409);
      throw error;
    });
  const sesionId = String(insertId);
  await consultar('UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)',
    [JSON.stringify({ sesionId }), reserva.solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'caja.abrir', entidad: 'sesion_caja', referencia: sesionId, cambioDatos: { operacion: 'alta' },
  });
  return buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);
}

export type SesionCajaAbierta = {
  id: string;
  cajaId: string;
  sucursalId: string;
  abiertaPorId: string;
  fondoInicial: bigint;
  abiertaEn: string;
};

type FilaSesionBloqueada = {
  id: string; cajaId: string; sucursalId: string; abiertaPorId: string; fondoInicial: string; abierta: number; abiertaEn: string;
};

export async function bloquearSesionCajaAbierta(
  consultar: Consultar, datos: { sucursalId: string; sesionCajaId: string; cajaId?: string },
): Promise<SesionCajaAbierta> {
  if (!esTransaccionActiva(consultar)) throw new Error('La sesión de caja requiere una transacción activa');
  const filtroCaja = datos.cajaId === undefined ? '' : ' AND caja_id = CAST(? AS UNSIGNED)';
  const parametros: unknown[] = [datos.sesionCajaId, datos.sucursalId];
  if (datos.cajaId !== undefined) parametros.push(datos.cajaId);
  const [fila] = await consultar<FilaSesionBloqueada[]>(`
    SELECT CAST(id AS CHAR) AS id, CAST(caja_id AS CHAR) AS cajaId, CAST(sucursal_id AS CHAR) AS sucursalId,
      CAST(abierta_por_id AS CHAR) AS abiertaPorId, CAST(fondo_inicial AS CHAR) AS fondoInicial,
      cerrada_en IS NULL AS abierta, DATE_FORMAT(abierta_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS abiertaEn
    FROM sesiones_caja WHERE id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)${filtroCaja}
    FOR UPDATE`, parametros);
  if (!fila) throw new ErrorHttp(404);
  if (fila.abierta !== 1) throw new ErrorHttp(409);
  return {
    id: fila.id, cajaId: fila.cajaId, sucursalId: fila.sucursalId, abiertaPorId: fila.abiertaPorId,
    fondoInicial: leerDecimal(fila.fondoInicial, 2, true), abiertaEn: fila.abiertaEn,
  };
}

type FilaMovimiento = {
  id: string;
  sesionCajaId: string;
  usuarioId: string;
  usuarioNombre: string;
  usuarioNombreUsuario: string;
  tipo: TipoMovimientoCaja;
  medio: MedioCaja;
  importe: string;
  origen: OrigenMovimientoCaja;
  motivo: string | null;
  pagoId: string | null;
  reintegroId: string | null;
  ocurridoEn: string;
};

const seleccionMovimiento = `SELECT CAST(m.id AS CHAR) AS id, CAST(m.sesion_caja_id AS CHAR) AS sesionCajaId,
    CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre, u.nombre_usuario AS usuarioNombreUsuario,
    m.tipo, m.medio, CAST(m.importe AS CHAR) AS importe, m.origen, m.motivo,
    CAST(m.pago_id AS CHAR) AS pagoId, CAST(m.reintegro_id AS CHAR) AS reintegroId,
    DATE_FORMAT(m.ocurrido_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS ocurridoEn
  FROM movimientos_caja AS m
  JOIN usuarios AS u ON u.id = m.usuario_id`;

const presentarMovimiento = (movimiento: FilaMovimiento) => ({
  id: movimiento.id,
  sesionCajaId: movimiento.sesionCajaId,
  tipo: movimiento.tipo,
  medio: movimiento.medio,
  importe: formatearDecimal(leerDecimal(movimiento.importe, 2, false), 2),
  origen: movimiento.origen,
  motivo: movimiento.motivo,
  pagoId: movimiento.pagoId,
  reintegroId: movimiento.reintegroId,
  ocurridoEn: movimiento.ocurridoEn,
  usuario: { id: movimiento.usuarioId, nombre: movimiento.usuarioNombre, nombreUsuario: movimiento.usuarioNombreUsuario },
});

async function consultarMovimiento(
  consultar: Consultar, sucursalId: string, cajaId: string, sesionId: string, movimientoId: string,
) {
  const [fila] = await consultar<FilaMovimiento[]>(`${seleccionMovimiento}
    JOIN sesiones_caja AS s ON s.id = m.sesion_caja_id AND s.sucursal_id = m.sucursal_id
    WHERE m.id = CAST(? AS UNSIGNED) AND m.sesion_caja_id = CAST(? AS UNSIGNED)
      AND m.sucursal_id = CAST(? AS UNSIGNED) AND s.caja_id = CAST(? AS UNSIGNED)`,
  [movimientoId, sesionId, sucursalId, cajaId]);
  if (!fila) throw new ErrorHttp(404);
  return presentarMovimiento(fila);
}

function leerSolicitudMovimientoManual(
  cuerpo: unknown, cabeceraClave: unknown, cajaId: string, sesionId: string,
) {
  const datos = campos(cuerpo, ['tipo', 'medio', 'importe', 'motivo', 'claveIdempotencia']);
  if (!esTipoMovimientoCaja(datos.tipo) || !esMedioCaja(datos.medio)) throw new ErrorHttp(400);
  const importe = leerDecimal(datos.importe, 2, false);
  const motivo = texto(datos.motivo, 255);
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = huellaJson({
    cajaId, sesionId, tipo: datos.tipo, medio: datos.medio, importe: formatearDecimal(importe, 2), motivo,
  });
  return { tipo: datos.tipo, medio: datos.medio, importe, motivo, claveIdempotencia, huella };
}

export async function registrarMovimientoManual(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, sesionId: string,
  cuerpo: unknown, cabeceraClave: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const solicitud = leerSolicitudMovimientoManual(cuerpo, cabeceraClave, cajaId, sesionId);
  const reserva = await reservarSolicitudIdempotente(
    consultar, contexto, 'caja_movimiento', solicitud.claveIdempotencia, solicitud.huella);
  if (reserva.existente) {
    const movimientoId = leerResultadoId(reserva.existente.resultado, 'movimientoId');
    if (!movimientoId) throw new ErrorHttp(409);
    return consultarMovimiento(consultar, sucursalId, cajaId, sesionId, movimientoId);
  }

  await bloquearSesionCajaAbierta(consultar, { sucursalId, sesionCajaId: sesionId, cajaId });
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO movimientos_caja (sucursal_id, sesion_caja_id, usuario_id, solicitud_id, tipo, medio, importe, origen, motivo)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, 'manual', ?)`,
  [sucursalId, sesionId, contexto.usuarioId, reserva.solicitudId, solicitud.tipo, solicitud.medio,
    formatearDecimal(solicitud.importe, 2), solicitud.motivo]).catch(error => {
    if (esDuplicado(error)) throw new ErrorHttp(409);
    throw error;
  });
  const movimientoId = String(insertId);
  await consultar('UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)',
    [JSON.stringify({ movimientoId }), reserva.solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'caja.registrar_movimiento', entidad: 'movimiento_caja', referencia: movimientoId,
    cambioDatos: { operacion: 'alta' },
  });
  return consultarMovimiento(consultar, sucursalId, cajaId, sesionId, movimientoId);
}

export async function listarMovimientos(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, sesionId: string, consulta: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['tipo', 'medio', 'origen', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  if (parametros.tipo !== undefined && !esTipoMovimientoCaja(parametros.tipo)) throw new ErrorHttp(400);
  if (parametros.medio !== undefined && !esMedioCaja(parametros.medio)) throw new ErrorHttp(400);
  if (parametros.origen !== undefined && !esOrigenMovimientoCaja(parametros.origen)) throw new ErrorHttp(400);
  await buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);

  const condiciones = ['m.sesion_caja_id = CAST(? AS UNSIGNED)', 'm.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [sesionId, sucursalId];
  if (parametros.tipo !== undefined) { condiciones.push('m.tipo = ?'); valores.push(parametros.tipo); }
  if (parametros.medio !== undefined) { condiciones.push('m.medio = ?'); valores.push(parametros.medio); }
  if (parametros.origen !== undefined) { condiciones.push('m.origen = ?'); valores.push(parametros.origen); }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaMovimiento[]>(`${seleccionMovimiento} ${filtro}
    ORDER BY m.ocurrido_en DESC, m.id DESC LIMIT ? OFFSET ?`, [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM movimientos_caja AS m ${filtro}`, valores);
  return {
    sucursalId, cajaId, sesionCajaId: sesionId, movimientos: filas.map(presentarMovimiento),
    pagina, limite, total: Number(conteo.total),
  };
}

type FilaArqueo = {
  id: string;
  sesionCajaId: string;
  medio: MedioCaja;
  montoEsperado: string;
  montoDeclarado: string;
  diferencia: string;
  motivo: string | null;
  registradoEn: string;
  usuarioId: string;
  usuarioNombre: string;
  usuarioNombreUsuario: string;
};

const seleccionArqueo = `SELECT CAST(a.id AS CHAR) AS id, CAST(a.sesion_caja_id AS CHAR) AS sesionCajaId,
    a.medio, CAST(a.monto_esperado AS CHAR) AS montoEsperado, CAST(a.monto_declarado AS CHAR) AS montoDeclarado,
    CAST(a.diferencia AS CHAR) AS diferencia, a.motivo,
    DATE_FORMAT(a.registrado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS registradoEn,
    CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre, u.nombre_usuario AS usuarioNombreUsuario
  FROM arqueos_caja AS a JOIN usuarios AS u ON u.id = a.registrado_por_id`;

const presentarArqueo = (arqueo: FilaArqueo) => ({
  id: arqueo.id,
  sesionCajaId: arqueo.sesionCajaId,
  medio: arqueo.medio,
  montoEsperado: formatearDecimal(leerDecimal(arqueo.montoEsperado, 2, true), 2),
  montoDeclarado: formatearDecimal(leerDecimal(arqueo.montoDeclarado, 2, true), 2),
  diferencia: formatearDecimalConSigno(leerDecimalConSigno(arqueo.diferencia, 2, true), 2),
  motivo: arqueo.motivo,
  registradoEn: arqueo.registradoEn,
  usuario: { id: arqueo.usuarioId, nombre: arqueo.usuarioNombre, nombreUsuario: arqueo.usuarioNombreUsuario },
});

async function consultarArqueo(
  consultar: Consultar, sucursalId: string, cajaId: string, sesionId: string, arqueoId: string,
) {
  const [fila] = await consultar<FilaArqueo[]>(`${seleccionArqueo}
    JOIN sesiones_caja AS s ON s.id = a.sesion_caja_id AND s.sucursal_id = a.sucursal_id
    WHERE a.id = CAST(? AS UNSIGNED) AND a.sesion_caja_id = CAST(? AS UNSIGNED)
      AND a.sucursal_id = CAST(? AS UNSIGNED) AND s.caja_id = CAST(? AS UNSIGNED)`,
  [arqueoId, sesionId, sucursalId, cajaId]);
  if (!fila) throw new ErrorHttp(404);
  return presentarArqueo(fila);
}

async function saldoEsperado(
  consultar: Consultar, sucursalId: string, sesionId: string, medio: MedioCaja, fondoInicial: bigint,
) {
  const [fila] = await consultar<{ ingresos: string; egresos: string }[]>(`
    SELECT CAST(COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN importe ELSE 0 END), 0) AS CHAR) AS ingresos,
      CAST(COALESCE(SUM(CASE WHEN tipo = 'egreso' THEN importe ELSE 0 END), 0) AS CHAR) AS egresos
    FROM movimientos_caja WHERE sesion_caja_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED) AND medio = ?`,
  [sesionId, sucursalId, medio]);
  const ingresos = leerDecimal(fila.ingresos, 2, true);
  const egresos = leerDecimal(fila.egresos, 2, true);
  const esperado = (medio === 'efectivo' ? fondoInicial : 0n) + ingresos - egresos;
  if (esperado < 0n || esperado > MAXIMO_DECIMAL) throw new ErrorHttp(409);
  return esperado;
}

function leerSolicitudArqueo(
  cuerpo: unknown, cabeceraClave: unknown, cajaId: string, sesionId: string,
) {
  const datos = campos(cuerpo, ['medio', 'montoDeclarado', 'motivo', 'claveIdempotencia']);
  if (!esMedioCaja(datos.medio)) throw new ErrorHttp(400);
  const montoDeclarado = leerDecimal(datos.montoDeclarado, 2, true);
  const motivo = leerMotivoOpcional(datos.motivo);
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = huellaJson({
    cajaId, sesionId, medio: datos.medio, montoDeclarado: formatearDecimal(montoDeclarado, 2), motivo,
  });
  return { medio: datos.medio, montoDeclarado, motivo, claveIdempotencia, huella };
}

export async function registrarArqueo(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, sesionId: string,
  cuerpo: unknown, cabeceraClave: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const solicitud = leerSolicitudArqueo(cuerpo, cabeceraClave, cajaId, sesionId);
  const reserva = await reservarSolicitudIdempotente(
    consultar, contexto, 'caja_arqueo', solicitud.claveIdempotencia, solicitud.huella);
  if (reserva.existente) {
    const arqueoId = leerResultadoId(reserva.existente.resultado, 'arqueoId');
    if (!arqueoId) throw new ErrorHttp(409);
    return consultarArqueo(consultar, sucursalId, cajaId, sesionId, arqueoId);
  }

  const sesion = await bloquearSesionCajaAbierta(consultar, { sucursalId, sesionCajaId: sesionId, cajaId });
  const esperado = await saldoEsperado(consultar, sucursalId, sesionId, solicitud.medio, sesion.fondoInicial);
  const diferencia = solicitud.montoDeclarado - esperado;
  if (diferencia !== 0n && solicitud.motivo === null) throw new ErrorHttp(400);
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO arqueos_caja (sesion_caja_id, sucursal_id, medio, monto_esperado, monto_declarado,
      diferencia, motivo, registrado_por_id)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?, ?, CAST(? AS UNSIGNED))`,
  [sesionId, sucursalId, solicitud.medio, formatearDecimal(esperado, 2), formatearDecimal(solicitud.montoDeclarado, 2),
    formatearDecimalConSigno(diferencia, 2), solicitud.motivo, contexto.usuarioId]).catch(error => {
    if (esDuplicado(error)) throw new ErrorHttp(409);
    throw error;
  });
  const arqueoId = String(insertId);
  await consultar('UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)',
    [JSON.stringify({ arqueoId }), reserva.solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'caja.cerrar', entidad: 'arqueo_caja', referencia: arqueoId, cambioDatos: { operacion: 'alta' },
  });
  return consultarArqueo(consultar, sucursalId, cajaId, sesionId, arqueoId);
}

export async function obtenerResumen(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, sesionId: string,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const sesion = await buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);
  const movimientos = await consultar<{ medio: MedioCaja; ingresos: string; egresos: string; cantidad: bigint }[]>(`
    SELECT medio, CAST(COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN importe ELSE 0 END), 0) AS CHAR) AS ingresos,
      CAST(COALESCE(SUM(CASE WHEN tipo = 'egreso' THEN importe ELSE 0 END), 0) AS CHAR) AS egresos,
      COUNT(*) AS cantidad
    FROM movimientos_caja WHERE sesion_caja_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
    GROUP BY medio`, [sesionId, sucursalId]);
  const mapaMovimientos = new Map(movimientos.map(fila => [fila.medio, fila]));
  const arqueos = await consultar<FilaArqueo[]>(`${seleccionArqueo}
    JOIN sesiones_caja AS s ON s.id = a.sesion_caja_id AND s.sucursal_id = a.sucursal_id
    WHERE a.sesion_caja_id = CAST(? AS UNSIGNED) AND a.sucursal_id = CAST(? AS UNSIGNED)
      AND s.caja_id = CAST(? AS UNSIGNED)`, [sesionId, sucursalId, cajaId]);
  const mapaArqueos = new Map(arqueos.map(fila => [fila.medio, presentarArqueo(fila)]));
  const fondoInicial = leerDecimal(sesion.fondoInicial, 2, true);

  let totalFondo = 0n;
  let totalIngresos = 0n;
  let totalEgresos = 0n;
  let totalEsperado = 0n;
  const medios: Record<MedioCaja, {
    fondoInicial: string; ingresos: string; egresos: string; esperado: string; cantidad: number;
    arqueo: ReturnType<typeof presentarArqueo> | null;
  }> = {} as never;
  for (const medio of MEDIOS_CAJA) {
    const fila = mapaMovimientos.get(medio);
    const ingresos = fila ? leerDecimal(fila.ingresos, 2, true) : 0n;
    const egresos = fila ? leerDecimal(fila.egresos, 2, true) : 0n;
    const fondo = medio === 'efectivo' ? fondoInicial : 0n;
    const esperado = fondo + ingresos - egresos;
    totalFondo += fondo;
    totalIngresos += ingresos;
    totalEgresos += egresos;
    totalEsperado += esperado;
    medios[medio] = {
      fondoInicial: formatearDecimal(fondo, 2),
      ingresos: formatearDecimal(ingresos, 2),
      egresos: formatearDecimal(egresos, 2),
      esperado: formatearDecimalConSigno(esperado, 2),
      cantidad: Number(fila?.cantidad ?? 0n),
      arqueo: mapaArqueos.get(medio) ?? null,
    };
  }
  return {
    sesion,
    medios,
    totales: {
      fondoInicial: formatearDecimal(totalFondo, 2),
      ingresos: formatearDecimal(totalIngresos, 2),
      egresos: formatearDecimal(totalEgresos, 2),
      esperado: formatearDecimalConSigno(totalEsperado, 2),
    },
  };
}

function leerSolicitudCierre(cuerpo: unknown, cabeceraClave: unknown, cajaId: string, sesionId: string) {
  const datos = campos(cuerpo, ['montoDeclarado', 'claveIdempotencia']);
  const montoDeclarado = leerDecimal(datos.montoDeclarado, 2, true);
  const claveIdempotencia = leerClaveIdempotencia(datos.claveIdempotencia, cabeceraClave);
  const huella = huellaJson({ cajaId, sesionId, montoDeclarado: formatearDecimal(montoDeclarado, 2) });
  return { montoDeclarado, claveIdempotencia, huella };
}

export async function cerrarSesion(
  consultar: Consultar, contexto: ContextoAuditoria, cajaId: string, sesionId: string,
  cuerpo: unknown, cabeceraClave: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const solicitud = leerSolicitudCierre(cuerpo, cabeceraClave, cajaId, sesionId);
  const reserva = await reservarSolicitudIdempotente(
    consultar, contexto, 'caja_cerrar', solicitud.claveIdempotencia, solicitud.huella);
  if (reserva.existente) {
    return buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);
  }

  await bloquearSesionCajaAbierta(consultar, { sucursalId, sesionCajaId: sesionId, cajaId });
  const { affectedRows } = await consultar<{ affectedRows: number }>(`
    UPDATE sesiones_caja SET cerrada_por_id = CAST(? AS UNSIGNED), monto_declarado = ?, cerrada_en = UTC_TIMESTAMP(6)
    WHERE id = CAST(? AS UNSIGNED) AND caja_id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
      AND cerrada_en IS NULL`,
  [contexto.usuarioId, formatearDecimal(solicitud.montoDeclarado, 2), sesionId, cajaId, sucursalId])
    .catch(error => {
      if (esCampoNulo(error) || esDuplicado(error)) throw new ErrorHttp(409);
      throw error;
    });
  if (affectedRows !== 1) throw new ErrorHttp(409);
  await consultar('UPDATE solicitudes_idempotentes SET resultado = ? WHERE id = CAST(? AS UNSIGNED)',
    [JSON.stringify({ sesionId }), reserva.solicitudId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'caja.cerrar', entidad: 'sesion_caja', referencia: sesionId, cambioDatos: { operacion: 'edicion' },
  });
  return buscarSesionDetallada(consultar, sucursalId, cajaId, sesionId);
}

export type DatosMovimientoCajaVinculado = {
  contexto: ContextoAuditoria;
  cajaId?: string;
  sesionCajaId: string;
  usuarioId: string;
  medio: MedioCaja;
  importe: bigint;
} & (
  | { origen: 'venta'; pagoId: string }
  | { origen: 'devolucion'; reintegroId: string }
);

export async function registrarMovimientoCajaVinculado(
  consultar: Consultar, datos: DatosMovimientoCajaVinculado,
) {
  if (!esTransaccionActiva(consultar)) throw new Error('El movimiento de caja requiere una transacción activa');
  const sucursalId = datos.contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  if (datos.importe <= 0n || datos.importe > MAXIMO_DECIMAL) throw new ErrorHttp(400);
  if (!esIdPersistente(datos.usuarioId) || !esIdPersistente(datos.sesionCajaId)) throw new ErrorHttp(400);
  if (datos.cajaId !== undefined && !esIdPersistente(datos.cajaId)) throw new ErrorHttp(400);
  if (datos.origen === 'venta' ? !esIdPersistente(datos.pagoId) : !esIdPersistente(datos.reintegroId)) {
    throw new ErrorHttp(400);
  }
  await bloquearSesionCajaAbierta(consultar, {
    sucursalId, sesionCajaId: datos.sesionCajaId, ...(datos.cajaId === undefined ? {} : { cajaId: datos.cajaId }),
  });
  const tipo = datos.origen === 'venta' ? 'ingreso' : 'egreso';
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO movimientos_caja (sucursal_id, sesion_caja_id, usuario_id, pago_id, reintegro_id, tipo, medio, importe, origen)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED),
      ?, ?, ?, ?)`,
  [sucursalId, datos.sesionCajaId, datos.usuarioId,
    datos.origen === 'venta' ? datos.pagoId : null, datos.origen === 'devolucion' ? datos.reintegroId : null,
    tipo, datos.medio, formatearDecimal(datos.importe, 2), datos.origen]);
  const movimientoId = String(insertId);
  await registrarEventoAuditoria(consultar, datos.contexto, {
    tipo: datos.origen === 'venta' ? 'caja.cobrar' : 'ventas.devolver',
    entidad: 'movimiento_caja', referencia: movimientoId, cambioDatos: { operacion: 'alta' },
  });
  return { movimientoId };
}
