import { esTransaccionActiva, type Consultar } from '../infraestructura/conexion.js';
import { esIdPersistente } from '../infraestructura/identificadores.js';
import { esClavePermiso, esEfectoPermiso, type ClavePermiso, type EfectoPermiso } from '../modulos/permisos/catalogo.js';
import { CLAVE_STOCK_EXTERNO } from '../modulos/configuraciones/valores.js';

const entidades = ['perfil', 'usuario', 'sucursal', 'configuracion', 'proveedor', 'compra', 'adjunto_compra', 'existencia',
  'movimiento_inventario', 'conteo_inicial', 'precio', 'venta', 'caja', 'sesion_caja', 'movimiento_caja', 'arqueo_caja'] as const;
const operaciones = ['alta', 'edicion', 'desactivacion', 'asignacion', 'revocacion', 'cambio_sucursal', 'configuracion',
  'consulta', 'descarga'] as const;
const camposAuditables = ['nombre', 'nombreUsuario', 'perfilId', 'activo', 'activa', 'credencial', 'codigo', 'descripcion',
  'identificadorComercial', 'contacto'] as const;

export type CampoAuditable = typeof camposAuditables[number];

export type ContextoAuditoria = {
  readonly usuarioId: string;
  readonly sucursalId: string | null;
  readonly idSolicitud: string;
};

type PrecioAuditoria = {
  varianteId: string;
  sucursalId: string | null;
  version: string;
  precioAnterior: string | null;
  precioNuevo: string | null;
  margenAnterior: string | null;
  margenNuevo: string | null;
};

type AjustePreciosAuditoria = {
  porcentaje: string;
  huellaVistaPrevia: string;
  total: number;
};

type AdjuntoAuditoria = {
  compraId: string;
  formato: 'jpeg' | 'png' | 'webp';
  bytes: number;
  huella: string;
};

type EventoAuditoria = {
  tipo: ClavePermiso | 'sesiones.cambiar_sucursal';
  entidad: typeof entidades[number];
  referencia: string;
  cambioPermiso?: { permiso: ClavePermiso; anterior: EfectoPermiso | null; nuevo: EfectoPermiso | null };
  cambioDatos?: {
    operacion: typeof operaciones[number];
    campos?: readonly CampoAuditable[];
    sucursalAnteriorId?: string;
    configuracion?: { clave: typeof CLAVE_STOCK_EXTERNO; version: string; anterior: boolean | null; nuevo: boolean };
    minimo?: { varianteId: string; sucursalId: string; anterior: string | null; nuevo: string | null };
    precio?: PrecioAuditoria;
    ajustePrecios?: AjustePreciosAuditoria;
    adjunto?: AdjuntoAuditoria;
  };
};

function esDecimalAuditado(valor: unknown) {
  return typeof valor === 'string' && /^(0|[1-9][0-9]{0,13})\.[0-9]{4}$/.test(valor);
}

function esDecimalOpcionalAuditado(valor: unknown) {
  return valor === null || esDecimalAuditado(valor);
}

function esPorcentajeAuditado(valor: unknown) {
  return typeof valor === 'string' && /^-?(0|[1-9][0-9]{0,13})\.[0-9]{4}$/.test(valor);
}

export async function registrarEventoAuditoria(consultar: Consultar, contexto: ContextoAuditoria, evento: EventoAuditoria): Promise<void> {
  if (!esTransaccionActiva(consultar)) throw new Error('La auditoría requiere una transacción activa');
  if (!esIdPersistente(contexto.usuarioId) || (contexto.sucursalId !== null && !esIdPersistente(contexto.sucursalId))
    || typeof contexto.idSolicitud !== 'string'
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(contexto.idSolicitud)
    || (!esClavePermiso(evento.tipo) && evento.tipo !== 'sesiones.cambiar_sucursal')
    || !entidades.includes(evento.entidad) || !esIdPersistente(evento.referencia)) {
    throw new Error('Contexto o evento de auditoría inválido');
  }

  const cambio = evento.cambioPermiso;
  if (cambio && (evento.tipo !== 'permisos.administrar' || !esClavePermiso(cambio.permiso)
    || (cambio.anterior !== null && !esEfectoPermiso(cambio.anterior))
    || (cambio.nuevo !== null && !esEfectoPermiso(cambio.nuevo)))) {
    throw new Error('Detalle de auditoría inválido');
  }

  const datos = evento.cambioDatos;
  const configuracion = datos?.configuracion;
  const minimo = datos?.minimo;
  const precio = datos?.precio;
  const ajustePrecios = datos?.ajustePrecios;
  const adjunto = datos?.adjunto;
  if (datos && (cambio || !operaciones.includes(datos.operacion)
    || (datos.campos !== undefined && (!Array.isArray(datos.campos) || datos.campos.some(campo => !camposAuditables.includes(campo))))
    || (datos.sucursalAnteriorId !== undefined && !esIdPersistente(datos.sucursalAnteriorId))
    || (configuracion && (datos.operacion !== 'configuracion' || configuracion.clave !== CLAVE_STOCK_EXTERNO
      || !esIdPersistente(configuracion.version) || (configuracion.anterior !== null && typeof configuracion.anterior !== 'boolean')
      || typeof configuracion.nuevo !== 'boolean'))
    || (minimo && (evento.entidad !== 'existencia' || datos.operacion !== 'edicion'
      || !esIdPersistente(minimo.varianteId) || !esIdPersistente(minimo.sucursalId)
      || (minimo.anterior !== null && typeof minimo.anterior !== 'string')
      || (minimo.nuevo !== null && typeof minimo.nuevo !== 'string')))
    || (precio && (evento.entidad !== 'precio' || (datos.operacion !== 'alta' && datos.operacion !== 'edicion')
      || !esIdPersistente(precio.varianteId)
      || (precio.sucursalId !== null && !esIdPersistente(precio.sucursalId))
      || !esIdPersistente(precio.version)
      || !esDecimalOpcionalAuditado(precio.precioAnterior) || !esDecimalOpcionalAuditado(precio.precioNuevo)
      || !esDecimalOpcionalAuditado(precio.margenAnterior) || !esDecimalOpcionalAuditado(precio.margenNuevo)))
    || (ajustePrecios && (evento.entidad !== 'precio' || datos.operacion !== 'edicion' || !precio
      || !esPorcentajeAuditado(ajustePrecios.porcentaje)
      || typeof ajustePrecios.huellaVistaPrevia !== 'string' || !/^[0-9a-f]{64}$/.test(ajustePrecios.huellaVistaPrevia)
      || !Number.isSafeInteger(ajustePrecios.total) || ajustePrecios.total < 1))
    || (adjunto && (evento.entidad !== 'adjunto_compra'
      || (datos.operacion !== 'alta' && datos.operacion !== 'descarga')
      || !esIdPersistente(adjunto.compraId)
      || !['jpeg', 'png', 'webp'].includes(adjunto.formato)
      || !Number.isSafeInteger(adjunto.bytes) || adjunto.bytes < 1 || adjunto.bytes > 10_485_760
      || typeof adjunto.huella !== 'string' || !/^[0-9a-f]{64}$/.test(adjunto.huella))))) {
    throw new Error('Detalle de auditoría inválido');
  }

  const detalle = {
    idSolicitud: contexto.idSolicitud,
    ...(cambio && { permiso: cambio.permiso, anterior: cambio.anterior, nuevo: cambio.nuevo }),
    ...(datos && {
      operacion: datos.operacion, campos: datos.campos && [...datos.campos], sucursalAnteriorId: datos.sucursalAnteriorId,
    }),
    ...(configuracion && {
      configuracion: { clave: configuracion.clave, version: configuracion.version, anterior: configuracion.anterior, nuevo: configuracion.nuevo },
    }),
    ...(minimo && {
      minimo: { varianteId: minimo.varianteId, sucursalId: minimo.sucursalId, anterior: minimo.anterior, nuevo: minimo.nuevo },
    }),
    ...(precio && {
      precio: {
        varianteId: precio.varianteId, sucursalId: precio.sucursalId, version: precio.version,
        precioAnterior: precio.precioAnterior, precioNuevo: precio.precioNuevo,
        margenAnterior: precio.margenAnterior, margenNuevo: precio.margenNuevo,
      },
    }),
    ...(ajustePrecios && {
      ajustePrecios: {
        porcentaje: ajustePrecios.porcentaje, huellaVistaPrevia: ajustePrecios.huellaVistaPrevia,
        total: ajustePrecios.total,
      },
    }),
    ...(adjunto && {
      adjunto: {
        compraId: adjunto.compraId, formato: adjunto.formato, bytes: adjunto.bytes, huella: adjunto.huella,
      },
    }),
  };

  await consultar(`INSERT INTO eventos_auditoria (usuario_id, sucursal_id, tipo, entidad, referencia, detalle)
    VALUES (CAST(? AS UNSIGNED), CAST(? AS UNSIGNED), ?, ?, ?, ?)`,
  [contexto.usuarioId, contexto.sucursalId, evento.tipo, evento.entidad, evento.referencia, JSON.stringify(detalle)]);
}
