import { useState, type FormEvent } from 'react';
import { History, Info, Pencil, Plus, Power, Search, Wallet } from 'lucide-react';
import {
  AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, Confirmacion, ErrorVisible, Estado, Modal,
  Paginacion, PanelListado, Tabla, fechaCorta,
} from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Caja, type Contexto, type Pagina } from '@/servicios/api';
import { DetalleSesion } from './DetalleSesion';
import { SesionesCaja } from './SesionesCaja';

type Vista =
  | { tipo: 'cajas' }
  | { tipo: 'sesiones'; caja?: Caja }
  | { tipo: 'sesion'; caja: Caja; sesionId: string };

type Editor = { modo: 'crear' } | { modo: 'editar'; caja: Caja };

export function Cajas({ contexto, avisar }: { contexto: Contexto; avisar: (mensaje: string) => void }) {
  const [vista, cambiarVista] = useState<Vista>({ tipo: 'cajas' });
  const enCajas = vista.tipo === 'cajas';
  return <>
    <CabeceraPagina titulo="Cajas" descripcion="Administrá las cajas de la sucursal activa, abrí sesiones y conciliá movimientos, arqueos y cierres." />
    <nav className="pestanas pestanas-inventario" aria-label="Secciones de cajas">
      <Boton variante="discreto" aria-pressed={enCajas} onClick={() => cambiarVista({ tipo: 'cajas' })}>
        <Wallet aria-hidden="true" /> Cajas
      </Boton>
      <Boton variante="discreto" aria-pressed={!enCajas}
        onClick={() => cambiarVista(vista.tipo === 'cajas' ? { tipo: 'sesiones' } : { tipo: 'sesiones', caja: vista.caja })}>
        <History aria-hidden="true" /> Sesiones
      </Boton>
    </nav>
    {vista.tipo === 'cajas' && <ListaCajas contexto={contexto} avisar={avisar}
      verSesiones={caja => cambiarVista({ tipo: 'sesiones', caja })} />}
    {vista.tipo === 'sesiones' && <SesionesCaja key={vista.caja?.id ?? 'selector'} contexto={contexto} avisar={avisar}
      cajaInicial={vista.caja} verSesion={(caja, sesionId) => cambiarVista({ tipo: 'sesion', caja, sesionId })} />}
    {vista.tipo === 'sesion' && <DetalleSesion key={vista.caja.id + ':' + vista.sesionId} contexto={contexto}
      avisar={avisar} caja={vista.caja} sesionId={vista.sesionId}
      volver={() => cambiarVista({ tipo: 'sesiones', caja: vista.caja })} />}
  </>;
}

function ListaCajas({ contexto, avisar, verSesiones }: {
  contexto: Contexto; avisar: (mensaje: string) => void; verSesiones: (caja: Caja) => void;
}) {
  const administrar = contexto.capacidades.cajasAdministrar;
  const lista = useListado('/cajas');
  const consulta = useConsulta<Pagina & { sucursalId: string; cajas: Caja[] }>(lista.ruta);
  const [editor, cambiarEditor] = useState<Editor>();
  const [cambioEstado, elegirCambioEstado] = useState<Caja>();
  const mutacion = useMutacion();
  function cerrarCambio() {
    mutacion.limpiarError();
    elegirCambioEstado(undefined);
  }
  function actualizado(mensaje: string) {
    cerrarCambio();
    consulta.recargar();
    avisar(mensaje);
  }
  return <>
    <PanelListado titulo="Cajas de la sucursal activa" filtros={
      <div className="filtros">
        <label className="busqueda"><Search aria-hidden="true" />
          <input type="search" aria-label="Buscar cajas" placeholder="Buscar por código o nombre" value={lista.busqueda}
            onChange={evento => lista.buscar(evento.target.value)} />
        </label>
        <select aria-label="Filtrar por estado" value={lista.activo} onChange={evento => lista.filtrarActivo(evento.target.value)}>
          <option value="">Todos los estados</option><option value="true">Activas</option><option value="false">Inactivas</option>
        </select>
        {administrar && <Boton variante="principal" onClick={() => cambiarEditor({ modo: 'crear' })}>
          <Plus aria-hidden="true" /> Nueva caja
        </Boton>}
      </div>
    }>
      <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> La baja es lógica: conserva sesiones, movimientos y arqueos. No se puede desactivar una caja con una sesión abierta.</p>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Cajas de la sucursal activa" filas={consulta.datos.cajas} clave={fila => fila.id}
          vacio="No hay cajas en la sucursal activa para los filtros indicados." columnas={[
            { titulo: 'Caja', contenido: caja => <div className="identidad-fila">
              <span className="avatar-fila" aria-hidden="true"><Wallet /></span>
              <div><strong>{caja.nombre}</strong><small>{caja.codigo}</small></div>
            </div> },
            { titulo: 'Estado', contenido: caja => <Estado activo={caja.activa} /> },
            { titulo: 'Alta', contenido: caja => fechaCorta(caja.creadaEn) },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: caja => <div className="acciones-fila">
              <Boton variante="discreto" title="Sesiones y conciliación" aria-label={'Ver sesiones de ' + caja.nombre}
                onClick={() => verSesiones(caja)}><History /></Boton>
              {administrar && <>
                <Boton variante="discreto" title="Editar caja" aria-label={'Editar caja ' + caja.nombre}
                  onClick={() => cambiarEditor({ modo: 'editar', caja })}><Pencil /></Boton>
                <Boton variante="discreto" title={caja.activa ? 'Desactivar caja' : 'Reactivar caja'}
                  aria-label={(caja.activa ? 'Desactivar caja ' : 'Reactivar caja ') + caja.nombre}
                  onClick={() => elegirCambioEstado(caja)}><Power /></Boton>
              </>}
            </div> },
          ]} />
        <Paginacion {...consulta.datos} cambiar={lista.cambiarPagina} />
      </>}
    </PanelListado>
    {editor && <EditorCaja caja={editor.modo === 'editar' ? editor.caja : undefined}
      cerrar={() => cambiarEditor(undefined)} guardado={mensaje => {
        cambiarEditor(undefined);
        consulta.recargar();
        avisar(mensaje);
      }} />}
    {cambioEstado && <Confirmacion
      titulo={cambioEstado.activa ? 'Desactivar caja' : 'Reactivar caja'}
      descripcion={cambioEstado.activa
        ? 'La caja dejará de admitir nuevas sesiones y conservará todo su historial. No es posible desactivarla mientras tenga una sesión abierta.'
        : 'La caja podrá volver a recibir sesiones en la sucursal activa.'}
      accion={cambioEstado.activa ? 'Desactivar' : 'Reactivar'}
      peligro={cambioEstado.activa} error={mutacion.error} ocupado={mutacion.ocupada}
      cancelar={cerrarCambio}
      confirmar={() => void mutacion.ejecutar(async () => {
        await solicitar('/cajas/' + cambioEstado.id, cambioEstado.activa
          ? { metodo: 'DELETE' } : { metodo: 'PATCH', datos: { activa: true } });
        actualizado(cambioEstado.activa ? 'Caja desactivada.' : 'Caja reactivada.');
      }, cambioEstado.activa
        ? 'La caja tiene una sesión abierta y no se puede desactivar.'
        : 'No se pudo reactivar la caja.')} />}
  </>;
}

function EditorCaja({ caja, cerrar, guardado }: {
  caja?: Caja; cerrar: () => void; guardado: (mensaje: string) => void;
}) {
  const [codigo, cambiarCodigo] = useState(caja?.codigo ?? '');
  const [nombre, cambiarNombre] = useState(caja?.nombre ?? '');
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      await solicitar<Caja>(caja ? '/cajas/' + caja.id : '/cajas', {
        metodo: caja ? 'PATCH' : 'POST',
        datos: { codigo: codigo.trim(), nombre: nombre.trim() },
      });
      guardado(caja ? 'Caja actualizada.' : 'Caja creada.');
    }, 'El código de caja ya está en uso en la sucursal activa.');
  }
  return <Modal titulo={caja ? 'Editar caja' : 'Nueva caja'} cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre de la caja"><input required maxLength={120} value={nombre}
        onChange={evento => cambiarNombre(evento.target.value)} autoFocus /></Campo>
      <Campo etiqueta="Código" ayuda="Letras, números, guiones o guiones bajos. Se guarda en mayúsculas.">
        <input required maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_\-]*" value={codigo}
          onChange={evento => cambiarCodigo(evento.target.value)} />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada}
        texto={caja ? 'Guardar cambios' : 'Crear caja'} />
    </form>
  </Modal>;
}
