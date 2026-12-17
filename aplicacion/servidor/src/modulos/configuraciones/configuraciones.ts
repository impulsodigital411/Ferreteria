import type { Consultar } from '../../infraestructura/conexion.js';
import { ErrorHttp } from '../../infraestructura/errores-http.js';
import { booleano, campos, identificador, propagarDuplicado } from '../../infraestructura/validaciones.js';
import { registrarEventoAuditoria, type ContextoAuditoria } from '../../servicios/auditoria.js';
import { CLAVE_STOCK_EXTERNO, leerConfiguracionStock } from './valores.js';

export async function editarConfiguracionStock(consultar: Consultar, contexto: ContextoAuditoria, cuerpo: unknown) {
  const datos = campos(cuerpo, ['valor', 'version']);
  const valor = booleano(datos.valor);
  const version = datos.version === '0' ? '0' : identificador(datos.version);
  const { sucursalId } = contexto;
  const anterior = await leerConfiguracionStock(consultar, sucursalId);
  if (anterior.version !== version || version === '18446744073709551615') throw new ErrorHttp(409);

  const ambito = sucursalId === null ? 'g' : 's' + sucursalId;
  if (version === '0') {
    await consultar('INSERT INTO configuraciones (sucursal_id, clave, valor) VALUES (CAST(? AS UNSIGNED), ?, ?)',
      [sucursalId, CLAVE_STOCK_EXTERNO, JSON.stringify(valor)]).catch(propagarDuplicado);
  } else {
    const { affectedRows } = await consultar<{ affectedRows: number }>(`UPDATE configuraciones SET valor = ?,
      version = version + 1, actualizada_en = UTC_TIMESTAMP(6)
      WHERE ambito_unico = ? AND clave = ? AND version = CAST(? AS UNSIGNED)`,
    [JSON.stringify(valor), ambito, CLAVE_STOCK_EXTERNO, version]);
    if (affectedRows !== 1) throw new ErrorHttp(409);
  }

  const [registro] = await consultar<{ id: string }[]>(`
    SELECT CAST(id AS CHAR) AS id FROM configuraciones WHERE ambito_unico = ? AND clave = ?`,
  [ambito, CLAVE_STOCK_EXTERNO]);
  const nueva = await leerConfiguracionStock(consultar, sucursalId);
  await registrarEventoAuditoria(consultar, contexto, {
    tipo: sucursalId === null ? 'configuraciones.editar_general' : 'configuraciones.editar',
    entidad: 'configuracion', referencia: registro.id,
    cambioDatos: {
      operacion: 'configuracion',
      configuracion: { clave: CLAVE_STOCK_EXTERNO, version: nueva.version, anterior: anterior.valor, nuevo: valor },
    },
  });
  return nueva;
}
