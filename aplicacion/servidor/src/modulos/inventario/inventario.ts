import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { campos, identificador } from '../../infraestructura/validaciones.js';
import type { ContextoAuditoria } from '../../servicios/auditoria.js';

type FilaLote = {
  id: string;
  codigo: string;
  varianteId: string;
  escala: number;
  detalleCompraId: string;
  compraId: string;
  referenciaProveedor: string | null;
  ubicacion: string | null;
  cantidadInicial: string;
  saldo: string;
  proveedorId: string;
  proveedorNombre: string;
  recibidaEn: string;
  costoUnitarioBase: string;
};

function positivo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string' || !/^[1-9][0-9]*$/.test(valor) || Number(valor) > maximo) throw new ErrorHttp(400);
  return Number(valor);
}

export async function listarLotes(consultar: Consultar, contexto: ContextoAuditoria, consulta: unknown, incluirCostos: boolean) {
  if (contexto.sucursalId === null) throw new ErrorHttp(403);
  const parametros = campos(consulta, ['varianteId', 'pagina', 'limite']);
  const limite = parametros.limite === undefined ? 20 : positivo(parametros.limite, 100);
  const pagina = parametros.pagina === undefined ? 1 : positivo(parametros.pagina, Number.MAX_SAFE_INTEGER / limite);
  const varianteId = parametros.varianteId === undefined ? null : identificador(parametros.varianteId);
  const condiciones = ['l.sucursal_id = CAST(? AS UNSIGNED)'];
  const valores: unknown[] = [contexto.sucursalId];
  if (varianteId !== null) {
    condiciones.push('l.variante_id = CAST(? AS UNSIGNED)');
    valores.push(varianteId);
  }
  const filtro = `WHERE ${condiciones.join(' AND ')}`;
  const filas = await consultar<FilaLote[]>(`
    SELECT CAST(l.id AS CHAR) AS id, l.codigo, CAST(l.variante_id AS CHAR) AS varianteId, l.escala,
      CAST(l.detalle_compra_id AS CHAR) AS detalleCompraId, CAST(d.compra_id AS CHAR) AS compraId,
      l.referencia_proveedor AS referenciaProveedor, l.ubicacion,
      CAST(l.cantidad_inicial AS CHAR) AS cantidadInicial, CAST(l.saldo AS CHAR) AS saldo,
      CAST(p.id AS CHAR) AS proveedorId, p.nombre AS proveedorNombre,
      DATE_FORMAT(c.recibida_en, '%Y-%m-%dT%H:%i:%s.%fZ') AS recibidaEn,
      CAST(d.costo_unitario_base AS CHAR) AS costoUnitarioBase
    FROM lotes AS l
    JOIN detalle_compra AS d ON d.id = l.detalle_compra_id AND d.sucursal_id = l.sucursal_id
      AND d.variante_id = l.variante_id AND d.escala = l.escala
    JOIN compras AS c ON c.id = d.compra_id AND c.sucursal_id = d.sucursal_id
    JOIN proveedores AS p ON p.id = c.proveedor_id
    ${filtro} ORDER BY c.recibida_en DESC, l.id DESC LIMIT ? OFFSET ?`,
  [...valores, limite, (pagina - 1) * limite]);
  const [conteo] = await consultar<{ total: bigint }[]>(`SELECT COUNT(*) AS total FROM lotes AS l ${filtro}`, valores);
  return {
    sucursalId: contexto.sucursalId,
    lotes: filas.map(fila => ({
      id: fila.id,
      codigo: fila.codigo,
      varianteId: fila.varianteId,
      escala: Number(fila.escala),
      detalleCompraId: fila.detalleCompraId,
      compraId: fila.compraId,
      proveedor: { id: fila.proveedorId, nombre: fila.proveedorNombre },
      recibidaEn: fila.recibidaEn,
      referenciaProveedor: fila.referenciaProveedor,
      ubicacion: fila.ubicacion,
      cantidadInicial: fila.cantidadInicial,
      saldo: fila.saldo,
      ...(incluirCostos ? { costoUnitarioBase: fila.costoUnitarioBase } : {}),
    })),
    pagina, limite, total: Number(conteo.total),
  };
}
