import { esTransaccionActiva, type Consultar } from '../infraestructura/conexion.js';
import { esIdPersistente } from '../infraestructura/identificadores.js';
import { esClavePermiso, esEfectoPermiso, type ClavePermiso, type EfectoPermiso } from '../modulos/permisos/catalogo.js';

const entidades = ['perfil', 'usuario', 'sucursal', 'configuracion', 'movimiento_inventario', 'venta', 'caja'] as const;

export type ContextoAuditoria = {
  readonly usuarioId: string;
  readonly sucursalId: string | null;
  readonly idSolicitud: string;
};

type EventoAuditoria = {
  tipo: ClavePermiso;
  entidad: typeof entidades[number];
  referencia: string;
  cambioPermiso?: { permiso: ClavePermiso; anterior: EfectoPermiso | null; nuevo: EfectoPermiso | null };
};

export async function registrarEventoAuditoria(consultar: Consultar, contexto: ContextoAuditoria, evento: EventoAuditoria): Promise<void> {
  if (!esTransaccionActiva(consultar)) throw new Error('La auditoría requiere una transacción activa');
  if (!esIdPersistente(contexto.usuarioId) || (contexto.sucursalId !== null && !esIdPersistente(contexto.sucursalId))
    || typeof contexto.idSolicitud !== 'string'
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(contexto.idSolicitud)
    || !esClavePermiso(evento.tipo) || !entidades.includes(evento.entidad) || !esIdPersistente(evento.referencia)) {
    throw new Error('Contexto o evento de auditoría inválido');
  }

  const cambio = evento.cambioPermiso;
  if (cambio && (evento.tipo !== 'permisos.administrar' || !esClavePermiso(cambio.permiso)
    || (cambio.anterior !== null && !esEfectoPermiso(cambio.anterior))
    || (cambio.nuevo !== null && !esEfectoPermiso(cambio.nuevo)))) {
    throw new Error('Detalle de auditoría inválido');
  }

  const detalle = cambio
    ? { idSolicitud: contexto.idSolicitud, permiso: cambio.permiso, anterior: cambio.anterior, nuevo: cambio.nuevo }
    : { idSolicitud: contexto.idSolicitud };

  await consultar(`INSERT INTO eventos_auditoria (usuario_id, sucursal_id, tipo, entidad, referencia, detalle)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?)`,
  [contexto.usuarioId, contexto.sucursalId, evento.tipo, evento.entidad, evento.referencia, JSON.stringify(detalle)]);
}
