import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador, texto } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import {
  MAXIMO_VERSION,
  detallePrecioAuditoria,
  esDuplicado,
  formatearMargen,
  formatearPrecio,
  leerMargenGuardado,
  leerMargenOpcional,
  leerPrecioGuardado,
  leerPrecioOpcional,
  leerPrecioRequerido,
  leerVersion,
  positivo,
  presentarDetallePrecio,
  type FilaDetallePrecio,
} from './comunes.js';

type FilaPrecio = {
  precio: string | null;
  margenObjetivo: string | null;
  version: string;
  actualizadoEn: string;
};

type FilaPrecioBloqueado = {
  precio: string | null;
  margenObjetivo: string | null;
  version: string;
};

type FilaHistorial = {
  id: string;
  varianteId: string;
  sucursalId: string | null;
  version: string;
  precioAnterior: string | null;
  precioNuevo: string | null;
  margenAnterior: string | null;
  margenNuevo: string | null;
  ocurridoEn: string;
  usuarioId: string;
  usuarioNombre: string;
};

type FilaVarianteActiva = {
  activa: number;
  productoActivo: number;
};

const consultaDetalle = `
  SELECT CAST(v.id AS CHAR) AS varianteId, v.codigo_interno AS codigoInterno, v.nombre,
    v.activa AS varianteActiva, CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
    p.activo AS productoActivo, CAST(c.id AS CHAR) AS categoriaId, c.nombre AS categoriaNombre,
    CAST(m.id AS CHAR) AS marcaId, m.nombre AS marcaNombre,
    CAST(g.precio AS CHAR) AS generalPrecio, CAST(g.margen_objetivo AS CHAR) AS generalMargen,
    CAST(g.version AS CHAR) AS generalVersion,
    DATE_FORMAT(g.actualizado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS generalActualizadoEn,
    CAST(ps.precio AS CHAR) AS sucursalPrecio, CAST(ps.margen_objetivo AS CHAR) AS sucursalMargen,
    CAST(ps.version AS CHAR) AS sucursalVersion,
    DATE_FORMAT(ps.actualizado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS sucursalActualizadoEn
  FROM variantes AS v
  JOIN productos AS p ON p.id = v.producto_id
  JOIN categorias AS c ON c.id = p.categoria_id
  LEFT JOIN marcas AS m ON m.id = p.marca_id
  LEFT JOIN precios AS g ON g.variante_id = v.id
  LEFT JOIN precios_sucursal AS ps ON ps.variante_id = v.id AND ps.sucursal_id = CAST(? AS UNSIGNED)`;

export async function registrarHistorialPrecio(consultar: Consultar, datos: {
  varianteId: string;
  sucursalId: string | null;
  usuarioId: string;
  solicitudId: string | null;
  version: bigint;
  precioAnterior: bigint | null;
  precioNuevo: bigint | null;
  margenAnterior: bigint | null;
  margenNuevo: bigint | null;
}) {
  const { insertId } = await consultar<{ insertId: bigint }>(`
    INSERT INTO historial_precios (variante_id, sucursal_id, usuario_id, solicitud_id, version,
      precio_anterior, precio_nuevo, margen_anterior, margen_nuevo)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), CAST(? AS UNSIGNED),
      ?, ?, ?, ?)`,
  [datos.varianteId, datos.sucursalId, datos.usuarioId, datos.solicitudId, datos.version.toString(),
    formatearPrecio(datos.precioAnterior), formatearPrecio(datos.precioNuevo),
    formatearMargen(datos.margenAnterior), formatearMargen(datos.margenNuevo)]);
  return String(insertId);
}

export async function verificarVarianteActiva(consultar: Consultar, varianteId: string) {
  const [variante] = await consultar<FilaVarianteActiva[]>(`
    SELECT v.activa, p.activo AS productoActivo
    FROM variantes AS v JOIN productos AS p ON p.id = v.producto_id
    WHERE v.id = CAST(? AS UNSIGNED) LOCK IN SHARE MODE`, [varianteId]);
  if (!variante) throw new ErrorHttp(404);
  if (Number(variante.activa) !== 1 || Number(variante.productoActivo) !== 1) throw new ErrorHttp(409);
}

export async function consultarDetallePrecio(consultar: Consultar, sucursalId: string, varianteId: string) {
  const [fila] = await consultar<FilaDetallePrecio[]>(`
    ${consultaDetalle}
    WHERE v.id = CAST(? AS UNSIGNED)`, [sucursalId, varianteId]);
  if (!fila) throw new ErrorHttp(404);
  return presentarDetallePrecio(fila, sucursalId);
}

async function consultarPrecioGeneral(consultar: Consultar, varianteId: string) {
  const [fila] = await consultar<FilaPrecio[]>(`
    SELECT CAST(precio AS CHAR) AS precio, CAST(margen_objetivo AS CHAR) AS margenObjetivo,
      CAST(version AS CHAR) AS version, DATE_FORMAT(actualizado_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS actualizadoEn
    FROM precios WHERE variante_id = CAST(? AS UNSIGNED)`, [varianteId]);
  return presentarPrecioGeneral(varianteId, fila);
}

function presentarPrecioGeneral(varianteId: string, fila?: FilaPrecio) {
  const precio = fila ? leerPrecioGuardado(fila.precio) : null;
  const margen = fila ? leerMargenGuardado(fila.margenObjetivo) : null;
  return {
    varianteId,
    precio: formatearPrecio(precio),
    margenObjetivo: formatearMargen(margen),
    version: fila?.version ?? '0',
    actualizadoEn: fila?.actualizadoEn ?? null,
  };
}

export async function listarPrecios(consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['varianteId', 'categoriaId', 'marcaId', 'busqueda', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const varianteId = parametros.varianteId === undefined ? null : identificador(parametros.varianteId);
  const categoriaId = parametros.categoriaId === undefined ? null : identificador(parametros.categoriaId);
  const marcaId = parametros.marcaId === undefined ? null : identificador(parametros.marcaId);
  const busqueda = parametros.busqueda === undefined ? null : texto(parametros.busqueda, 120);
  const condiciones = ['1 = 1'];
  const valores: unknown[] = [];
  if (varianteId !== null) {
    condiciones.push('v.id = CAST(? AS UNSIGNED)');
    valores.push(varianteId);
  }
  if (categoriaId !== null) {
    condiciones.push('p.categoria_id = CAST(? AS UNSIGNED)');
    valores.push(categoriaId);
  }
  if (marcaId !== null) {
    condiciones.push('p.marca_id = CAST(? AS UNSIGNED)');
    valores.push(marcaId);
  }
  if (busqueda !== null) {
    condiciones.push(`(LOCATE(LOWER(?), LOWER(v.nombre)) > 0
      OR LOCATE(LOWER(?), LOWER(v.codigo_interno)) > 0
      OR LOCATE(LOWER(?), LOWER(p.nombre)) > 0)`);
    valores.push(busqueda, busqueda, busqueda);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaDetallePrecio[]>(`
    ${consultaDetalle}
    ${filtro}
    ORDER BY p.nombre, v.nombre, v.id
    LIMIT ? OFFSET ?`, [sucursalId, ...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`
    SELECT COUNT(*) AS total
    FROM variantes AS v JOIN productos AS p ON p.id = v.producto_id
    ${filtro}`, valores);
  return {
    sucursalId,
    precios: filas.map(fila => presentarDetallePrecio(fila, sucursalId)),
    pagina, limite, total: Number(conteo.total),
  };
}

export async function editarPrecioGeneral(
  consultar: Consultar, contexto: ContextoAuditoria, varianteId: string, cuerpo: unknown,
) {
  const datos = campos(cuerpo, ['precio', 'margenObjetivo', 'version']);
  const tienePrecio = Object.hasOwn(datos, 'precio');
  const tieneMargen = Object.hasOwn(datos, 'margenObjetivo');
  if (!tienePrecio && !tieneMargen) throw new ErrorHttp(400);
  if (!Object.hasOwn(datos, 'version')) throw new ErrorHttp(400);
  const versionEsperada = leerVersion(datos.version, true);
  const precioEntrada = tienePrecio ? leerPrecioOpcional(datos.precio) : undefined;
  const margenEntrada = tieneMargen ? leerMargenOpcional(datos.margenObjetivo) : undefined;

  await verificarVarianteActiva(consultar, varianteId);
  const [actual] = await consultar<FilaPrecioBloqueado[]>(`
    SELECT CAST(precio AS CHAR) AS precio, CAST(margen_objetivo AS CHAR) AS margenObjetivo,
      CAST(version AS CHAR) AS version
    FROM precios WHERE variante_id = CAST(? AS UNSIGNED) FOR UPDATE`, [varianteId]);
  const versionActual = actual ? leerVersion(actual.version, false) : 0n;
  if (versionEsperada !== versionActual) throw new ErrorHttp(409);

  const precioAnterior = actual ? leerPrecioGuardado(actual.precio) : null;
  const margenAnterior = actual ? leerMargenGuardado(actual.margenObjetivo) : null;
  const precioNuevo = precioEntrada === undefined ? precioAnterior : precioEntrada;
  const margenNuevo = margenEntrada === undefined ? margenAnterior : margenEntrada;
  if (actual && precioNuevo === precioAnterior && margenNuevo === margenAnterior) {
    return consultarPrecioGeneral(consultar, varianteId);
  }
  if (!actual && precioNuevo === null && margenNuevo === null) throw new ErrorHttp(400);

  let versionNueva = 1n;
  if (!actual) {
    await consultar(`
      INSERT INTO precios (variante_id, precio, margen_objetivo, version)
      VALUES (CAST(? AS UNSIGNED), ?, ?, '1')`,
    [varianteId, formatearPrecio(precioNuevo), formatearMargen(margenNuevo)]).catch((error: unknown) => {
      if (esDuplicado(error)) throw new ErrorHttp(409);
      throw error;
    });
  } else {
    if (versionActual >= MAXIMO_VERSION) throw new ErrorHttp(409);
    versionNueva = versionActual + 1n;
    const { affectedRows } = await consultar<{ affectedRows: number }>(`
      UPDATE precios SET precio = ?, margen_objetivo = ?, version = CAST(? AS UNSIGNED), actualizado_en = UTC_TIMESTAMP(6)
      WHERE variante_id = CAST(? AS UNSIGNED) AND version = CAST(? AS UNSIGNED)`,
    [formatearPrecio(precioNuevo), formatearMargen(margenNuevo), versionNueva.toString(),
      varianteId, versionActual.toString()]);
    if (Number(affectedRows) !== 1) throw new ErrorHttp(409);
  }

  await registrarHistorialPrecio(consultar, {
    varianteId, sucursalId: null, usuarioId: contexto.usuarioId, solicitudId: null, version: versionNueva,
    precioAnterior, precioNuevo, margenAnterior, margenNuevo,
  });
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'precios.editar_general', entidad: 'precio', referencia: varianteId,
    cambioDatos: {
      operacion: actual ? 'edicion' : 'alta',
      precio: detallePrecioAuditoria(varianteId, null, versionNueva, precioAnterior, precioNuevo, margenAnterior, margenNuevo),
    },
  });
  return consultarPrecioGeneral(consultar, varianteId);
}

export async function editarPrecioSucursal(
  consultar: Consultar, contexto: ContextoAuditoria, varianteId: string, cuerpo: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const datos = campos(cuerpo, ['precio', 'margenObjetivo', 'version']);
  const tienePrecio = Object.hasOwn(datos, 'precio');
  const tieneMargen = Object.hasOwn(datos, 'margenObjetivo');
  if (!tienePrecio && !tieneMargen) throw new ErrorHttp(400);
  if (!Object.hasOwn(datos, 'version')) throw new ErrorHttp(400);
  const versionEsperada = leerVersion(datos.version, true);
  const precioEntrada = tienePrecio ? leerPrecioRequerido(datos.precio) : undefined;
  const margenEntrada = tieneMargen ? leerMargenOpcional(datos.margenObjetivo) : undefined;

  await verificarVarianteActiva(consultar, varianteId);
  const [actual] = await consultar<FilaPrecioBloqueado[]>(`
    SELECT CAST(precio AS CHAR) AS precio, CAST(margen_objetivo AS CHAR) AS margenObjetivo,
      CAST(version AS CHAR) AS version
    FROM precios_sucursal
    WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) FOR UPDATE`,
  [sucursalId, varianteId]);
  const versionActual = actual ? leerVersion(actual.version, false) : 0n;
  if (versionEsperada !== versionActual) throw new ErrorHttp(409);

  const precioAnterior = actual ? leerPrecioGuardado(actual.precio) : null;
  const margenAnterior = actual ? leerMargenGuardado(actual.margenObjetivo) : null;
  const precioNuevo = precioEntrada === undefined ? precioAnterior : precioEntrada;
  const margenNuevo = margenEntrada === undefined ? margenAnterior : margenEntrada;
  if (precioNuevo === null) throw new ErrorHttp(400);
  if (actual && precioNuevo === precioAnterior && margenNuevo === margenAnterior) {
    return consultarDetallePrecio(consultar, sucursalId, varianteId);
  }

  let versionNueva = 1n;
  if (!actual) {
    await consultar(`
      INSERT INTO precios_sucursal (sucursal_id, variante_id, precio, margen_objetivo, version)
      VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, '1')`,
    [sucursalId, varianteId, formatearPrecio(precioNuevo), formatearMargen(margenNuevo)])
      .catch((error: unknown) => {
        if (esDuplicado(error)) throw new ErrorHttp(409);
        throw error;
      });
  } else {
    if (versionActual >= MAXIMO_VERSION) throw new ErrorHttp(409);
    versionNueva = versionActual + 1n;
    const { affectedRows } = await consultar<{ affectedRows: number }>(`
      UPDATE precios_sucursal SET precio = ?, margen_objetivo = ?, version = CAST(? AS UNSIGNED),
        actualizado_en = UTC_TIMESTAMP(6)
      WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) AND version = CAST(? AS UNSIGNED)`,
    [formatearPrecio(precioNuevo), formatearMargen(margenNuevo), versionNueva.toString(),
      sucursalId, varianteId, versionActual.toString()]);
    if (Number(affectedRows) !== 1) throw new ErrorHttp(409);
  }

  await registrarHistorialPrecio(consultar, {
    varianteId, sucursalId, usuarioId: contexto.usuarioId, solicitudId: null, version: versionNueva,
    precioAnterior, precioNuevo, margenAnterior, margenNuevo,
  });
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'precios.editar_sucursal', entidad: 'precio', referencia: varianteId,
    cambioDatos: {
      operacion: actual ? 'edicion' : 'alta',
      precio: detallePrecioAuditoria(varianteId, sucursalId, versionNueva, precioAnterior, precioNuevo, margenAnterior, margenNuevo),
    },
  });
  return consultarDetallePrecio(consultar, sucursalId, varianteId);
}

function leerVersionRetiro(cuerpo: unknown, consulta: unknown) {
  let cuerpoDatos: Record<string, unknown> | null = null;
  if (cuerpo !== undefined && cuerpo !== null) {
    cuerpoDatos = campos(cuerpo, ['version']);
    if (!Object.hasOwn(cuerpoDatos, 'version')) throw new ErrorHttp(400);
  }
  let consultaDatos: Record<string, unknown> | null = null;
  if (consulta && typeof consulta === 'object' && !Array.isArray(consulta) && Object.keys(consulta).length > 0) {
    consultaDatos = campos(consulta, ['version']);
    if (!Object.hasOwn(consultaDatos, 'version')) throw new ErrorHttp(400);
  }
  if (!cuerpoDatos && !consultaDatos) throw new ErrorHttp(400);
  const versionCuerpo = cuerpoDatos ? leerVersion(cuerpoDatos.version, true) : null;
  const versionConsulta = consultaDatos ? leerVersion(consultaDatos.version, true) : null;
  if (versionCuerpo !== null && versionConsulta !== null && versionCuerpo !== versionConsulta) throw new ErrorHttp(400);
  return versionCuerpo ?? versionConsulta!;
}

export async function retirarPrecioSucursal(
  consultar: Consultar, contexto: ContextoAuditoria, varianteId: string, cuerpo: unknown, consulta: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const versionEsperada = leerVersionRetiro(cuerpo, consulta);
  await verificarVarianteActiva(consultar, varianteId);
  const [actual] = await consultar<FilaPrecioBloqueado[]>(`
    SELECT CAST(precio AS CHAR) AS precio, CAST(margen_objetivo AS CHAR) AS margenObjetivo,
      CAST(version AS CHAR) AS version
    FROM precios_sucursal
    WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) FOR UPDATE`,
  [sucursalId, varianteId]);
  if (!actual) throw new ErrorHttp(404);
  const versionActual = leerVersion(actual.version, false);
  if (versionEsperada !== versionActual) throw new ErrorHttp(409);

  const precioAnterior = leerPrecioGuardado(actual.precio);
  const margenAnterior = leerMargenGuardado(actual.margenObjetivo);
  if (precioAnterior === null && margenAnterior === null) {
    return consultarDetallePrecio(consultar, sucursalId, varianteId);
  }
  if (versionActual >= MAXIMO_VERSION) throw new ErrorHttp(409);
  const versionNueva = versionActual + 1n;
  const { affectedRows } = await consultar<{ affectedRows: number }>(`
    UPDATE precios_sucursal SET precio = NULL, margen_objetivo = NULL, version = CAST(? AS UNSIGNED),
      actualizado_en = UTC_TIMESTAMP(6)
    WHERE sucursal_id = CAST(? AS UNSIGNED) AND variante_id = CAST(? AS UNSIGNED) AND version = CAST(? AS UNSIGNED)`,
  [versionNueva.toString(), sucursalId, varianteId, versionActual.toString()]);
  if (Number(affectedRows) !== 1) throw new ErrorHttp(409);
  await registrarHistorialPrecio(consultar, {
    varianteId, sucursalId, usuarioId: contexto.usuarioId, solicitudId: null, version: versionNueva,
    precioAnterior, precioNuevo: null, margenAnterior, margenNuevo: null,
  });
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: 'precios.editar_sucursal', entidad: 'precio', referencia: varianteId,
    cambioDatos: {
      operacion: 'edicion',
      precio: detallePrecioAuditoria(varianteId, sucursalId, versionNueva, precioAnterior, null, margenAnterior, null),
    },
  });
  return consultarDetallePrecio(consultar, sucursalId, varianteId);
}

export async function listarHistorialPrecios(
  consultar: Consultar, contexto: ContextoAuditoria, varianteId: string, consulta: unknown,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['ambito', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  if (parametros.ambito !== undefined && parametros.ambito !== 'general' && parametros.ambito !== 'sucursal') {
    throw new ErrorHttp(400);
  }
  const ambito = parametros.ambito ?? null;
  const [variante] = await consultar<{ id: string }[]>(`
    SELECT CAST(id AS CHAR) AS id FROM variantes WHERE id = CAST(? AS UNSIGNED)`, [varianteId]);
  if (!variante) throw new ErrorHttp(404);

  const condiciones = ['h.variante_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [varianteId];
  if (ambito === 'general') {
    condiciones.push('h.sucursal_id IS NULL');
  } else if (ambito === 'sucursal') {
    condiciones.push('h.sucursal_id = CAST(? AS UNSIGNED)');
    valores.push(sucursalId);
  } else {
    condiciones.push('(h.sucursal_id IS NULL OR h.sucursal_id = CAST(? AS UNSIGNED))');
    valores.push(sucursalId);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaHistorial[]>(`
    SELECT CAST(h.id AS CHAR) AS id, CAST(h.variante_id AS CHAR) AS varianteId,
      CAST(h.sucursal_id AS CHAR) AS sucursalId, CAST(h.version AS CHAR) AS version,
      CAST(h.precio_anterior AS CHAR) AS precioAnterior, CAST(h.precio_nuevo AS CHAR) AS precioNuevo,
      CAST(h.margen_anterior AS CHAR) AS margenAnterior, CAST(h.margen_nuevo AS CHAR) AS margenNuevo,
      DATE_FORMAT(h.ocurrido_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS ocurridoEn,
      CAST(u.id AS CHAR) AS usuarioId, u.nombre AS usuarioNombre
    FROM historial_precios AS h JOIN usuarios AS u ON u.id = h.usuario_id
    ${filtro}
    ORDER BY h.ocurrido_en DESC, h.id DESC
    LIMIT ? OFFSET ?`, [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`
    SELECT COUNT(*) AS total FROM historial_precios AS h ${filtro}`, valores);
  return {
    varianteId,
    sucursalId,
    historial: filas.map(fila => ({
      id: fila.id,
      varianteId: fila.varianteId,
      ambito: fila.sucursalId === null ? 'general' : 'sucursal',
      sucursalId: fila.sucursalId,
      version: fila.version,
      precioAnterior: formatearPrecio(leerPrecioGuardado(fila.precioAnterior)),
      precioNuevo: formatearPrecio(leerPrecioGuardado(fila.precioNuevo)),
      margenAnterior: formatearMargen(leerMargenGuardado(fila.margenAnterior)),
      margenNuevo: formatearMargen(leerMargenGuardado(fila.margenNuevo)),
      ocurridoEn: fila.ocurridoEn,
      usuario: { id: fila.usuarioId, nombre: fila.usuarioNombre },
    })),
    pagina, limite, total: Number(conteo.total),
  };
}
