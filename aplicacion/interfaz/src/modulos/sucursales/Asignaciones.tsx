import { useState } from 'react';
import { UserMinus, UserPlus } from 'lucide-react';
import { Boton, Campo, Cargando, Confirmacion, ErrorVisible, Estado, Modal, Paginacion, Tabla, fechaCorta } from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Asignacion, type Pagina, type Sucursal, type Usuario } from '@/servicios/api';

export function Asignaciones({ sucursal, cerrar, avisar, actualizarSesion }:
{ sucursal: Sucursal; cerrar: () => void; avisar: (mensaje: string) => void; actualizarSesion: () => void }) {
  const ruta = '/sucursales/' + sucursal.id + '/usuarios';
  const consulta = useConsulta<{ asignaciones: Asignacion[] }>(ruta);
  const lista = useListado('/usuarios');
  const candidatos = useConsulta<Pagina & { usuarios: Usuario[] }>(sucursal.activa ? lista.ruta + '&activo=true' : null);
  const mutacion = useMutacion();
  const [revocar, elegirRevocacion] = useState<Asignacion>();
  const [usuarioId, elegirUsuario] = useState('');
  async function cambiar(id: string, asignar: boolean) {
    await mutacion.ejecutar(async () => {
      await solicitar(ruta + '/' + id, { metodo: asignar ? 'PUT' : 'DELETE' });
      consulta.recargar();
      actualizarSesion();
      elegirRevocacion(undefined);
      elegirUsuario('');
      avisar(asignar ? 'Usuario asignado a la sucursal.' : 'Asignación revocada.');
    }, 'La cuenta o la sucursal está inactiva, o el cambio dejaría al sistema sin administrador operativo.');
  }
  const vigentes = new Set(consulta.datos?.asignaciones.filter(fila => fila.vigente).map(fila => fila.usuarioId));
  return <>
    <Modal titulo="Asignaciones de sucursal" descripcion={sucursal.nombre} ancho cerrar={cerrar} ocupado={mutacion.ocupada}>
      <div className="modal-cuerpo">
        {sucursal.activa && <form className="formulario asignar-formulario" onSubmit={e => { e.preventDefault(); if (usuarioId) void cambiar(usuarioId, true); }}>
          <Campo etiqueta="Buscar cuentas activas">
            <input type="search" value={lista.busqueda} placeholder="Nombre o usuario" onChange={e => { lista.buscar(e.target.value); elegirUsuario(''); }} />
          </Campo>
          <div className="asignar-controles">
            <Campo etiqueta="Usuario para asignar"><select value={usuarioId} onChange={e => elegirUsuario(e.target.value)} required>
              <option value="">Elegí un usuario</option>
              {candidatos.datos?.usuarios.filter(usuario => !vigentes.has(usuario.id)).map(usuario =>
                <option value={usuario.id} key={usuario.id}>{usuario.nombre} ({usuario.nombreUsuario})</option>)}
            </select></Campo>
            <Boton type="submit" variante="principal" disabled={mutacion.ocupada || !usuarioId}><UserPlus /> Asignar</Boton>
          </div>
          {candidatos.datos && candidatos.datos.total > candidatos.datos.limite &&
            <Paginacion {...candidatos.datos} cambiar={pagina => { lista.cambiarPagina(pagina); elegirUsuario(''); }} />}
          <ErrorVisible mensaje={candidatos.error} reintentar={candidatos.recargar} />
        </form>}
        <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
        {!revocar && <ErrorVisible mensaje={mutacion.error} />}
        {consulta.cargando && <Cargando />}
        {consulta.datos && <Tabla titulo="Usuarios asignados" vacio="Todavía no hay usuarios asignados." filas={consulta.datos.asignaciones}
          clave={fila => fila.usuarioId} columnas={[
            { titulo: 'Usuario', contenido: fila => fila.nombreUsuario },
            { titulo: 'Asignado', contenido: fila => fechaCorta(fila.asignadaEn) },
            { titulo: 'Estado', contenido: fila => <Estado activo={fila.vigente} /> },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: fila => !fila.revocadaEn &&
              <Boton variante="discreto" aria-label={'Revocar asignación de ' + fila.nombreUsuario}
                title="Revocar asignación" onClick={() => { mutacion.limpiarError(); elegirRevocacion(fila); }}><UserMinus /></Boton> },
          ]} />}
      </div>
    </Modal>
    {revocar && <Confirmacion titulo="Revocar asignación"
      descripcion={'Se cerrarán las sesiones de ' + revocar.nombreUsuario + ' en ' + sucursal.nombre + '.'}
      accion="Revocar" error={mutacion.error} ocupado={mutacion.ocupada}
      cancelar={() => { mutacion.limpiarError(); elegirRevocacion(undefined); }}
      confirmar={() => void cambiar(revocar.usuarioId, false)} />}
  </>;
}
