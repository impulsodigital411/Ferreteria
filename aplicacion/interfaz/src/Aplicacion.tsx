import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronRight, MapPin, ShieldCheck } from 'lucide-react';
import { CabeceraPagina, Cargando, ErrorVisible, Notificacion } from '@/componentes/controles';
import { Navegacion, secciones, type Seccion } from '@/componentes/Navegacion';
import { Tarjeta } from '@/componentes/ui/tarjeta';
import { Ingreso } from '@/modulos/acceso/Ingreso';
import { Cajas } from '@/modulos/cajas/Cajas';
import { Compras } from '@/modulos/compras/Compras';
import { Configuraciones } from '@/modulos/configuraciones/Configuraciones';
import { Inventario } from '@/modulos/inventario/Inventario';
import { Perfiles } from '@/modulos/perfiles/Perfiles';
import { Proveedores } from '@/modulos/proveedores/Proveedores';
import { Sucursales } from '@/modulos/sucursales/Sucursales';
import { Usuarios } from '@/modulos/usuarios/Usuarios';
import { ErrorApi, mensajeError, solicitar, type Contexto, type Salud } from '@/servicios/api';

function escucharRuta(cambiar: () => void) {
  window.addEventListener('hashchange', cambiar);
  return () => window.removeEventListener('hashchange', cambiar);
}
const leerRuta = () => window.location.hash.slice(2);

export function Aplicacion() {
  const ruta = useSyncExternalStore(escucharRuta, leerRuta);
  const [estado, cambiarEstado] = useState<{ contexto?: Contexto; cargando?: boolean; error?: string; mensaje?: string }>({ cargando: true });
  const [version, cambiarVersion] = useState<Salud | null>(null);
  const [aviso, avisar] = useState('');
  const peticion = useRef<AbortController | undefined>(undefined);
  const saliendo = useRef(false);
  const quitarAviso = useCallback(() => avisar(''), []);

  useEffect(() => {
    solicitar<Salud>('/salud').then(cambiarVersion).catch(() => {});
  }, []);

  const refrescar = useCallback(async () => {
    if (saliendo.current) return;
    peticion.current?.abort();
    const control = new AbortController();
    peticion.current = control;
    try {
      const contexto = await solicitar<Contexto>('/acceso/contexto', { acceso: true, signal: control.signal });
      if (!control.signal.aborted) cambiarEstado({ contexto });
    } catch (error) {
      if (control.signal.aborted) return;
      if (error instanceof ErrorApi && error.estado === 401) {
        cambiarEstado(anterior => ({ mensaje: anterior.contexto ? error.message : anterior.mensaje }));
      } else {
        cambiarEstado(anterior => ({ ...anterior, cargando: false, error: mensajeError(error) }));
      }
    }
  }, []);

  useEffect(() => {
    void refrescar();
    return () => peticion.current?.abort();
  }, [refrescar]);

  useEffect(() => {
    function detectarAcceso(evento: Event) {
      const estadoHttp = (evento as CustomEvent<number>).detail;
      if (estadoHttp === 401) {
        peticion.current?.abort();
        cambiarEstado({ mensaje: 'La sesión terminó. Volvé a ingresar.' });
        quitarAviso();
      } else {
        void refrescar();
      }
    }
    function verificarAlRegresar() {
      if (estado.contexto && document.visibilityState === 'visible') void refrescar();
    }
    window.addEventListener('acceso-administrativo', detectarAcceso);
    document.addEventListener('visibilitychange', verificarAlRegresar);
    return () => {
      window.removeEventListener('acceso-administrativo', detectarAcceso);
      document.removeEventListener('visibilitychange', verificarAlRegresar);
    };
  }, [estado.contexto, refrescar, quitarAviso]);

  async function salir() {
    if (saliendo.current) return;
    saliendo.current = true;
    peticion.current?.abort();
    try {
      await solicitar('/acceso/logout', { metodo: 'POST', acceso: true });
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      cambiarEstado({ mensaje: 'Cerraste sesión.' });
      quitarAviso();
    } catch (error) {
      cambiarEstado(anterior => ({ ...anterior, error: mensajeError(error) }));
    } finally {
      saliendo.current = false;
    }
  }

  if (estado.cargando) return <main className="estado-inicial"><Cargando /></main>;
  if (!estado.contexto) return <Ingreso ingresar={refrescar} mensaje={estado.error || estado.mensaje} />;

  const contexto = estado.contexto;
  const autorizadas = secciones.filter(seccion => seccion.disponible(contexto));
  const seccion = secciones.find(elemento => elemento.id === ruta);
  const seleccion: Seccion = seccion?.id ?? autorizadas[1]?.id ?? 'inicio';
  const permitida = autorizadas.some(elemento => elemento.id === seleccion);
  return <Navegacion contexto={contexto} seccion={seleccion} actualizarSesion={refrescar} salir={() => void salir()}
    error={estado.error} reintentar={() => void refrescar()} avisar={avisar} version={version?.version} commit={version?.commit}>
    <div key={contexto.sucursalActiva.id + ':' + seleccion}>
      {!permitida ? <><CabeceraPagina titulo="Acceso restringido" descripcion="Tu perfil actual no tiene acceso a esta sección." />
        <a className="boton boton-secundario" href="#/inicio">Ir a inicio</a></> : <>
        {seleccion === 'inicio' && <Inicio contexto={contexto} />}
        {seleccion === 'usuarios' && <Usuarios permisos={contexto.capacidades.permisos} avisar={avisar} actualizarSesion={() => void refrescar()} />}
        {seleccion === 'perfiles' && <Perfiles permisos={contexto.capacidades.permisos} avisar={avisar} actualizarSesion={() => void refrescar()} />}
        {seleccion === 'sucursales' && <Sucursales contexto={contexto} avisar={avisar} actualizarSesion={() => void refrescar()} />}
        {seleccion === 'proveedores' && <Proveedores contexto={contexto} avisar={avisar} />}
        {seleccion === 'compras' && <Compras contexto={contexto} avisar={avisar} />}
        {seleccion === 'cajas' && <Cajas contexto={contexto} avisar={avisar} />}
        {seleccion === 'inventario' && <Inventario contexto={contexto} avisar={avisar} />}
        {seleccion === 'configuracion' && <Configuraciones contexto={contexto} avisar={avisar} />}
      </>}
    </div>
    {aviso && <Notificacion mensaje={aviso} cerrar={quitarAviso} />}
  </Navegacion>;
}

function Inicio({ contexto }: { contexto: Contexto }) {
  const accesos = secciones.filter(seccion => seccion.id !== 'inicio' && seccion.disponible(contexto));
  return <>
    <CabeceraPagina titulo="Inicio" descripcion={'Sesión de ' + contexto.usuario.nombre + '.'} />
    <Tarjeta className="resumen-sesion">
      <div><MapPin aria-hidden="true" /><span><small>Sucursal activa</small><strong>{contexto.sucursalActiva.nombre}</strong></span></div>
      <div><ShieldCheck aria-hidden="true" /><span><small>Perfil</small><strong>{contexto.perfil.nombre}</strong></span></div>
    </Tarjeta>
    {accesos.length > 0 ? <div className="accesos-inicio">{accesos.map(({ id, nombre, icono: Icono }) =>
      <a key={id} href={'#/' + id} className="acceso-inicio"><Icono /><strong>{nombre}</strong><ChevronRight aria-hidden="true" /></a>
    )}</div> : <p className="sin-accesos">Esta cuenta tiene acceso a su sesión y a las sucursales asignadas.</p>}
  </>;
}
