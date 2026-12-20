import { useState, type FormEvent } from 'react';
import { KeyRound, Pencil, Plus, Power, ShieldCheck } from 'lucide-react';
import {
  AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, Confirmacion, ErrorVisible, Estado, Filtros,
  Modal, Paginacion, PanelListado, Tabla,
} from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { PermisosEntidad } from '@/modulos/permisos/PermisosEntidad';
import { solicitar, type Pagina, type Perfil } from '@/servicios/api';

type Editor = { modo: 'alta' } | { modo: 'editar' | 'permisos' | 'desactivar' | 'reactivar'; perfil: Perfil };

export function Perfiles({ permisos, avisar, actualizarSesion }:
{ permisos: boolean; avisar: (mensaje: string) => void; actualizarSesion: () => void }) {
  const lista = useListado('/perfiles');
  const consulta = useConsulta<Pagina & { perfiles: Perfil[] }>(lista.ruta);
  const [editor, cambiarEditor] = useState<Editor>();
  const mutacion = useMutacion();
  const cerrar = () => { mutacion.limpiarError(); cambiarEditor(undefined); };
  function actualizado(mensaje: string) {
    cerrar();
    consulta.recargar();
    actualizarSesion();
    avisar(mensaje);
  }
  return <>
    <CabeceraPagina titulo="Perfiles" descripcion="Organizá las responsabilidades y las reglas de acceso de cada perfil.">
      <Boton variante="principal" onClick={() => cambiarEditor({ modo: 'alta' })}><Plus aria-hidden="true" /> Nuevo perfil</Boton>
    </CabeceraPagina>
    <PanelListado titulo="Perfiles de acceso" filtros={<Filtros {...lista} etiqueta="Buscar perfiles" />}>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Perfiles de acceso" clave={fila => fila.id} filas={consulta.datos.perfiles}
          vacio="No hay perfiles que coincidan con los filtros." columnas={[
            { titulo: 'Perfil', contenido: perfil => <div className="detalle-fila"><strong>{perfil.nombre}</strong><small>{perfil.codigo}</small></div> },
            { titulo: 'Descripción', contenido: perfil => perfil.descripcion ?? '—' },
            { titulo: 'Estado', contenido: perfil => <Estado activo={perfil.activo} /> },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: perfil => <div className="acciones-fila">
              {perfil.codigo !== 'administrador' ? <>
                <Boton variante="discreto" title="Editar perfil" aria-label={'Editar perfil ' + perfil.nombre}
                  onClick={() => cambiarEditor({ modo: 'editar', perfil })}><Pencil /></Boton>
                <Boton variante="discreto" title={perfil.activo ? 'Desactivar perfil' : 'Reactivar perfil'}
                  aria-label={(perfil.activo ? 'Desactivar perfil ' : 'Reactivar perfil ') + perfil.nombre}
                  onClick={() => cambiarEditor({ modo: perfil.activo ? 'desactivar' : 'reactivar', perfil })}><Power /></Boton>
              </> : <span className="etiqueta"><ShieldCheck aria-hidden="true" /> Sistema</span>}
              {permisos && <Boton variante="discreto" title="Consultar permisos" aria-label={'Permisos del perfil ' + perfil.nombre}
                onClick={() => cambiarEditor({ modo: 'permisos', perfil })}><KeyRound /></Boton>}
            </div> },
          ]} />
        <Paginacion {...consulta.datos} cambiar={lista.cambiarPagina} />
      </>}
    </PanelListado>
    {(editor?.modo === 'alta' || editor?.modo === 'editar') &&
      <EditorPerfil id={editor.modo === 'editar' ? editor.perfil.id : undefined} cerrar={cerrar} guardado={actualizado} />}
    {editor?.modo === 'permisos' && <PermisosEntidad ruta={'/perfiles/' + editor.perfil.id + '/permisos'}
      nombre={editor.perfil.nombre} protegido={editor.perfil.codigo === 'administrador'} cerrar={cerrar} avisar={avisar} />}
    {(editor?.modo === 'desactivar' || editor?.modo === 'reactivar') && <Confirmacion
      peligro={editor.modo === 'desactivar'}
      titulo={editor.modo === 'desactivar' ? 'Desactivar perfil' : 'Reactivar perfil'}
      descripcion={editor.modo === 'desactivar' ? 'Se cerrarán las sesiones de las cuentas que usan ' + editor.perfil.nombre + '.'
        : 'Las cuentas activas de ' + editor.perfil.nombre + ' podrán volver a ingresar.'}
      accion={editor.modo === 'desactivar' ? 'Desactivar' : 'Reactivar'} error={mutacion.error} ocupado={mutacion.ocupada} cancelar={cerrar}
      confirmar={() => void mutacion.ejecutar(async () => {
        await solicitar('/perfiles/' + editor.perfil.id, editor.modo === 'desactivar'
          ? { metodo: 'DELETE' } : { metodo: 'PATCH', datos: { activo: true } });
        actualizado(editor.modo === 'desactivar' ? 'Perfil desactivado.' : 'Perfil reactivado.');
      })} />}
  </>;
}

function EditorPerfil({ id, cerrar, guardado }: { id?: string; cerrar: () => void; guardado: (mensaje: string) => void }) {
  const consulta = useConsulta<Perfil>(id ? '/perfiles/' + id : null);
  const mutacion = useMutacion();
  const perfil = consulta.datos;
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    const descripcion = String(formulario.get('descripcion') ?? '').trim();
    void mutacion.ejecutar(async () => {
      await solicitar(id ? '/perfiles/' + id : '/perfiles', { metodo: id ? 'PATCH' : 'POST',
        datos: { ...(id ? {} : { codigo: formulario.get('codigo') }), nombre: formulario.get('nombre'), descripcion: descripcion || null } });
      guardado(id ? 'Perfil actualizado.' : 'Perfil creado.');
    }, 'El código del perfil ya está en uso.');
  }
  return <Modal titulo={id ? 'Editar perfil' : 'Nuevo perfil'} cerrar={cerrar} ocupado={mutacion.ocupada}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {(!id || perfil) && <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta="Nombre del perfil"><input name="nombre" required maxLength={120} defaultValue={perfil?.nombre} /></Campo>
        <Campo etiqueta="Código" ayuda={id ? 'El código se fija al crear el perfil.' : 'Usá letras, números, guiones o guiones bajos.'}>
          <input name="codigo" required maxLength={48} pattern={'[A-Za-z0-9][A-Za-z0-9_\\-]*'}
            readOnly={Boolean(id)} defaultValue={perfil?.codigo} />
        </Campo>
        <Campo etiqueta="Descripción"><textarea name="descripcion" rows={3} maxLength={255} defaultValue={perfil?.descripcion ?? ''} /></Campo>
        <ErrorVisible mensaje={mutacion.error} />
        <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto={id ? 'Guardar cambios' : 'Crear perfil'} />
      </form>}
    </div>
  </Modal>;
}
