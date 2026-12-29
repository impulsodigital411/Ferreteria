import { useState, type ReactNode } from 'react';
import {
  Boxes, Building2, ChevronDown, ChevronRight, ChevronsUpDown, LayoutGrid, LogOut, MapPin, Menu,
  PanelLeftClose, PanelLeftOpen, Settings2, ShieldCheck, ShoppingCart, Truck, UsersRound, Wallet, type LucideIcon,
} from 'lucide-react';
import { AccionesFormulario, Boton, Campo, Cargando, ErrorVisible, Modal, iniciales } from '@/componentes/controles';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Contexto, type Sucursal } from '@/servicios/api';

export type Seccion = 'inicio' | 'usuarios' | 'perfiles' | 'sucursales' | 'proveedores' | 'compras' | 'cajas' | 'inventario' | 'configuracion';
export const secciones: { id: Seccion; nombre: string; icono: LucideIcon; disponible: (contexto: Contexto) => boolean }[] = [
  { id: 'inicio', nombre: 'Inicio', icono: LayoutGrid, disponible: () => true },
  { id: 'usuarios', nombre: 'Usuarios', icono: UsersRound, disponible: c => c.capacidades.usuarios },
  { id: 'perfiles', nombre: 'Perfiles', icono: ShieldCheck, disponible: c => c.capacidades.perfiles },
  { id: 'sucursales', nombre: 'Sucursales', icono: Building2, disponible: c => c.capacidades.sucursales || c.capacidades.sucursalActiva },
  { id: 'proveedores', nombre: 'Proveedores', icono: Truck, disponible: c => c.capacidades.proveedores },
  { id: 'compras', nombre: 'Compras', icono: ShoppingCart,
    disponible: c => c.capacidades.compras || c.capacidades.comprasRegistrar },
  { id: 'cajas', nombre: 'Cajas', icono: Wallet, disponible: c => c.capacidades.cajas },
  { id: 'inventario', nombre: 'Inventario', icono: Boxes,
    disponible: c => c.capacidades.inventario || c.capacidades.inventarioAjustar },
  { id: 'configuracion', nombre: 'Configuración', icono: Settings2,
    disponible: c => c.capacidades.configuracionGeneral || c.capacidades.configuracionSucursal },
];

export function Navegacion({ contexto, seccion, actualizarSesion, salir, error, reintentar, avisar, children, version, commit }: {
  contexto: Contexto; seccion: Seccion; actualizarSesion: () => Promise<void>; salir: () => void;
  error?: string; reintentar: () => void; avisar: (mensaje: string) => void; children: ReactNode;
  version?: string; commit?: string;
}) {
  const [plegado, plegar] = useState(false);
  const [menu, abrirMenu] = useState(false);
  const [selector, elegirSucursal] = useState(false);
  const [cuenta, mostrarCuenta] = useState(false);
  const actual = secciones.find(elemento => elemento.id === seccion);
  const links = (cerrar?: () => void) => <nav aria-label="Navegación principal" className="navegacion-lista">
    {secciones.filter(elemento => elemento.disponible(contexto)).map(({ id, nombre, icono: Icono }) =>
      <a href={'#/' + id} aria-current={seccion === id ? 'page' : undefined} aria-label={nombre} title={nombre} key={id}
        onClick={() => { cerrar?.(); void actualizarSesion(); }}>
        <Icono aria-hidden="true" /><span>{nombre}</span>{seccion === id && <ChevronRight className="flecha-nav" aria-hidden="true" />}
      </a>)}
  </nav>;
  return <div className={'administracion' + (plegado ? ' administracion-plegada' : '')}>
    <a href="#contenido" className="saltar" onClick={e => { e.preventDefault(); document.getElementById('contenido')?.focus(); }}>Saltar al contenido</a>
    <aside className="lateral" aria-label="Menú lateral">
      <div className="lateral-marca"><a className="marca" href="#/inicio" aria-label="MyA – La Ferretera, inicio">
        <span>MyA</span><span>La Ferretera</span></a>
        <Boton variante="discreto" className="plegar" aria-expanded={!plegado} aria-label={plegado ? 'Expandir menú' : 'Plegar menú'} onClick={() => plegar(!plegado)}>
          {plegado ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Boton>
      </div>
      {version && <p className="lateral-version" aria-label={`Versión ${version}${commit ? `, commit ${commit}` : ''}`}>
        <span>{version}</span>{commit && <><span className="lateral-version-separador"> - </span><span>{commit}</span></>}
      </p>}
      <span className="lateral-grupo">Administración</span>
      {links()}
      <div className="lateral-pie"><button className="enlace-salida" onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut /><span>Cerrar sesión</span></button></div>
    </aside>
    <div className="area">
      <header className="barra-superior">
        <div className="barra-inicio">
          <Boton variante="discreto" className="abrir-menu" aria-label="Abrir menú" aria-haspopup="dialog" onClick={() => abrirMenu(true)}><Menu /></Boton>
          <a href="#/inicio" className="marca-movil" aria-label="MyA – La Ferretera, inicio">MyA</a>
        </div>
        <div className="miga"><span>Administración</span><ChevronRight aria-hidden="true" /><strong>{actual?.nombre}</strong></div>
        <div className="barra-contexto">
          <button className="boton-sucursal" aria-haspopup="dialog" aria-label={'Cambiar sucursal activa: ' + contexto.sucursalActiva.nombre} onClick={() => elegirSucursal(true)}>
            <MapPin aria-hidden="true" /><span><small>Sucursal activa</small><strong>{contexto.sucursalActiva.nombre}</strong></span>
            <ChevronsUpDown className="indicador-sucursal" aria-hidden="true" />
          </button>
          <button className="boton-cuenta" aria-haspopup="dialog" aria-label="Mi cuenta" onClick={() => mostrarCuenta(true)}>
            <span className="avatar-cuenta">{iniciales(contexto.usuario.nombre)}</span>
            <span className="identidad-cuenta"><strong>{contexto.usuario.nombre}</strong><small>{contexto.perfil.nombre}</small></span>
            <ChevronDown className="indicador-cuenta" aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className="contenido" id="contenido" tabIndex={-1}>
        <ErrorVisible mensaje={error} reintentar={reintentar} />
        {children}
      </main>
    </div>
    {menu && <Modal titulo="Administración" cerrar={() => abrirMenu(false)}>
      <div className="modal-cuerpo menu-movil">{links(() => abrirMenu(false))}
        <Boton className="w-full" onClick={() => { abrirMenu(false); salir(); }}><LogOut /> Cerrar sesión</Boton>
      </div>
    </Modal>}
    {selector && <SelectorSucursal activa={contexto.sucursalActiva.id} cerrar={() => elegirSucursal(false)} cambiar={async () => {
      elegirSucursal(false);
      await actualizarSesion();
      avisar('Sucursal activa actualizada.');
    }} />}
    {cuenta && <Modal titulo="Mi cuenta" descripcion={contexto.usuario.nombre} cerrar={() => mostrarCuenta(false)}>
      <div className="modal-cuerpo formulario">
        <dl className="configuracion-resumen">
          <div><dt>Usuario</dt><dd>{contexto.usuario.nombreUsuario}</dd></div>
          <div><dt>Perfil</dt><dd>{contexto.perfil.nombre}</dd></div>
        </dl>
        <Boton onClick={() => { mostrarCuenta(false); salir(); }}><LogOut /> Cerrar sesión</Boton>
      </div>
    </Modal>}
  </div>;
}

function SelectorSucursal({ activa, cerrar, cambiar }:
{ activa: string; cerrar: () => void; cambiar: () => Promise<void> }) {
  const consulta = useConsulta<{ sucursales: Sucursal[] }>('/sucursales/autorizadas');
  const [id, elegir] = useState(activa);
  const mutacion = useMutacion();
  return <Modal titulo="Cambiar sucursal activa" descripcion="Elegí una de las sucursales asignadas a tu cuenta." cerrar={cerrar} ocupado={mutacion.ocupada}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <form className="formulario" onSubmit={evento => {
        evento.preventDefault();
        if (id !== activa) void mutacion.ejecutar(async () => {
          await solicitar('/sucursales/activa', { metodo: 'PATCH', datos: { sucursalId: id } });
          await cambiar();
        });
      }}>
        <Campo etiqueta="Sucursal"><select value={id} onChange={e => elegir(e.target.value)}>
          {consulta.datos.sucursales.map(sede => <option key={sede.id} value={sede.id}>{sede.nombre} · {sede.codigo}</option>)}
        </select></Campo>
        {consulta.datos.sucursales.length === 1 && <p className="ayuda-inline">Tu cuenta tiene una sola sucursal activa asignada.</p>}
        <ErrorVisible mensaje={mutacion.error} />
        <AccionesFormulario ocupado={mutacion.ocupada} cancelar={cerrar} texto="Cambiar sucursal" deshabilitar={id === activa} />
      </form>}
    </div>
  </Modal>;
}
