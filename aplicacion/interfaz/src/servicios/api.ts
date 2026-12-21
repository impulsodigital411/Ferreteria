const origen = (import.meta.env.VITE_API_ORIGEN ?? (import.meta.env.DEV ? 'http://127.0.0.1:3001' : '')).replace(/\/$/, '');

export type Identidad = { id: string; codigo: string; nombre: string };
export type Cuenta = { id: string; nombreUsuario: string; nombre: string };
export type Sucursal = Identidad & { activa: boolean; creadaEn: string };
export type Capacidades = Record<
  'usuarios' | 'perfiles' | 'permisos' | 'sucursales' | 'sucursalActiva' | 'asignaciones'
  | 'configuracionGeneral' | 'configuracionSucursal', boolean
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
  signal?: AbortSignal;
  acceso?: boolean;
};

export type ClienteApi = <Resultado>(ruta: string, opciones?: Opciones) => Promise<Resultado>;

export const solicitar: ClienteApi = async <Resultado>(ruta: string, opciones: Opciones = {}) => {
  const { metodo = 'GET', datos, signal, acceso = false } = opciones;
  const respuesta = await fetch(origen + '/api/v1' + ruta, {
    method: metodo, credentials: 'include', signal, cache: 'no-store',
    headers: { 'X-Proteccion-CSRF': '1', ...(datos !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: datos === undefined ? undefined : JSON.stringify(datos),
  });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => undefined);
    if (!acceso && (respuesta.status === 401 || respuesta.status === 403)) {
      window.dispatchEvent(new CustomEvent('acceso-administrativo', { detail: respuesta.status }));
    }
    throw new ErrorApi(respuesta.status, cuerpo);
  }
  return (respuesta.status === 204 ? undefined : await respuesta.json()) as Resultado;
};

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
