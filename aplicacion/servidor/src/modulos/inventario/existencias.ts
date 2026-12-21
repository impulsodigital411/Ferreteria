import type { Consultar } from '../../infraestructura/conexion.js';
import { formatearDecimal, leerDecimal } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { positivo } from './comunes.js';

type FilaExistencia = {
  sucursalId: string;
  varianteId: string;
  codigoInterno: string;
  nombre: string;
  productoId: string;
  productoNombre: string;
  unidadId: string;
  escala: number;
  saldo: string;
  minimo: string | null;
};

type FilaVariante = {
  id: string;
  unidadId: string;
  escala: number;
  activa: number;
  productoActivo: number;
};

function estadoExistencia(saldo: bigint, minimo: bigint | null) {
  if (saldo === 0n) return 'agotado';
  if (minimo !== null && saldo <= minimo) return 'bajo_minimo';
  return 'normal';
}

function presentarExistencia(fila: FilaExistencia) {
  const saldo = leerDecimal(fila.saldo, 4, true);
  const minimo = fila.minimo === null ? null : leerDecimal(fila.minimo, 4, true);
  return {
    sucursalId: fila.sucursalId,
    varianteId: fila.varianteId,
    codigoInterno: fila.codigoInterno,
    nombre: fila.nombre,
    producto: { id: fila.productoId, nombre: fila.productoNombre },
    unidadId: fila.unidadId,
    escala: Number(fila.escala),
    saldo: formatearDecimal(saldo, 4),
    minimo: minimo === null ? null : formatearDecimal(minimo, 4),
    bajoMinimo: minimo !== null && saldo <= minimo,
    estado: estadoExistencia(saldo, minimo),
  };
}

export function leerSucursalSolicitada(consulta: unknown) {
  if (!consulta || typeof consulta !== 'object' || Array.isArray(consulta)) return null;
  const valor = (consulta as Record<string, unknown>).sucursalId;
  return valor === undefined ? null : identificador(valor);
}

export async function listarExistencias(
  consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown, sucursalId: string | null = contexto.sucursalId,
) {
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['sucursalId', 'varianteId', 'busqueda', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const varianteId = parametros.varianteId === undefined ? null : identificador(parametros.varianteId);
  const busqueda = parametros.busqueda === undefined ? null : texto(parametros.busqueda, 120);
  const condiciones = ['e.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [sucursalId];
  if (varianteId !== null) {
    condiciones.push('e.variante_id = CAST(? AS UNSIGNED)');
    valores.push(varianteId);
  }
  if (busqueda !== null) {
    condiciones.push(`(LOCATE(LOWER(?), LOWER(v.nombre)) > 0
      OR LOCATE(LOWER(?), LOWER(v.codigo_interno)) > 0
      OR LOCATE(LOWER(?), LOWER(p.nombre)) > 0)`);
    valores.push(busqueda, busqueda, busqueda);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaExistencia[]>(`
    SELECT CAST(e.sucursal_id AS CHAR) AS sucursalId, CAST(e.variante_id AS CHAR) AS varianteId,
      v.codigo_interno AS codigoInterno, v.nombre, CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
      CAST(e.unidad_id AS CHAR) AS unidadId, e.escala, CAST(e.saldo AS CHAR) AS saldo,
      CAST(e.minimo AS CHAR) AS minimo
    FROM existencias AS e
    JOIN variantes AS v ON v.id = e.variante_id AND v.unidad_id = e.unidad_id AND v.escala = e.escala
    JOIN productos AS p ON p.id = v.producto_id
    ${filtro}
    ORDER BY p.nombre, v.nombre, e.variante_id
    LIMIT ? OFFSET ?`, [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`
    SELECT COUNT(*) AS total FROM existencias AS e
    JOIN variantes AS v ON v.id = e.variante_id AND v.unidad_id = e.unidad_id AND v.escala = e.escala
    JOIN productos AS p ON p.id = v.producto_id
    ${filtro}`, valores);
  return {
    sucursalId,
    existencias: filas.map(presentarExistencia),
    pagina, limite, total: Number(conteo.total),
  };
}

async function consultarExistencia(consultar: Consultar, sucursalId: string, varianteId: string) {
  const [fila] = await consultar<FilaExistencia[]>(`
    SELECT CAST(e.sucursal_id AS CHAR) AS sucursalId, CAST(e.variante_id AS CHAR) AS varianteId,
      v.codigo_interno AS codigoInterno, v.nombre, CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
      CAST(e.unidad_id AS CHAR) AS unidadId, e.escala, CAST(e.saldo AS CHAR) AS saldo,
      CAST(e.minimo AS CHAR) AS minimo
    FROM existencias AS e
    JOIN variantes AS v ON v.id = e.variante_id AND v.unidad_id = e.unidad_id AND v.escala = e.escala
    JOIN productos AS p ON p.id = v.producto_id
    WHERE e.sucursal_id = CAST(? AS UNSIGNED) AND e.variante_id = CAST(? AS UNSIGNED)`, [sucursalId, varianteId]);
  if (!fila) throw new Error('La existencia no existe');
  return presentarExistencia(fila);
}

export async function editarMinimo(
  consultar: Consultar, contexto: ContextoAuditoria, varianteId: string, cuerpo: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const datos = campos(cuerpo, ['minimo']);
  if (!Object.hasOwn(datos, 'minimo')) throw new ErrorHttp(400);
  const minimo = datos.minimo === null ? null : leerDecimal(datos.minimo, 4, true);

  const [variante] = await consultar<FilaVariante[]>(`
    SELECT CAST(v.id AS CHAR) AS id, CAST(v.unidad_id AS CHAR) AS unidadId, v.escala, v.activa,
      p.activo AS productoActivo
    FROM variantes AS v JOIN productos AS p ON p.id = v.producto_id
    WHERE v.id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [varianteId]);
  if (!variante) throw new ErrorHttp(404);
  if (Number(variante.activa) !== 1 || Number(variante.productoActivo) !== 1) throw new ErrorHttp(409);
  if (minimo !== null && Number(variante.escala) === 0 && minimo % 10_000n !== 0n) throw new ErrorHttp(400);

  const [actual] = await consultar<{ saldo: string; minimo: string | null }[]>(`
    SELECT CAST(saldo AS CHAR) AS saldo, CAST(minimo AS CHAR) AS minimo FROM existencias
    WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) FOR UPDATE`,
  [sucursalId, varianteId]);
  const minimoFormateado = minimo === null ? null : formatearDecimal(minimo, 4);
  const anterior = actual?.minimo == null ? null : formatearDecimal(leerDecimal(actual.minimo, 4, true), 4);
  if (!actual) {
    if (minimo === null) throw new ErrorHttp(404);
    await consultar(`
      INSERT INTO existencias (sucursal_id, variante_id, unidad_id, escala, saldo, minimo)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, '0.0000', ?)`,
    [sucursalId, varianteId, variante.unidadId, variante.escala, minimoFormateado]).catch((error: unknown) => {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY') throw new ErrorHttp(409);
      throw error;
    });
  } else {
    if (anterior === minimoFormateado) return consultarExistencia(consultar, sucursalId, varianteId);
    await consultar(`
      UPDATE existencias SET minimo = ? WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED)`,
    [minimoFormateado, sucursalId, varianteId]);
  }
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'inventario.ajustar', entidad: 'existencia', referencia: varianteId,
    cambioDatos: { operacion: 'edicion', minimo: { varianteId, sucursalId, anterior, nuevo: minimoFormateado } },
  });
  return consultarExistencia(consultar, sucursalId, varianteId);
}
