const origen = (import.meta.env.VITE_API_ORIGEN ?? (import.meta.env.DEV ? 'http://127.0.0.1:3001' : '')).replace(/\/$/, '');

export type Identidad = { id: string; codigo: string; nombre: string };
export type Cuenta = { id: string; nombreUsuario: string; nombre: string };
export type Sucursal = Identidad & { activa: boolean; creadaEn: string };
export type Capacidades = Record<
  'usuarios' | 'perfiles' | 'permisos' | 'sucursales' | 'sucursalActiva' | 'asignaciones'
  | 'configuracionGeneral' | 'configuracionSucursal'
  | 'proveedores' | 'compras' | 'comprasRegistrar' | 'comprasAdjuntos'
  | 'inventario' | 'inventarioAjustar' | 'inventarioOtrasSucursales'
  | 'cajas' | 'cajasAdministrar' | 'cajaAbrir' | 'cajaRegistrarMovimiento' | 'cajaCerrar', boolean
>;
export type Contexto = {
  usuario: Cuenta;
  perfil: Identidad;
  sucursalActiva: Identidad;
  capacidades: Capacidades;
};

export type Salud = {
  ok: boolean;
  servicio: string;
  version: string;
  commit: string;
  timestamp: string;
};

const mensajes: Record<number, string> = {
  413: 'El archivo supera el tamaño máximo permitido de 10 MiB.',
  415: 'El formato del archivo no está admitido. Usá JPEG, PNG o WebP.',
  400: 'Revisá los datos ingresados.',
  401: 'La sesión terminó. Volvé a ingresar.',
  403: 'No tenés permiso para realizar esta operación.',
  404: 'El recurso solicitado ya no está disponible.',
  409: 'Los datos entran en conflicto con el estado actual.',
  429: 'Hay demasiados intentos. Esperá unos minutos y volvé a probar.',
  503: 'El servicio está temporalmente indisponible. Volvé a intentar.',
};

export class ErrorApi extends Error {
  constructor(readonly estado: number, readonly datos?: { idSolicitud?: string; sucursales?: Identidad[] }) {
    super(mensajes[estado] ?? 'No pudimos completar la operación. Volvé a intentar.');
  }
}

type Opciones = {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  datos?: unknown;
  cuerpo?: BodyInit;
  cabeceras?: Record<string, string>;
  signal?: AbortSignal;
  acceso?: boolean;
};

export type ClienteApi = <Resultado>(ruta: string, opciones?: Opciones) => Promise<Resultado>;

export const solicitar: ClienteApi = async <Resultado>(ruta: string, opciones: Opciones = {}) => {
  const { metodo = 'GET', datos, cuerpo, cabeceras, signal, acceso = false } = opciones;
  const respuesta = await fetch(origen + '/api/v1' + ruta, {
    method: metodo, credentials: 'include', signal, cache: 'no-store',
    headers: {
      'X-Proteccion-CSRF': '1',
      ...(datos !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...cabeceras,
    },
    body: cuerpo ?? (datos === undefined ? undefined : JSON.stringify(datos)),
  });
  if (!respuesta.ok) {
    const detalle = await respuesta.json().catch(() => undefined);
    if (!acceso && (respuesta.status === 401 || respuesta.status === 403)) {
      window.dispatchEvent(new CustomEvent('acceso-administrativo', { detail: respuesta.status }));
    }
    throw new ErrorApi(respuesta.status, detalle);
  }
  return (respuesta.status === 204 ? undefined : await respuesta.json()) as Resultado;
};

export async function descargarArchivo(ruta: string, signal?: AbortSignal) {
  const respuesta = await fetch(origen + '/api/v1' + ruta, {
    method: 'GET', credentials: 'include', signal, cache: 'no-store',
    headers: { 'X-Proteccion-CSRF': '1' },
  });
  if (!respuesta.ok) {
    const detalle = await respuesta.json().catch(() => undefined);
    if (respuesta.status === 401 || respuesta.status === 403) {
      window.dispatchEvent(new CustomEvent('acceso-administrativo', { detail: respuesta.status }));
    }
    throw new ErrorApi(respuesta.status, detalle);
  }
  return respuesta.blob();
}

export function mensajeError(error: unknown, conflicto?: string) {
  if (error instanceof ErrorApi) return error.estado === 409 && conflicto ? conflicto : error.message;
  return 'No pudimos conectar con la API. Revisá la conexión y volvé a intentar.';
}

export type Pagina = { pagina: number; limite: number; total: number };
export type Usuario = Cuenta & { activo: boolean; creadoEn: string; perfil: Identidad };
export type Perfil = Identidad & { activo: boolean; descripcion: string | null };
export type Efecto = 'conceder' | 'denegar';
export type Permiso = { clave: string; alcance: string; descripcion: string };
export type Regla = { permiso: string; efecto: Efecto };
export type Asignacion = {
  usuarioId: string; nombreUsuario: string; vigente: boolean; asignadaEn: string; revocadaEn: string | null;
};

export type Proveedor = {
  id: string; nombre: string; identificadorComercial: string | null; contacto: string | null; activo: boolean;
};
export type OrigenIngreso = 'compra' | 'carga_inicial';
export type Ingreso = {
  id: string; sucursalId: string; origen: OrigenIngreso; referencia: string | null;
  recibidaEn: string; registradaEn: string; usuario: { id: string; nombre: string };
  cantidadLineas: number; importeTotal?: string;
};
export type ResumenCompra = {
  id: string; sucursalId: string; origen: OrigenIngreso; referencia: string | null;
  recibidaEn: string; registradaEn: string; proveedor: { id: string; nombre: string };
  usuario: { id: string; nombre: string }; cantidadLineas: number; importeTotal?: string;
};
export type LoteCompra = {
  id: string; codigo: string; referenciaProveedor: string | null; ubicacion: string | null;
  cantidadInicial: string; saldo: string;
};
export type DetalleCompra = {
  id: string; varianteId: string; presentacionId: string; escala: number; factor: string;
  cantidadPresentacion: string; cantidadBase: string; importe?: string; costoUnitarioBase?: string;
  lotes: LoteCompra[];
};
export type Compra = Omit<ResumenCompra, 'cantidadLineas'> & {
  cantidadLineas: number; detalles: DetalleCompra[];
};
export type FormatoAdjunto = 'jpeg' | 'png' | 'webp';
export type AdjuntoCompra = {
  id: string; compraId: string; formato: FormatoAdjunto; bytes: number; huella: string;
  creadoEn: string; usuario: { id: string; nombre: string };
};
export type Existencia = {
  sucursalId: string; varianteId: string; codigoInterno: string; nombre: string;
  producto: { id: string; nombre: string }; unidadId: string; escala: number; saldo: string;
  minimo: string | null; bajoMinimo: boolean; estado: 'agotado' | 'bajo_minimo' | 'normal';
};
export type LoteInventario = {
  id: string; codigo: string; varianteId: string; escala: number; detalleCompraId: string;
  compraId: string; proveedor: { id: string; nombre: string }; recibidaEn: string;
  referenciaProveedor: string | null; ubicacion: string | null; cantidadInicial: string;
  saldo: string; costoUnitarioBase?: string;
};
export type MovimientoInventario = {
  id: string; loteId: string; loteCodigo: string; varianteId: string; escala: number;
  tipo: 'entrada' | 'ajuste'; cantidad: string; saldoAnterior: string; saldoPosterior: string;
  motivo: string | null; ocurridoEn: string; usuario: { id: string; nombre: string };
};
export type AjusteInventario = {
  sucursalId: string; motivo: string; movimientos: MovimientoInventario[];
};
export type ConteoInicial = {
  id: string; sucursalId: string; estado: 'pendiente' | 'conciliado'; varianteId: string;
  presentacionId: string; escala: number; factor: string; cantidadPresentacion: string;
  cantidadBase: string; proveedor: { id: string; nombre: string } | null; importe?: string | null;
  usuario: { id: string; nombre: string }; detalleCompraId: string | null; compraId: string | null;
  contadoEn: string; conciliadoEn: string | null;
};
export type MedioCaja = 'efectivo' | 'transferencia' | 'tarjeta';
export type TipoMovimientoCaja = 'ingreso' | 'egreso';
export type OrigenMovimientoCaja = 'venta' | 'devolucion' | 'manual';
export type EstadoSesionCaja = 'abierta' | 'cerrada';
export type Caja = {
  id: string; sucursalId: string; codigo: string; nombre: string; activa: boolean; creadaEn: string;
};
export type UsuarioCaja = { id: string; nombre: string; nombreUsuario: string };
export type SesionCaja = {
  id: string; cajaId: string; caja: { id: string; codigo: string; nombre: string }; sucursalId: string;
  estado: EstadoSesionCaja; fondoInicial: string; abiertaEn: string; abiertaPor: UsuarioCaja;
  cerradaEn: string | null; cerradaPor: UsuarioCaja | null; montoDeclarado: string | null;
};
export type MovimientoCaja = {
  id: string; sesionCajaId: string; tipo: TipoMovimientoCaja; medio: MedioCaja; importe: string;
  origen: OrigenMovimientoCaja; motivo: string | null; pagoId: string | null; reintegroId: string | null;
  ocurridoEn: string; usuario: UsuarioCaja;
};
export type ArqueoCaja = {
  id: string; sesionCajaId: string; medio: MedioCaja; montoEsperado: string; montoDeclarado: string;
  diferencia: string; motivo: string | null; registradoEn: string; usuario: UsuarioCaja;
};
export type ResumenMedioCaja = {
  fondoInicial: string; ingresos: string; egresos: string; esperado: string; cantidad: number;
  arqueo: ArqueoCaja | null;
};
export type ResumenCaja = {
  sesion: SesionCaja;
  medios: Record<MedioCaja, ResumenMedioCaja>;
  totales: { fondoInicial: string; ingresos: string; egresos: string; esperado: string };
};
