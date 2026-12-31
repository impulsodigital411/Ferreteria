import type { Consultar } from '../../infraestructura/conexion.js';
import { formatearDecimal, leerDecimal } from '../../infraestructura/decimales.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, texto } from '../../infraestructura/validaciones.js';
import type { ContextoAuditoria } from '../../servicios/auditoria.js';
import { enteroPositivo } from './comunes.js';

type FilaArticulo = {
  presentacionId: string;
  presentacionCodigo: string;
  presentacionNombre: string;
  factor: string;
  unidadId: string;
  unidadCodigo: string;
  escala: number;
  varianteId: string;
  varianteCodigo: string;
  varianteNombre: string;
  productoId: string;
  productoNombre: string;
  precioGeneral: string | null;
  precioSucursal: string | null;
  saldo: string | null;
};

type FilaLote = {
  id: string;
  codigo: string;
  referenciaProveedor: string | null;
  ubicacion: string | null;
  varianteId: string;
  saldo: string;
  costoUnitarioBase: string;
};

function marcas(cantidad: number) {
  return Array.from({ length: cantidad }, () => 'CAST(? AS UNSIGNED)').join(', ');
}

function precioArticulo(fila: FilaArticulo) {
  const general = fila.precioGeneral === null ? null : leerDecimal(fila.precioGeneral, 4, false);
  const sucursal = fila.precioSucursal === null ? null : leerDecimal(fila.precioSucursal, 4, false);
  if (sucursal !== null) return { precio: sucursal, origen: 'sucursal' as const };
  if (general !== null) return { precio: general, origen: 'general' as const };
  return { precio: null, origen: null };
}

export async function listarArticulosVenta(
  consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown, incluirCostos: boolean,
) {
  const sucursalId = contexto.sucursalId;
  if (sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['busqueda', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : enteroPositivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : enteroPositivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const busqueda = parametros.busqueda === undefined ? null : texto(parametros.busqueda, 120);
  const condiciones = ['pr.activa = 1', 'v.activa = 1', 'p.activo = 1'];
  const valoresFiltro: unknown[] = [];
  if (busqueda !== null) {
    condiciones.push(`(LOCATE(LOWER(?), LOWER(p.nombre)) > 0
      OR LOCATE(LOWER(?), LOWER(v.nombre)) > 0
      OR LOCATE(LOWER(?), LOWER(v.codigo_interno)) > 0
      OR LOCATE(LOWER(?), LOWER(pr.nombre)) > 0
      OR LOCATE(LOWER(?), LOWER(pr.codigo)) > 0)`);
    valoresFiltro.push(busqueda, busqueda, busqueda, busqueda, busqueda);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaArticulo[]>(`
    SELECT CAST(pr.id AS CHAR) AS presentacionId, pr.codigo AS presentacionCodigo,
      pr.nombre AS presentacionNombre, CAST(pr.factor AS CHAR) AS factor,
      CAST(u.id AS CHAR) AS unidadId, u.codigo AS unidadCodigo, pr.escala,
      CAST(v.id AS CHAR) AS varianteId, v.codigo_interno AS varianteCodigo, v.nombre AS varianteNombre,
      CAST(p.id AS CHAR) AS productoId, p.nombre AS productoNombre,
      CAST(pg.precio AS CHAR) AS precioGeneral, CAST(ps.precio AS CHAR) AS precioSucursal,
      CAST(e.saldo AS CHAR) AS saldo
    FROM presentaciones AS pr
    JOIN variantes AS v ON v.id = pr.variante_id AND v.unidad_id = pr.unidad_id AND v.escala = pr.escala
    JOIN productos AS p ON p.id = v.producto_id
    JOIN unidades AS u ON u.id = pr.unidad_id
    LEFT JOIN precios AS pg ON pg.variante_id = v.id
    LEFT JOIN precios_sucursal AS ps ON ps.variante_id = v.id AND ps.sucursal_id = CAST(? AS UNSIGNED)
    LEFT JOIN existencias AS e ON e.variante_id = v.id AND e.sucursal_id = CAST(? AS UNSIGNED)
    ${filtro}
    ORDER BY p.nombre, v.nombre, pr.nombre, pr.id
    LIMIT ? OFFSET ?`, [sucursalId, sucursalId, ...valoresFiltro, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`
    SELECT COUNT(*) AS total
    FROM presentaciones AS pr
    JOIN variantes AS v ON v.id = pr.variante_id AND v.unidad_id = pr.unidad_id AND v.escala = pr.escala
    JOIN productos AS p ON p.id = v.producto_id
    ${filtro}`, valoresFiltro);

  const varianteIds = [...new Set(filas.map(fila => fila.varianteId))];
  const lotesPorVariante = new Map<string, FilaLote[]>();
  if (varianteIds.length) {
    const lotes = await consultar<FilaLote[]>(`
      SELECT CAST(l.id AS CHAR) AS id, l.codigo, l.referencia_proveedor AS referenciaProveedor, l.ubicacion,
        CAST(l.variante_id AS CHAR) AS varianteId, CAST(l.saldo AS CHAR) AS saldo,
        CAST(d.costo_unitario_base AS CHAR) AS costoUnitarioBase
      FROM lotes AS l
      JOIN detalle_compra AS d ON d.id = l.detalle_compra_id AND d.sucursal_id = l.sucursal_id
        AND d.variante_id = l.variante_id AND d.escala = l.escala
      WHERE l.sucursal_id = CAST(? AS UNSIGNED) AND l.saldo > 0
        AND l.variante_id IN (${marcas(varianteIds.length)})
      ORDER BY l.variante_id, l.codigo, l.id`, [sucursalId, ...varianteIds]);
    for (const lote of lotes) {
      const lista = lotesPorVariante.get(lote.varianteId) ?? [];
      lista.push(lote);
      lotesPorVariante.set(lote.varianteId, lista);
    }
  }

  return {
    sucursalId,
    articulos: filas.map(fila => {
      const { precio, origen } = precioArticulo(fila);
      const saldo = fila.saldo === null ? 0n : leerDecimal(fila.saldo, 4, true);
      return {
        presentacionId: fila.presentacionId,
        presentacionCodigo: fila.presentacionCodigo,
        presentacionNombre: fila.presentacionNombre,
        factor: formatearDecimal(leerDecimal(fila.factor, 4, false), 4),
        unidadId: fila.unidadId,
        unidadCodigo: fila.unidadCodigo,
        escala: Number(fila.escala),
        varianteId: fila.varianteId,
        varianteCodigo: fila.varianteCodigo,
        varianteNombre: fila.varianteNombre,
        productoId: fila.productoId,
        productoNombre: fila.productoNombre,
        precioUnitarioBase: precio === null ? null : formatearDecimal(precio, 4),
        precioOrigen: origen,
        existencia: formatearDecimal(saldo, 4),
        lotes: (lotesPorVariante.get(fila.varianteId) ?? []).map(lote => ({
          id: lote.id,
          codigo: lote.codigo,
          referenciaProveedor: lote.referenciaProveedor,
          ubicacion: lote.ubicacion,
          saldo: formatearDecimal(leerDecimal(lote.saldo, 4, true), 4),
          ...(incluirCostos
            ? { costoUnitarioBase: formatearDecimal(leerDecimal(lote.costoUnitarioBase, 4, true), 4) }
            : {}),
        })),
      };
    }),
    pagina,
    limite,
    total: Number(conteo.total),
  };
}
