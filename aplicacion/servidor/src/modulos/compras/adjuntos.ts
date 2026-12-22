import { createHash, timingSafeEqual } from 'node:crypto';
import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { identificador } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import {
  extensionDeAdjunto,
  generarClaveAdjunto,
  guardarAdjuntoAlmacenado,
  leerAdjuntoAlmacenado,
  procesarAdjunto,
  tipoDeAdjunto,
  type FormatoAdjunto,
} from './adjuntos-almacenamiento.js';

type FilaAdjunto = {
  id: string;
  compraId: string;
  formato: FormatoAdjunto;
  bytes: number;
  huella: string;
  creadoEn: string;
  usuarioId: string;
  usuarioNombre: string;
};
type FilaAdjuntoAlmacenado = FilaAdjunto & { claveAlmacenamiento: string };

const columnasAdjunto = `
  CAST(a.id AS CHAR) AS id, CAST(a.compra_id AS CHAR) AS compraId, a.formato, a.bytes,
  LOWER(HEX(a.huella)) AS huella,
  DATE_FORMAT(a.creado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS creadoEn,
  CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre`;

function presentarAdjunto(fila: FilaAdjunto) {
  return {
    id: fila.id,
    compraId: fila.compraId,
    formato: fila.formato,
    bytes: Number(fila.bytes),
    huella: fila.huella.toLowerCase(),
    creadoEn: fila.creadoEn,
    usuario: { id: fila.usuarioId, nombre: fila.usuarioNombre },
  };
}

async function comprobarCompra(consultar: Consultar, sucursalId: string, compraId: string, bloquear = false) {
  const [compra] = await consultar<{ id: string }[]>(`
    SELECT CAST(id AS CHAR) AS id FROM compras
    WHERE id = CAST(? AS UNSIGNED) AND sucursal_id = CAST(? AS UNSIGNED)
    ${bloquear ? 'LOCK IN SHARE MODE' : ''}`, [compraId, sucursalId]);
  if (!compra) throw new ErrorHttp(404);
}

export async function crearAdjuntoCompra(
  consultar: Consultar, contexto: ContextoAuditoria, compraParam: string, contenido: unknown,
  tipoDeclarado: unknown, directorio: string,
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const compraId = identificador(compraParam);
  await comprobarCompra(consultar, contexto.sucursalId, compraId, true);
  const procesada = await procesarAdjunto(contenido as Buffer, tipoDeclarado);
  const clave = generarClaveAdjunto();
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO adjuntos_compra (compra_id, usuario_id, clave_almacenamiento, formato, bytes, huella)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, UNHEX(?))`,
  [compraId, contexto.usuarioId, clave, procesada.formato, procesada.bytes, procesada.huellaHex]);
  const adjuntoId = String(insertId);
  const [fila] = await consultar<FilaAdjunto[]>(`
    SELECT ${columnasAdjunto}
    FROM adjuntos_compra AS a JOIN usuarios AS u ON u.id = a.usuario_id
    WHERE a.id = CAST(? AS UNSIGNED) AND a.compra_id = CAST(? AS UNSIGNED)`,
  [adjuntoId, compraId]);
  if (!fila) throw new Error('No se pudo recuperar el adjunto recién creado');
  const adjunto = presentarAdjunto(fila);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'compras.registrar', entidad: 'adjunto_compra', referencia: adjuntoId,
    cambioDatos: {
      operacion: 'alta',
      adjunto: {
        compraId, formato: adjunto.formato, bytes: adjunto.bytes, huella: adjunto.huella,
      },
    },
  });
  await guardarAdjuntoAlmacenado(directorio, clave, procesada.contenido);
  return adjunto;
}

export async function listarAdjuntosCompra(
  consultar: Consultar, contexto: ContextoAuditoria, compraParam: string,
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const compraId = identificador(compraParam);
  await comprobarCompra(consultar, contexto.sucursalId, compraId);
  const filas = await consultar<FilaAdjunto[]>(`
    SELECT ${columnasAdjunto}
    FROM adjuntos_compra AS a
    JOIN compras AS c ON c.id = a.compra_id
    JOIN usuarios AS u ON u.id = a.usuario_id
    WHERE a.compra_id = CAST(? AS UNSIGNED) AND c.sucursal_id = CAST(? AS UNSIGNED)
    ORDER BY a.id`, [compraId, contexto.sucursalId]);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'compras.consultar_adjuntos', entidad: 'compra', referencia: compraId,
    cambioDatos: { operacion: 'consulta' },
  });
  return {
    compraId,
    sucursalId: contexto.sucursalId,
    adjuntos: filas.map(presentarAdjunto),
    total: filas.length,
  };
}

export async function consultarContenidoAdjunto(
  consultar: Consultar, contexto: ContextoAuditoria, compraParam: string, adjuntoParam: string, directorio: string,
) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const compraId = identificador(compraParam);
  const adjuntoId = identificador(adjuntoParam);
  const [fila] = await consultar<FilaAdjuntoAlmacenado[]>(`
    SELECT ${columnasAdjunto}, a.clave_almacenamiento AS claveAlmacenamiento
    FROM adjuntos_compra AS a
    JOIN compras AS c ON c.id = a.compra_id
    JOIN usuarios AS u ON u.id = a.usuario_id
    WHERE a.id = CAST(? AS UNSIGNED) AND a.compra_id = CAST(? AS UNSIGNED)
      AND c.sucursal_id = CAST(? AS UNSIGNED)`, [adjuntoId, compraId, contexto.sucursalId]);
  if (!fila) throw new ErrorHttp(404);
  const contenido = await leerAdjuntoAlmacenado(directorio, fila.claveAlmacenamiento);
  const huellaEsperada = Buffer.from(fila.huella, 'hex');
  const huellaLeida = createHash('sha256').update(contenido).digest();
  if (contenido.length !== Number(fila.bytes) || huellaEsperada.length !== huellaLeida.length
    || !timingSafeEqual(huellaEsperada, huellaLeida)) {
    throw new Error('El adjunto almacenado no coincide con su registro');
  }
  const adjunto = presentarAdjunto(fila);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'compras.consultar_adjuntos', entidad: 'adjunto_compra', referencia: adjuntoId,
    cambioDatos: {
      operacion: 'descarga',
      adjunto: {
        compraId, formato: adjunto.formato, bytes: adjunto.bytes, huella: adjunto.huella,
      },
    },
  });
  return {
    adjunto,
    contenido,
    tipoContenido: tipoDeAdjunto(adjunto.formato),
    extension: extensionDeAdjunto(adjunto.formato),
  };
}
