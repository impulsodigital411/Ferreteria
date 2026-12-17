import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';

export const CLAVE_STOCK_EXTERNO = 'inventario.consulta_otras_sucursales';

export function exigirClaveConfiguracion(clave: string) {
  if (clave !== CLAVE_STOCK_EXTERNO) throw new ErrorHttp(404);
}

export async function leerConfiguracionStock(consultar: Consultar, sucursalId: string | null, bloquear = false) {
  const ambito = sucursalId === null ? 'g' : 's' + sucursalId;
  const filas = await consultar<{ ambito: string; valor: number; version: string }[]>(`
    SELECT ambito_unico AS ambito, JSON_TYPE(valor) = 'BOOLEAN' AND JSON_UNQUOTE(valor) = 'true' AS valor,
      CAST(version AS CHAR) AS version
    FROM configuraciones WHERE clave = ? AND ambito_unico IN ('g', ?)
    ${bloquear ? 'LOCK IN SHARE MODE' : ''}`, [CLAVE_STOCK_EXTERNO, ambito]);
  const local = sucursalId === null ? undefined : filas.find(fila => fila.ambito === ambito);
  const general = filas.find(fila => fila.ambito === 'g');
  const actual = sucursalId === null ? general : local;
  const efectiva = local ?? general;
  return {
    clave: CLAVE_STOCK_EXTERNO,
    sucursalId,
    valor: actual ? actual.valor === 1 : null,
    version: actual?.version ?? '0',
    valorEfectivo: efectiva ? efectiva.valor === 1 : true,
    origen: local ? 'sucursal' : general ? 'general' : 'predeterminado',
  };
}
