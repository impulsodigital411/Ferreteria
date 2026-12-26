import { useState, type FormEvent } from 'react';
import { History, Pencil, Plus, Power, UserRoundCheck } from 'lucide-react';
import {
  AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, Confirmacion, ErrorVisible, Estado, Filtros,
  Modal, Paginacion, PanelListado, Tabla,
} from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Contexto, type Ingreso, type Pagina, type Proveedor } from '@/servicios/api';
import { fechaHora } from '@/utilidades/utilidades';

type Editor = { modo: 'alta' } | { modo: 'editar' | 'desactivar' | 'reactivar' | 'ingresos'; proveedor: Proveedor };

export function Proveedores({ contexto, avisar }: { contexto: Contexto; avisar: (mensaje: string) => void }) {
  const puedeConsultarIngresos = contexto.capacidades.compras;
  const lista = useListado('/proveedores');
  const consulta = useConsulta<Pagina & { proveedores: Proveedor[] }>(lista.ruta);
  const [editor, cambiarEditor] = useState<Editor>();
  const mutacion = useMutacion();
  const cerrar = () => { mutacion.limpiarError(); cambiarEditor(undefined); };
  function actualizado(mensaje: string) {
    cerrar();
    consulta.recargar();
    avisar(mensaje);
  }
  return <>
    <CabeceraPagina titulo="Proveedores" descripcion={puedeConsultarIngresos
      ? 'Administrá proveedores, sus datos de contacto y el historial de ingresos.'
      : 'Administrá proveedores y sus datos de contacto.'}>
      <Boton variante="principal" onClick={() => cambiarEditor({ modo: 'alta' })}><Plus aria-hidden="true" /> Nuevo proveedor</Boton>
    </CabeceraPagina>
    <PanelListado titulo="Proveedores registrados" filtros={<Filtros {...lista} etiqueta="Buscar proveedores" />}>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Proveedores registrados" clave={fila => fila.id} filas={consulta.datos.proveedores}
          vacio="No hay proveedores que coincidan con los filtros." columnas={[
            { titulo: 'Proveedor', contenido: proveedor => <div className="detalle-fila">
              <strong>{proveedor.nombre}</strong><small>{proveedor.identificadorComercial ?? 'Sin identificador comercial'}</small>
            </div> },
            { titulo: 'Contacto', contenido: proveedor => proveedor.contacto ?? '—' },
            { titulo: 'Estado', contenido: proveedor => <Estado activo={proveedor.activo} /> },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: proveedor => <div className="acciones-fila">
              {puedeConsultarIngresos && <Boton variante="discreto" title="Ver historial de ingresos" aria-label={'Ver ingresos de ' + proveedor.nombre}
                onClick={() => cambiarEditor({ modo: 'ingresos', proveedor })}><History /></Boton>}
              <Boton variante="discreto" title="Editar proveedor" aria-label={'Editar proveedor ' + proveedor.nombre}
                onClick={() => cambiarEditor({ modo: 'editar', proveedor })}><Pencil /></Boton>
              <Boton variante="discreto" title={proveedor.activo ? 'Desactivar proveedor' : 'Reactivar proveedor'}
                aria-label={(proveedor.activo ? 'Desactivar proveedor ' : 'Reactivar proveedor ') + proveedor.nombre}
                onClick={() => cambiarEditor({ modo: proveedor.activo ? 'desactivar' : 'reactivar', proveedor })}>
                {proveedor.activo ? <Power /> : <UserRoundCheck />}
              </Boton>
            </div> },
          ]} />
        <Paginacion {...consulta.datos} cambiar={lista.cambiarPagina} />
      </>}
    </PanelListado>
    {(editor?.modo === 'alta' || editor?.modo === 'editar') && <EditorProveedor
      id={editor.modo === 'editar' ? editor.proveedor.id : undefined} cerrar={cerrar} guardado={actualizado} />}
    {puedeConsultarIngresos && editor?.modo === 'ingresos' && <HistorialIngresos proveedor={editor.proveedor} cerrar={cerrar} />}
    {(editor?.modo === 'desactivar' || editor?.modo === 'reactivar') && <Confirmacion
      peligro={editor.modo === 'desactivar'}
      titulo={editor.modo === 'desactivar' ? 'Desactivar proveedor' : 'Reactivar proveedor'}
      descripcion={editor.modo === 'desactivar'
        ? 'Se conservarán sus datos y el historial de ingresos. No podrá usarse en nuevas recepciones.'
        : editor.proveedor.nombre + ' podrá volver a usarse en recepciones y conciliaciones.'}
      accion={editor.modo === 'desactivar' ? 'Desactivar' : 'Reactivar'} error={mutacion.error}
      ocupado={mutacion.ocupada} cancelar={cerrar} confirmar={() => void mutacion.ejecutar(async () => {
        if (editor.modo === 'desactivar') {
          await solicitar('/proveedores/' + editor.proveedor.id, { metodo: 'DELETE' });
        } else {
          await solicitar('/proveedores/' + editor.proveedor.id, { metodo: 'PATCH', datos: { activo: true } });
        }
        actualizado(editor.modo === 'desactivar' ? 'Proveedor desactivado.' : 'Proveedor reactivado.');
      }, 'El identificador comercial ya está en uso o el proveedor cambió durante la operación.')} />}
  </>;
}

function EditorProveedor({ id, cerrar, guardado }: { id?: string; cerrar: () => void; guardado: (mensaje: string) => void }) {
  const consulta = useConsulta<Proveedor>(id ? '/proveedores/' + id : null);
  const mutacion = useMutacion();
  const proveedor = consulta.datos;
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    const opcional = (nombre: string) => {
      const valor = String(formulario.get(nombre) ?? '').trim();
      return valor === '' ? null : valor;
    };
    void mutacion.ejecutar(async () => {
      await solicitar(id ? '/proveedores/' + id : '/proveedores', {
        metodo: id ? 'PATCH' : 'POST',
        datos: {
          nombre: String(formulario.get('nombre') ?? '').trim(),
          identificadorComercial: opcional('identificadorComercial'),
          contacto: opcional('contacto'),
        },
      });
      guardado(id ? 'Proveedor actualizado.' : 'Proveedor creado.');
    }, 'El identificador comercial ya está en uso por otro proveedor.');
  }
  return <Modal titulo={id ? 'Editar proveedor' : 'Nuevo proveedor'} cerrar={cerrar} ocupado={mutacion.ocupada}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {(!id || proveedor) && <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta="Nombre"><input name="nombre" required maxLength={160} defaultValue={proveedor?.nombre} /></Campo>
        <Campo etiqueta="Identificador comercial" ayuda="Opcional. Si lo completás tiene que ser único, incluso entre proveedores inactivos.">
          <input name="identificadorComercial" maxLength={64} defaultValue={proveedor?.identificadorComercial ?? ''} />
        </Campo>
        <Campo etiqueta="Contacto" ayuda="Opcional. Dejalo vacío para quitar el dato guardado.">
          <textarea name="contacto" rows={2} maxLength={190} defaultValue={proveedor?.contacto ?? ''} />
        </Campo>
        <ErrorVisible mensaje={mutacion.error} />
        <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto={id ? 'Guardar cambios' : 'Crear proveedor'} />
      </form>}
    </div>
  </Modal>;
}

function HistorialIngresos({ proveedor, cerrar }: { proveedor: Proveedor; cerrar: () => void }) {
  const [desde, cambiarDesde] = useState('');
  const [hasta, cambiarHasta] = useState('');
  const [pagina, cambiarPagina] = useState(1);
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '10' });
  if (desde) parametros.set('desde', desde);
  if (hasta) parametros.set('hasta', hasta);
  const consulta = useConsulta<Pagina & { sucursalId: string; ingresos: Ingreso[] }>(
    '/proveedores/' + proveedor.id + '/ingresos?' + parametros,
  );
  const mostrarImportes = consulta.datos?.ingresos.some(ingreso => ingreso.importeTotal !== undefined) ?? false;
  const columnas = [
    { titulo: 'Fecha de recepción', contenido: (ingreso: Ingreso) => fechaHora(ingreso.recibidaEn) },
    { titulo: 'Origen', contenido: (ingreso: Ingreso) => ingreso.origen === 'carga_inicial' ? 'Carga inicial' : 'Compra' },
    { titulo: 'Referencia', contenido: (ingreso: Ingreso) => ingreso.referencia ?? '—' },
    { titulo: 'Líneas', contenido: (ingreso: Ingreso) => String(ingreso.cantidadLineas) },
    { titulo: 'Usuario', contenido: (ingreso: Ingreso) => ingreso.usuario.nombre },
    ...(mostrarImportes ? [{ titulo: 'Importe total', contenido: (ingreso: Ingreso) => ingreso.importeTotal ?? '—' }] : []),
  ];
  return <Modal titulo="Historial de ingresos" descripcion={proveedor.nombre + ' · sucursal activa'} ancho cerrar={cerrar}>
    <div className="modal-cuerpo">
      <div className="filtros filtros-fecha">
        <label className="filtro-campo"><span>Desde</span>
          <input type="date" aria-label="Ingresos desde" value={desde} onChange={evento => { cambiarDesde(evento.target.value); cambiarPagina(1); }} />
        </label>
        <label className="filtro-campo"><span>Hasta</span>
          <input type="date" aria-label="Ingresos hasta" value={hasta} onChange={evento => { cambiarHasta(evento.target.value); cambiarPagina(1); }} />
        </label>
      </div>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Ingresos del proveedor" clave={fila => fila.id} filas={consulta.datos.ingresos}
          vacio="El proveedor no tiene ingresos en la sucursal activa para el período indicado." columnas={columnas} />
        <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
      </>}
    </div>
  </Modal>;
}
