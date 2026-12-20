import { cloneElement, useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, LoaderCircle, Search, X } from 'lucide-react';
import { Tarjeta } from '@/componentes/ui/tarjeta';
import { combinarClases } from '@/utilidades/utilidades';
import type { Pagina } from '@/servicios/api';

export function Boton({ variante = 'secundario', className, type = 'button', ...props }:
ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'principal' | 'secundario' | 'discreto' | 'peligro' }) {
  return <button type={type} className={combinarClases('boton boton-' + variante, className)} {...props} />;
}

export function Campo({ etiqueta, children, ayuda }:
{ etiqueta: string; children: ReactElement<{ id?: string; 'aria-describedby'?: string }>; ayuda?: string }) {
  const id = useId();
  const descripcion = id + '-ayuda';
  return <div className="campo"><label htmlFor={id}>{etiqueta}</label>
    {cloneElement(children, { id, 'aria-describedby': ayuda ? descripcion : undefined })}
    {ayuda && <small id={descripcion}>{ayuda}</small>}
  </div>;
}

export function ErrorVisible({ mensaje, reintentar }: { mensaje?: string; reintentar?: () => void }) {
  if (!mensaje) return null;
  return <div className="aviso-error" role="alert"><AlertCircle aria-hidden="true" />
    <span>{mensaje}</span>{reintentar && <Boton onClick={reintentar}>Reintentar</Boton>}
  </div>;
}

export function Cargando() {
  return <div className="estado-vacio" role="status"><LoaderCircle className="animate-spin" aria-hidden="true" /> Cargando…</div>;
}

export function Estado({ activo }: { activo: boolean }) {
  return <span className={'estado ' + (activo ? 'estado-activo' : '')}><i aria-hidden="true" />{activo ? 'Activo' : 'Inactivo'}</span>;
}

export function Notificacion({ mensaje, cerrar }: { mensaje: string; cerrar: () => void }) {
  useEffect(() => {
    const temporizador = window.setTimeout(cerrar, 4800);
    return () => window.clearTimeout(temporizador);
  }, [mensaje, cerrar]);
  return <div className="notificacion" role="status"><CheckCircle2 aria-hidden="true" /><span>{mensaje}</span>
    <Boton variante="discreto" aria-label="Cerrar notificación" onClick={cerrar}><X aria-hidden="true" /></Boton>
  </div>;
}

export function Modal({ titulo, descripcion, children, cerrar, ocupado = false, ancho = false }:
{ titulo: string; descripcion?: string; children: ReactNode; cerrar: () => void; ocupado?: boolean; ancho?: boolean }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const elemento = dialogo.current;
    elemento?.showModal();
    return () => elemento?.close();
  }, []);
  return <dialog ref={dialogo} aria-labelledby={id} className={combinarClases('modal', ancho && 'modal-ancho')}
    onCancel={evento => { evento.preventDefault(); if (!ocupado) cerrar(); }}>
    <div className="modal-cabecera">
      <div><h2 id={id}>{titulo}</h2>{descripcion && <p>{descripcion}</p>}</div>
      <Boton variante="discreto" aria-label="Cerrar ventana" disabled={ocupado} onClick={cerrar}><X aria-hidden="true" /></Boton>
    </div>
    {children}
  </dialog>;
}

export function AccionesFormulario({ cancelar, ocupado, texto = 'Guardar cambios', peligro = false, deshabilitar = false }:
{ cancelar?: () => void; ocupado: boolean; texto?: string; peligro?: boolean; deshabilitar?: boolean }) {
  return <div className="acciones-formulario">
    {cancelar && <Boton disabled={ocupado} onClick={cancelar}>Cancelar</Boton>}
    <Boton type="submit" variante={peligro ? 'peligro' : 'principal'} disabled={ocupado || deshabilitar}>
      {ocupado ? 'Procesando…' : texto}
    </Boton>
  </div>;
}

export function Confirmacion({ titulo, descripcion, confirmar, cancelar, ocupado, error, accion, peligro = true }:
{ titulo: string; descripcion: string; confirmar: () => void; cancelar: () => void; ocupado: boolean; error: string; accion: string; peligro?: boolean }) {
  return <Modal titulo={titulo} cerrar={cancelar} ocupado={ocupado}>
    <form className="modal-cuerpo" onSubmit={evento => { evento.preventDefault(); confirmar(); }}>
      <p>{descripcion}</p><ErrorVisible mensaje={error} />
      <AccionesFormulario cancelar={cancelar} ocupado={ocupado} texto={accion} peligro={peligro} />
    </form>
  </Modal>;
}

export function Filtros({ busqueda, buscar, activo, filtrarActivo, children, etiqueta }:
{ busqueda: string; buscar: (valor: string) => void; activo: string; filtrarActivo: (valor: string) => void; children?: ReactNode; etiqueta: string }) {
  return <div className="filtros">
    <label className="busqueda"><Search aria-hidden="true" />
      <input aria-label={etiqueta} type="search" value={busqueda} placeholder={etiqueta} onChange={e => buscar(e.target.value)} />
    </label>
    {children}
    <select aria-label="Filtrar por estado" value={activo} onChange={e => filtrarActivo(e.target.value)}>
      <option value="">Todos los estados</option><option value="true">Activos</option><option value="false">Inactivos</option>
    </select>
  </div>;
}

export function Paginacion({ pagina, limite, total, cambiar }: Pagina & { cambiar: (pagina: number) => void }) {
  const ultima = Math.max(1, Math.ceil(total / limite));
  const desde = (pagina - 1) * limite + 1;
  const hasta = Math.min(pagina * limite, total);
  return <div className="paginacion">
    <span>{total === 0 ? 'Sin resultados' : desde > total ? total + ' registros' : desde + '–' + hasta + ' de ' + total + ' registros'}</span>
    <nav aria-label="Paginación">
      <Boton aria-label="Página anterior" disabled={pagina <= 1} onClick={() => cambiar(pagina - 1)}><ChevronLeft aria-hidden="true" /></Boton>
      <span>{pagina} / {ultima}</span>
      <Boton aria-label="Página siguiente" disabled={pagina >= ultima} onClick={() => cambiar(pagina + 1)}><ChevronRight aria-hidden="true" /></Boton>
    </nav>
  </div>;
}

type Columna<T> = { titulo: string; contenido: (fila: T) => ReactNode; clase?: string };
export function Tabla<T>({ titulo, columnas, filas, clave, vacio }: {
  titulo: string; columnas: Columna<T>[]; filas: T[]; clave: (fila: T) => string; vacio: string;
}) {
  if (!filas.length) return <div className="estado-vacio">{vacio}</div>;
  return <div className="tabla-contenedor"><table className="tabla" aria-label={titulo}>
    <thead><tr>{columnas.map(({ titulo, clase }) => <th scope="col" key={titulo} className={clase}>{titulo}</th>)}</tr></thead>
    <tbody>{filas.map(fila => <tr key={clave(fila)}>{columnas.map(({ titulo, contenido, clase }) =>
      <td key={titulo} className={clase} data-etiqueta={titulo}>{contenido(fila)}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function PanelListado({ titulo, filtros, children }: { titulo: string; filtros: ReactNode; children: ReactNode }) {
  return <Tarjeta className="panel-listado"><div className="lista-cabecera"><h2>{titulo}</h2>{filtros}</div>{children}</Tarjeta>;
}

export function CabeceraPagina({ titulo, descripcion, children }: { titulo: string; descripcion: string; children?: ReactNode }) {
  return <header className="pagina-cabecera"><div><h1>{titulo}</h1><p>{descripcion}</p></div>{children}</header>;
}

export function iniciales(nombre: string) {
  return nombre.trim().split(/\s+/).slice(0, 2).map(palabra => Array.from(palabra)[0]).join('').toUpperCase();
}

export function fechaCorta(valor: string) {
  return new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(valor));
}
