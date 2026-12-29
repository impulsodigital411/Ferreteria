export const PERFIL_ADMINISTRADOR = 'administrador';

export const CATALOGO_PERMISOS = {
  'permisos.administrar': { alcance: 'administrativo', descripcion: 'Administrar concesiones y restricciones' },
  'perfiles.consultar': { alcance: 'global', descripcion: 'Consultar perfiles' },
  'perfiles.administrar': { alcance: 'administrativo', descripcion: 'Administrar perfiles de acceso' },
  'usuarios.administrar': { alcance: 'administrativo', descripcion: 'Administrar cuentas de usuarios' },
  'sucursales.administrar': { alcance: 'administracion_sucursal', descripcion: 'Administrar sucursales' },
  'sucursales.reasignar': { alcance: 'administrativo', descripcion: 'Reasignar usuarios a sucursales' },
  'configuraciones.editar': { alcance: 'sucursal', descripcion: 'Editar configuración de la sucursal activa' },
  'configuraciones.editar_general': { alcance: 'administrativo', descripcion: 'Administrar configuración general' },
  'catalogo.consultar': { alcance: 'sucursal', descripcion: 'Consultar el catálogo operativo' },
  'catalogo.editar': { alcance: 'global', descripcion: 'Editar el catálogo interno' },
  'proveedores.editar': { alcance: 'global', descripcion: 'Editar proveedores' },
  'compras.consultar': { alcance: 'sucursal', descripcion: 'Consultar ingresos de mercadería' },
  'compras.registrar': { alcance: 'sucursal', descripcion: 'Registrar ingresos de mercadería' },
  'compras.consultar_adjuntos': { alcance: 'sucursal', descripcion: 'Consultar imágenes privadas de compras' },
  'precios.editar_general': { alcance: 'global', descripcion: 'Editar precios generales' },
  'precios.editar_sucursal': { alcance: 'sucursal', descripcion: 'Editar precios de la sucursal activa' },
  'precios.ajustar_masivo': { alcance: 'global', descripcion: 'Confirmar ajustes masivos de precios' },
  'inventario.consultar': { alcance: 'sucursal', descripcion: 'Consultar existencias de la sucursal activa' },
  'inventario.consultar_otras_sucursales': { alcance: 'stock_externo', descripcion: 'Consultar existencias de otra sucursal autorizada' },
  'inventario.ajustar': { alcance: 'sucursal', descripcion: 'Ajustar inventario de la sucursal activa' },
  'ventas.registrar': { alcance: 'sucursal', descripcion: 'Registrar ventas en la sucursal activa' },
  'ventas.anular': { alcance: 'sucursal', descripcion: 'Anular ventas de la sucursal activa' },
  'ventas.devolver': { alcance: 'sucursal', descripcion: 'Registrar devoluciones de ventas' },
  'ventas.ajustar_total': { alcance: 'sucursal', descripcion: 'Aplicar descuentos y recargos en ventas de la sucursal activa' },
  'caja.cobrar': { alcance: 'sucursal', descripcion: 'Cobrar en la sucursal activa' },
  'caja.abrir': { alcance: 'sucursal', descripcion: 'Abrir cajas en la sucursal activa' },
  'caja.cerrar': { alcance: 'sucursal', descripcion: 'Cerrar cajas en la sucursal activa' },
  'caja.registrar_movimiento': { alcance: 'sucursal', descripcion: 'Registrar ingresos y egresos manuales de caja' },
  'costos.consultar': { alcance: 'sucursal', descripcion: 'Consultar costos de la sucursal activa' },
  'ganancias.consultar': { alcance: 'sucursal', descripcion: 'Consultar ganancias de la sucursal activa' },
  'auditoria.consultar_simple': { alcance: 'sucursal', descripcion: 'Consultar información operativa de auditoría' },
  'auditoria.consultar_avanzada': { alcance: 'sucursal', descripcion: 'Consultar movimientos y detalles de auditoría' },
  'auditoria.consultar_global': { alcance: 'global', descripcion: 'Consultar auditoría de alcance global junto con el permiso de la vista' },
} as const;

export type ClavePermiso = keyof typeof CATALOGO_PERMISOS;
export type EfectoPermiso = 'conceder' | 'denegar';

export function esClavePermiso(valor: unknown): valor is ClavePermiso {
  return typeof valor === 'string' && Object.hasOwn(CATALOGO_PERMISOS, valor);
}

export function esEfectoPermiso(valor: unknown): valor is EfectoPermiso {
  return valor === 'conceder' || valor === 'denegar';
}
