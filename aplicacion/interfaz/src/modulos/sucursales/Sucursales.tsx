import { useState, type FormEvent } from 'react';
import { MapPin, Pencil, Plus, Power, UsersRound } from 'lucide-react';
import {
  AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, Confirmacion, ErrorVisible, Estado, Filtros,
  Modal, Paginacion, PanelListado, Tabla, fechaCorta,
} from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Contexto, type Pagina, type Sucursal } from '@/servicios/api';
import { Asignaciones } from './Asignaciones';

type Editor = { modo: 'alta' } | { modo: 'editar' | 'asignar' | 'desactivar' | 'reactivar'; sucursal: Sucursal };
export function Sucursales({ contexto, avisar, actualizarSesion }:
{ contexto: Contexto; avisar: (mensaje: string) => void; actualizarSesion: () => void }) {
  const global = contexto.capacidades.sucursales;
  const lista = useListado('/sucursales');
  const consulta = useConsulta<Pagina & { sucursales: Sucursal[] }>(global ? lista.ruta : null);
  const local = useConsulta<Sucursal>(global ? null : '/sucursales/' + contexto.sucursalActiva.id);
  const mutacion = useMutacion();
  const [editor, cambiarEditor] = useState<Editor>();
  const cerrar = () => { mutacion.limpiarError(); cambiarEditor(undefined); };
  function actualizado(mensaje: string) {
    cerrar();
    if (global) consulta.recargar(); else local.recargar();
    actualizarSesion();
    avisar(mensaje);
  }
  const filas = global ? consulta.datos?.sucursales : local.datos && [local.datos];
  return <>
    <CabeceraPagina titulo="Sucursales" descripcion={global ? 'Gestioná las sedes y las asignaciones de tu equipo.' : 'Gestioná los datos de tu sucursal activa.'}>
      {global && <Boton variante="principal" onClick={() => cambiarEditor({ modo: 'alta' })}><Plus /> Nueva sucursal</Boton>}
    </CabeceraPagina>
    <PanelListado titulo={global ? 'Sedes registradas' : 'Sede activa'} filtros={global && <Filtros {...lista} etiqueta="Buscar sucursales" />}>
      <ErrorVisible mensaje={global ? consulta.error : local.error} reintentar={global ? consulta.recargar : local.recargar} />
      {(consulta.cargando || local.cargando) && <Cargando />}
      {filas && <Tabla titulo="Sucursales" filas={filas} clave={fila => fila.id} vacio="No hay sucursales que coincidan con los filtros."
        columnas={[
          { titulo: 'Sucursal', contenido: sede => <div className="identidad-fila"><span className="avatar-fila"><MapPin /></span><div><strong>{sede.nombre}</strong><small>{sede.codigo}</small></div></div> },
          { titulo: 'Estado', contenido: sede => <Estado activo={sede.activa} /> },
          { titulo: 'Fecha de alta', contenido: sede => fechaCorta(sede.creadaEn) },
          { titulo: 'Acciones', clase: 'celda-acciones', contenido: sede => <div className="acciones-fila">
            <Boton variante="discreto" title="Editar sucursal" aria-label={'Editar sucursal ' + sede.nombre}
              onClick={() => cambiarEditor({ modo: 'editar', sucursal: sede })}><Pencil /></Boton>
            {contexto.capacidades.asignaciones && <Boton variante="discreto" title="Asignaciones de sucursal" aria-label={'Asignaciones de ' + sede.nombre}
              onClick={() => cambiarEditor({ modo: 'asignar', sucursal: sede })}><UsersRound /></Boton>}
            <Boton variante="discreto" title={sede.activa ? 'Desactivar sucursal' : 'Reactivar sucursal'}
              aria-label={(sede.activa ? 'Desactivar sucursal ' : 'Reactivar sucursal ') + sede.nombre}
              onClick={() => cambiarEditor({ modo: sede.activa ? 'desactivar' : 'reactivar', sucursal: sede })}><Power /></Boton>
          </div> },
        ]} />}
      {consulta.datos && <Paginacion {...consulta.datos} cambiar={lista.cambiarPagina} />}
    </PanelListado>
    {(editor?.modo === 'alta' || editor?.modo === 'editar') && <EditorSucursal
      id={editor.modo === 'editar' ? editor.sucursal.id : undefined} cerrar={cerrar} guardado={actualizado} />}
    {editor?.modo === 'asignar' && <Asignaciones sucursal={editor.sucursal} cerrar={cerrar} avisar={avisar} actualizarSesion={actualizarSesion} />}
    {(editor?.modo === 'desactivar' || editor?.modo === 'reactivar') && <Confirmacion
      peligro={editor.modo === 'desactivar'}
      titulo={editor.modo === 'desactivar' ? 'Desactivar sucursal' : 'Reactivar sucursal'}
      descripcion={editor.modo === 'desactivar' ? 'Se cerrarán las sesiones activas de ' + editor.sucursal.nombre + '. Se conservarán sus asignaciones.'
        : 'Las cuentas con asignación vigente podrán volver a operar en ' + editor.sucursal.nombre + '.'}
      accion={editor.modo === 'desactivar' ? 'Desactivar' : 'Reactivar'} error={mutacion.error} ocupado={mutacion.ocupada} cancelar={cerrar}
      confirmar={() => void mutacion.ejecutar(async () => {
        await solicitar('/sucursales/' + editor.sucursal.id, editor.modo === 'desactivar'
          ? { metodo: 'DELETE' } : { metodo: 'PATCH', datos: { activa: true } });
        actualizado(editor.modo === 'desactivar' ? 'Sucursal desactivada.' : 'Sucursal reactivada.');
      }, 'El cambio dejaría al sistema sin un administrador operativo.')} />}
  </>;
}

function EditorSucursal({ id, cerrar, guardado }: { id?: string; cerrar: () => void; guardado: (mensaje: string) => void }) {
  const consulta = useConsulta<Sucursal>(id ? '/sucursales/' + id : null);
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    void mutacion.ejecutar(async () => {
      await solicitar(id ? '/sucursales/' + id : '/sucursales', { metodo: id ? 'PATCH' : 'POST',
        datos: { codigo: formulario.get('codigo'), nombre: formulario.get('nombre') } });
      guardado(id ? 'Sucursal actualizada.' : 'Sucursal creada.');
    }, 'El código de sucursal ya está en uso.');
  }
  return <Modal titulo={id ? 'Editar sucursal' : 'Nueva sucursal'} cerrar={cerrar} ocupado={mutacion.ocupada}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {(!id || consulta.datos) && <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta="Nombre de la sucursal"><input name="nombre" required maxLength={120} defaultValue={consulta.datos?.nombre} /></Campo>
        <Campo etiqueta="Código" ayuda="Usá letras, números, guiones o guiones bajos.">
          <input name="codigo" required maxLength={32} pattern={'[A-Za-z0-9][A-Za-z0-9_\\-]*'} defaultValue={consulta.datos?.codigo} />
        </Campo>
        <ErrorVisible mensaje={mutacion.error} />
        <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto={id ? 'Guardar cambios' : 'Crear sucursal'} />
      </form>}
    </div>
  </Modal>;
}
