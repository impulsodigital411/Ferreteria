import { useEffect, useState, type FormEvent } from 'react';
import { CheckCheck, Info, Plus, Search } from 'lucide-react';
import {
  AccionesFormulario, Boton, Campo, Cargando, ErrorVisible, Modal, Paginacion, PanelListado, Tabla,
} from '@/componentes/controles';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Compra, type ConteoInicial, type Pagina } from '@/servicios/api';
import { claveIdempotencia, fechaHora } from '@/utilidades/utilidades';

export function Conteos({ avisar }: { avisar: (mensaje: string) => void }) {
  const [filtros, cambiarFiltros] = useState({ varianteId: '', estado: '' });
  const [aplicados, aplicar] = useState(filtros);
  const [pagina, cambiarPagina] = useState(1);
  const [nuevo, cambiarNuevo] = useState(false);
  const [detalleId, elegirDetalle] = useState<string>();
  const [conciliar, elegirConciliar] = useState<ConteoInicial>();
  useEffect(() => {
    const espera = window.setTimeout(() => { aplicar(filtros); cambiarPagina(1); }, 220);
    return () => window.clearTimeout(espera);
  }, [filtros]);
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '20' });
  if (aplicados.varianteId) parametros.set('varianteId', aplicados.varianteId);
  if (aplicados.estado) parametros.set('estado', aplicados.estado);
  const consulta = useConsulta<Pagina & { sucursalId: string; conteos: ConteoInicial[] }>(
    '/inventario/conteos-iniciales?' + parametros,
  );
  const mostrarImportes = consulta.datos?.conteos.some(conteo => 'importe' in conteo) ?? false;
  const columnas = [
    { titulo: 'Conteo', contenido: (conteo: ConteoInicial) => <button className="enlace-fila" type="button"
      aria-label={'Ver conteo ' + conteo.id} onClick={() => elegirDetalle(conteo.id)}>#{conteo.id}</button> },
    { titulo: 'Estado', contenido: (conteo: ConteoInicial) => <span className={'etiqueta ' + (conteo.estado === 'conciliado' ? 'estado-activo' : 'estado-pendiente')}>
      {conteo.estado === 'conciliado' ? 'Conciliado' : 'Pendiente'}</span> },
    { titulo: 'Variante', contenido: (conteo: ConteoInicial) => '#' + conteo.varianteId },
    { titulo: 'Presentación', contenido: (conteo: ConteoInicial) => <div className="detalle-fila"><span>#{conteo.presentacionId}</span><small>factor {conteo.factor} · escala {conteo.escala}</small></div> },
    { titulo: 'Cantidad', contenido: (conteo: ConteoInicial) => conteo.cantidadPresentacion + ' (base ' + conteo.cantidadBase + ')' },
    { titulo: 'Proveedor', contenido: (conteo: ConteoInicial) => conteo.proveedor?.nombre ?? 'Sin documentar' },
    ...(mostrarImportes ? [{ titulo: 'Importe', contenido: (conteo: ConteoInicial) => conteo.importe ?? '—' }] : []),
    { titulo: 'Contado', contenido: (conteo: ConteoInicial) => fechaHora(conteo.contadoEn) },
    { titulo: 'Acciones', clase: 'celda-acciones', contenido: (conteo: ConteoInicial) => conteo.estado === 'pendiente'
      ? <Boton variante="secundario" aria-label={'Conciliar conteo ' + conteo.id} onClick={() => elegirConciliar(conteo)}>
        <CheckCheck /> Conciliar</Boton>
      : <span className="ayuda-inline">Compra #{conteo.compraId ?? '—'}</span> },
  ];
  return <>
    <PanelListado titulo="Conteos iniciales" filtros={
      <div className="filtros">
        <label className="busqueda"><Search aria-hidden="true" />
          <input type="search" aria-label="Filtrar conteos por variante" inputMode="numeric" placeholder="ID de variante"
            value={filtros.varianteId} onChange={evento => cambiarFiltros(actual => ({ ...actual, varianteId: evento.target.value.replace(/\D/g, '') }))} />
        </label>
        <select aria-label="Filtrar conteos por estado" value={filtros.estado}
          onChange={evento => cambiarFiltros(actual => ({ ...actual, estado: evento.target.value }))}>
          <option value="">Todos los estados</option><option value="pendiente">Pendientes</option><option value="conciliado">Conciliados</option>
        </select>
        <Boton variante="principal" onClick={() => cambiarNuevo(true)}><Plus aria-hidden="true" /> Nuevo conteo</Boton>
      </div>
    }>
      <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> El conteo documenta mercadería física sin modificar existencias hasta conciliarlo. La selección asistida de variantes y presentaciones depende de la API de productos pendiente; ingresá los identificadores del contrato actual.</p>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Conteos iniciales" clave={fila => fila.id} filas={consulta.datos.conteos}
          vacio="No hay conteos iniciales para los filtros indicados." columnas={columnas} />
        <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
      </>}
    </PanelListado>
    {nuevo && <NuevoConteo cerrar={() => cambiarNuevo(false)} guardado={() => {
      cambiarNuevo(false);
      consulta.recargar();
      avisar('Conteo inicial registrado como pendiente.');
    }} />}
    {detalleId && <DetalleConteo id={detalleId} cerrar={() => elegirDetalle(undefined)} onConciliar={conteo => {
      elegirDetalle(undefined);
      elegirConciliar(conteo);
    }} />}
    {conciliar && <ConciliarConteo conteo={conciliar} cerrar={() => elegirConciliar(undefined)} guardado={resultado => {
      elegirConciliar(undefined);
      consulta.recargar();
      avisar('Conteo conciliado. Se registró la compra #' + resultado.compra.id + '.');
    }} />}
  </>;
}

function NuevoConteo({ cerrar, guardado }: { cerrar: () => void; guardado: () => void }) {
  const [varianteId, cambiarVarianteId] = useState('');
  const [presentacionId, cambiarPresentacionId] = useState('');
  const [cantidad, cambiarCantidad] = useState('');
  const [proveedorId, cambiarProveedorId] = useState('');
  const [importe, cambiarImporte] = useState('');
  const [clave] = useState(() => claveIdempotencia('conteo'));
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      await solicitar('/inventario/conteos-iniciales', {
        metodo: 'POST',
        datos: {
          varianteId,
          presentacionId,
          cantidad: cantidad.trim(),
          ...(proveedorId ? { proveedorId } : {}),
          ...(importe.trim() ? { importe: importe.trim() } : {}),
          claveIdempotencia: clave,
        },
      });
      guardado();
    }, 'La variante, presentación o proveedor están inactivos, la presentación no corresponde a la variante o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo="Nuevo conteo inicial" descripcion="No modifica existencias hasta su conciliación." ancho cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <p className="ayuda-inline"><Info aria-hidden="true" /> La búsqueda asistida de productos, variantes y presentaciones depende de la API de productos, aún no integrada. Ingresá los IDs del contrato vigente.</p>
      <div className="rejilla-campos">
        <Campo etiqueta="Variante ID"><input required inputMode="numeric" pattern="[0-9]+" value={varianteId}
          onChange={evento => cambiarVarianteId(evento.target.value.replace(/\D/g, ''))} /></Campo>
        <Campo etiqueta="Presentación ID"><input required inputMode="numeric" pattern="[0-9]+" value={presentacionId}
          onChange={evento => cambiarPresentacionId(evento.target.value.replace(/\D/g, ''))} /></Campo>
        <Campo etiqueta="Cantidad" ayuda="Positiva, hasta 4 decimales."><input required inputMode="decimal" value={cantidad}
          onChange={evento => cambiarCantidad(evento.target.value)} /></Campo>
        <Campo etiqueta="Proveedor ID" ayuda="Opcional. Si se documenta, debe estar activo y coincidir al conciliar.">
          <input inputMode="numeric" pattern="[0-9]+" value={proveedorId}
            onChange={evento => cambiarProveedorId(evento.target.value.replace(/\D/g, ''))} /></Campo>
        <Campo etiqueta="Importe" ayuda="Opcional, no negativo y con hasta 2 decimales. Si se documenta, debe coincidir al conciliar.">
          <input inputMode="decimal" value={importe} onChange={evento => cambiarImporte(evento.target.value)} /></Campo>
      </div>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Registrar conteo" />
    </form>
  </Modal>;
}

function DetalleConteo({ id, cerrar, onConciliar }: {
  id: string; cerrar: () => void; onConciliar: (conteo: ConteoInicial) => void;
}) {
  const consulta = useConsulta<ConteoInicial>('/inventario/conteos-iniciales/' + id);
  const conteo = consulta.datos;
  return <Modal titulo={'Detalle del conteo #' + id} ancho cerrar={cerrar}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {conteo && <>
        <dl className="configuracion-resumen detalle-compra">
          <div><dt>Estado</dt><dd>{conteo.estado === 'conciliado' ? 'Conciliado' : 'Pendiente'}</dd></div>
          <div><dt>Variante</dt><dd>#{conteo.varianteId}</dd></div>
          <div><dt>Presentación</dt><dd>#{conteo.presentacionId} · factor {conteo.factor} · escala {conteo.escala}</dd></div>
          <div><dt>Cantidad</dt><dd>{conteo.cantidadPresentacion} (base {conteo.cantidadBase})</dd></div>
          <div><dt>Proveedor</dt><dd>{conteo.proveedor?.nombre ?? 'Sin documentar'}</dd></div>
          {'importe' in conteo && <div><dt>Importe</dt><dd>{conteo.importe ?? 'Sin documentar'}</dd></div>}
          <div><dt>Contado</dt><dd>{fechaHora(conteo.contadoEn)}</dd></div>
          <div><dt>Usuario</dt><dd>{conteo.usuario.nombre}</dd></div>
          {conteo.conciliadoEn && <div><dt>Conciliado</dt><dd>{fechaHora(conteo.conciliadoEn)}</dd></div>}
          {conteo.compraId && <div><dt>Compra</dt><dd>#{conteo.compraId}</dd></div>}
        </dl>
        {conteo.estado === 'pendiente' && <div className="acciones-formulario">
          <Boton variante="principal" onClick={() => onConciliar(conteo)}><CheckCheck /> Conciliar conteo</Boton>
        </div>}
      </>}
    </div>
  </Modal>;
}

function ConciliarConteo({ conteo, cerrar, guardado }: {
  conteo: ConteoInicial; cerrar: () => void; guardado: (resultado: { conteo: ConteoInicial; compra: Compra }) => void;
}) {
  const [proveedorId, cambiarProveedorId] = useState(conteo.proveedor?.id ?? '');
  const [importe, cambiarImporte] = useState(conteo.importe ?? '');
  const [referencia, cambiarReferencia] = useState('');
  const [clave] = useState(() => claveIdempotencia('conciliacion'));
  const mutacion = useMutacion();
  const proveedorFijado = conteo.proveedor !== null;
  const importeFijado = conteo.importe !== undefined && conteo.importe !== null;
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      const resultado = await solicitar<{ conteo: ConteoInicial; compra: Compra }>(
        '/inventario/conteos-iniciales/' + conteo.id + '/conciliar',
        {
          metodo: 'POST',
          datos: {
            proveedorId,
            importe: importe.trim(),
            ...(referencia.trim() ? { referencia: referencia.trim() } : {}),
            claveIdempotencia: clave,
          },
        },
      );
      guardado(resultado);
    }, 'El conteo ya fue conciliado, el proveedor no está activo o los datos no coinciden con los documentados al crear el conteo.');
  }
  return <Modal titulo={'Conciliar conteo #' + conteo.id} ancho cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <p className="ayuda-inline"><Info aria-hidden="true" /> Al conciliar se registra una carga inicial con su compra, lote, movimiento y actualización de existencias. Variante #{conteo.varianteId}, presentación #{conteo.presentacionId}, cantidad {conteo.cantidadPresentacion}.</p>
      <div className="rejilla-campos">
        <Campo etiqueta="Proveedor ID" ayuda={proveedorFijado ? 'Documentado en el conteo: debe coincidir.' : 'Obligatorio. El proveedor debe existir y estar activo.'}>
          <input required inputMode="numeric" pattern="[0-9]+" value={proveedorId} readOnly={proveedorFijado}
            onChange={evento => cambiarProveedorId(evento.target.value.replace(/\D/g, ''))} />
        </Campo>
        <Campo etiqueta="Importe" ayuda={importeFijado ? 'Documentado en el conteo: debe coincidir.' : 'Obligatorio, no negativo y con hasta 2 decimales.'}>
          <input required inputMode="decimal" value={importe} readOnly={importeFijado}
            onChange={evento => cambiarImporte(evento.target.value)} />
        </Campo>
      </div>
      <Campo etiqueta="Referencia" ayuda="Opcional, hasta 160 caracteres.">
        <input maxLength={160} value={referencia} onChange={evento => cambiarReferencia(evento.target.value)} />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Conciliar conteo" />
    </form>
  </Modal>;
}
