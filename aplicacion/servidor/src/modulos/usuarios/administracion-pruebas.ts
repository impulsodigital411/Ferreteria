import type { FastifyInstance, HTTPMethods } from 'fastify';
import { construirServidor } from '../../servidor.js';
import { crearHashContrasena } from '../acceso/contrasenas.js';
import { iniciarMariaDbDePruebas } from '../acceso/mariadb-pruebas.js';

export const contrasenaFicticia = 'clave local de pruebas';
export const cuentaPruebas = "'acceso_pruebas'@'127.0.0.1'";
const cabeceras = { origin: 'http://127.0.0.1:5173', 'x-proteccion-csrf': '1' };

export async function iniciarAdministracionDePruebas(
  binarios: string, opciones: { directorioAdjuntos?: string } = {},
) {
  const base = await iniciarMariaDbDePruebas(binarios);
  let servidor: FastifyInstance | undefined;
  const db = base.administrador;
  try {
    for (const tabla of ['usuarios', 'perfiles', 'sucursales', 'usuario_sucursales', 'configuraciones', 'proveedores']) {
      await db.query(`GRANT INSERT, UPDATE ON ferreteria_mya.${tabla} TO ${cuentaPruebas}`);
    }
    for (const tabla of ['perfil_permisos', 'usuario_permisos']) {
      await db.query(`GRANT INSERT, UPDATE, DELETE ON ferreteria_mya.${tabla} TO ${cuentaPruebas}`);
    }
    for (const tabla of ['solicitudes_idempotentes', 'existencias', 'conteos_iniciales', 'precios', 'precios_sucursal',
      'cajas', 'sesiones_caja']) {
      await db.query(`GRANT INSERT, UPDATE ON ferreteria_mya.${tabla} TO ${cuentaPruebas}`);
    }
    for (const tabla of ['compras', 'detalle_compra', 'movimientos_stock', 'historial_precios', 'adjuntos_compra',
      'movimientos_caja', 'arqueos_caja', 'ventas', 'detalle_venta', 'salida_lotes', 'pagos']) {
      await db.query(`GRANT INSERT ON ferreteria_mya.${tabla} TO ${cuentaPruebas}`);
    }
    await db.query(`GRANT INSERT, UPDATE ON ferreteria_mya.lotes TO ${cuentaPruebas}`);
    await db.query(`GRANT INSERT ON ferreteria_mya.eventos_auditoria TO ${cuentaPruebas}`);
    await db.query("INSERT INTO sucursales (id, codigo, nombre) VALUES (1,'CENTRO','Centro'), (2,'NORTE','Norte'), (3,'SUR','Sur')");
    const huella = await crearHashContrasena(contrasenaFicticia);
    for (const [id, nombre, perfil] of [[1, 'admin-centro', 'administrador'], [2, 'admin-norte', 'administrador'], [3, 'operador', 'vendedor']] as const) {
      await db.query(`INSERT INTO usuarios (id, nombre_usuario, nombre, perfil_id, contrasena_hash)
        SELECT ?, ?, ?, id, ? FROM perfiles WHERE codigo = ?`, [id, nombre, nombre, huella, perfil]);
    }
    await db.query('INSERT INTO usuario_sucursales (usuario_id, sucursal_id) VALUES (1,1), (2,2), (3,1)');
    const configuracion = opciones.directorioAdjuntos
      ? { ...base.configuracion, almacenamientoAdjuntos: { directorio: opciones.directorioAdjuntos } }
      : base.configuracion;
    ({ servidor } = await construirServidor(configuracion));
  } catch (error) {
    await base.cerrar();
    throw error;
  }

  const api = servidor;
  function pedir(method: HTTPMethods, ruta: string, cookie?: string, payload?: object) {
    return api.inject({ method, url: '/api/v1' + ruta, headers: { ...cabeceras, ...(cookie ? { cookie } : {}) }, payload });
  }

  async function ingresar(nombreUsuario: string, sucursalId?: string, contrasena = contrasenaFicticia) {
    const respuesta = await pedir('POST', '/acceso/login', undefined, { nombreUsuario, contrasena, sucursalId });
    const cookie = respuesta.headers['set-cookie'];
    if (respuesta.statusCode !== 200 || typeof cookie !== 'string') throw new Error('No se pudo iniciar la sesión ficticia');
    return cookie.split(';')[0];
  }

  return {
    db, pedir, ingresar, api,
    cerrar: async () => { try { await api.close(); } finally { await base.cerrar(); } },
  };
}
