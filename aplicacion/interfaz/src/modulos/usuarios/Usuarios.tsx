import { useState, type FormEvent } from 'react';
import { KeyRound, Pencil, Plus, UserMinus, UserRoundCheck } from 'lucide-react';
import {
  AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, Confirmacion, ErrorVisible, Estado, Filtros,
  Modal, Paginacion, PanelListado, Tabla, fechaCorta, iniciales,
} from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { PermisosEntidad } from '@/modulos/permisos/PermisosEntidad';
import { solicitar, type Pagina, type Perfil, type Usuario } from '@/servicios/api';

type Editor = { modo: 'alta' } | { modo: 'editar' | 'permisos' | 'desactivar' | 'reactivar'; usuario: Usuario };
type Props = { permisos: boolean; avisar: (mensaje: string) => void; actualizarSesion: () => void };

async function consultarPerfiles(ruta: string, signal: AbortSignal) {
  const perfiles: Perfil[] = [];
  let pagina = 1;
  do {
    const resultado = await solicitar<Pagina & { perfiles: Perfil[] }>(ruta + '?limite=100&pagina=' + pagina++, { signal });
    perfiles.push(...resultado.perfiles);
    if (resultado.perfiles.length === 0 || perfiles.length >= resultado.total) break;
  } while (!signal.aborted);
  return perfiles;
}

export function Usuarios({ permisos, avisar, actualizarSesion }: Props) {
  const lista = useListado('/usuarios');
  const consulta = useConsulta<Pagina & { usuarios: Usuario[] }>(lista.ruta);
  const perfiles = useConsulta('/perfiles', consultarPerfiles);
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
    <CabeceraPagina titulo="Usuarios" descripcion="Administrá las cuentas y el acceso de tu equipo.">
      <Boton variante="principal" onClick={() => cambiarEditor({ modo: 'alta' })}><Plus aria-hidden="true" /> Nuevo usuario</Boton>
    </CabeceraPagina>
    <PanelListado titulo="Cuentas registradas" filtros={<Filtros {...lista} etiqueta="Buscar usuarios">
      <select aria-label="Filtrar por perfil" value={lista.perfilId} onChange={e => lista.filtrarPerfil(e.target.value)}>
        <option value="">Todos los perfiles</option>{perfiles.datos?.map(perfil => <option key={perfil.id} value={perfil.id}>{perfil.nombre}</option>)}
      </select>
    </Filtros>}>
      <ErrorVisible mensaje={perfiles.error} reintentar={perfiles.recargar} />
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Cuentas registradas" clave={fila => fila.id} filas={consulta.datos.usuarios}
          vacio="No hay usuarios que coincidan con los filtros." columnas={[
            { titulo: 'Usuario', contenido: usuario => <div className="identidad-fila"><span className="avatar-fila" aria-hidden="true">{iniciales(usuario.nombre)}</span>
              <div><button className="enlace-fila" onClick={() => cambiarEditor({ modo: 'editar', usuario })}>{usuario.nombre}</button><small>{usuario.nombreUsuario}</small></div>
            </div> },
            { titulo: 'Perfil', contenido: usuario => <span className="etiqueta">{usuario.perfil.nombre}</span> },
            { titulo: 'Estado', contenido: usuario => <Estado activo={usuario.activo} /> },
            { titulo: 'Fecha de alta', contenido: usuario => fechaCorta(usuario.creadoEn) },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: usuario => <div className="acciones-fila">
              <Boton variante="discreto" title="Editar usuario" aria-label={'Editar a ' + usuario.nombre} onClick={() => cambiarEditor({ modo: 'editar', usuario })}><Pencil /></Boton>
              {permisos && <Boton variante="discreto" title="Editar permisos" aria-label={'Permisos de ' + usuario.nombre} onClick={() => cambiarEditor({ modo: 'permisos', usuario })}><KeyRound /></Boton>}
              <Boton variante="discreto" title={usuario.activo ? 'Desactivar cuenta' : 'Reactivar cuenta'}
                aria-label={(usuario.activo ? 'Desactivar a ' : 'Reactivar a ') + usuario.nombre}
                onClick={() => cambiarEditor({ modo: usuario.activo ? 'desactivar' : 'reactivar', usuario })}>
                {usuario.activo ? <UserMinus /> : <UserRoundCheck />}
              </Boton>
            </div> },
          ]} />
        <Paginacion {...consulta.datos} cambiar={lista.cambiarPagina} />
      </>}
    </PanelListado>
    {(editor?.modo === 'alta' || editor?.modo === 'editar') && <EditorUsuario
      id={editor.modo === 'editar' ? editor.usuario.id : undefined}
      perfiles={perfiles.datos ?? []} errorPerfiles={perfiles.error} cargarPerfiles={perfiles.recargar} cerrar={cerrar} guardado={actualizado}
    />}
    {editor?.modo === 'permisos' && <PermisosEntidad
      ruta={'/usuarios/' + editor.usuario.id + '/permisos'} nombre={editor.usuario.nombre}
      protegido={editor.usuario.perfil.codigo === 'administrador'} cerrar={cerrar} avisar={avisar} />}
    {(editor?.modo === 'desactivar' || editor?.modo === 'reactivar') && <Confirmacion
      peligro={editor.modo === 'desactivar'}
      titulo={editor.modo === 'desactivar' ? 'Desactivar usuario' : 'Reactivar usuario'}
      descripcion={editor.modo === 'desactivar'
        ? 'Se cerrarán las sesiones de ' + editor.usuario.nombre + ' y se conservará su historial.'
        : editor.usuario.nombre + ' podrá volver a ingresar si tiene un perfil activo y una sucursal asignada.'}
      accion={editor.modo === 'desactivar' ? 'Desactivar' : 'Reactivar'} error={mutacion.error} ocupado={mutacion.ocupada} cancelar={cerrar}
      confirmar={() => void mutacion.ejecutar(async () => {
        await solicitar('/usuarios/' + editor.usuario.id, editor.modo === 'desactivar'
          ? { metodo: 'DELETE' } : { metodo: 'PATCH', datos: { activo: true } });
        actualizado(editor.modo === 'desactivar' ? 'Usuario desactivado.' : 'Usuario reactivado.');
      }, 'El cambio dejaría al sistema sin un administrador operativo o el perfil ya no está activo.')} />}
  </>;
}

function EditorUsuario({ id, perfiles, errorPerfiles, cargarPerfiles, cerrar, guardado }: {
  id?: string; perfiles: Perfil[]; errorPerfiles?: string; cargarPerfiles: () => void; cerrar: () => void; guardado: (mensaje: string) => void;
}) {
  const consulta = useConsulta<Usuario>(id ? '/usuarios/' + id : null);
  const mutacion = useMutacion();
  const usuario = consulta.datos;
  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    const datos = {
      nombre: formulario.get('nombre'), nombreUsuario: formulario.get('nombreUsuario'),
      ...(formulario.get('perfilId') ? { perfilId: formulario.get('perfilId') } : {}),
      ...(formulario.get('contrasena') ? { contrasena: formulario.get('contrasena') } : {}),
    };
    await mutacion.ejecutar(async () => {
      await solicitar(id ? '/usuarios/' + id : '/usuarios', { metodo: id ? 'PATCH' : 'POST', datos });
      guardado(id ? 'Usuario actualizado.' : 'Usuario creado. Asignale una sucursal para habilitar el ingreso.');
    }, 'El nombre de usuario ya está en uso, el perfil está inactivo o el cambio dejaría al sistema sin administrador operativo.');
  }
  return <Modal titulo={id ? 'Editar usuario' : 'Nuevo usuario'} cerrar={cerrar} ocupado={mutacion.ocupada}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      <ErrorVisible mensaje={errorPerfiles} reintentar={cargarPerfiles} />
      {consulta.cargando && <Cargando />}
      {(!id || usuario) && <form onSubmit={enviar} className="formulario">
        <Campo etiqueta="Nombre completo"><input name="nombre" required maxLength={120} defaultValue={usuario?.nombre} /></Campo>
        <Campo etiqueta="Nombre de usuario"><input name="nombreUsuario" required maxLength={100} defaultValue={usuario?.nombreUsuario} autoComplete="off" /></Campo>
        <Campo etiqueta="Perfil"><select name="perfilId" required defaultValue={usuario?.perfil.id ?? ''}
          disabled={mutacion.ocupada} key={usuario?.perfil.id ?? 'alta'}>
          <option value="" disabled>Elegí un perfil</option>
          {perfiles.filter(perfil => perfil.activo || perfil.id === usuario?.perfil.id).map(perfil =>
            <option key={perfil.id} value={perfil.id}>{perfil.nombre}{perfil.activo ? '' : ' (inactivo)'}</option>)}
          {usuario && !perfiles.some(perfil => perfil.id === usuario.perfil.id) &&
            <option value={usuario.perfil.id}>{usuario.perfil.nombre}</option>}
        </select></Campo>
        <Campo etiqueta={id ? 'Nueva contraseña' : 'Contraseña'} ayuda={id ? 'Dejala en blanco para conservar la contraseña actual.' : undefined}>
          <input name="contrasena" type="password" autoComplete="new-password" required={!id} maxLength={1024} />
        </Campo>
        <ErrorVisible mensaje={mutacion.error} />
        <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto={id ? 'Guardar cambios' : 'Crear usuario'} />
      </form>}
    </div>
  </Modal>;
}
