import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Info, Plus, ReceiptText, Search, Trash2 } from 'lucide-react';
import {
  AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, ErrorVisible, Modal, Paginacion, PanelListado, Tabla,
} from '@/componentes/controles';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import {
  descargarArchivo, mensajeError, solicitar, type AdjuntoCompra, type Compra, type Contexto, type Pagina,
  type ResumenCompra,
} from '@/servicios/api';
import { claveIdempotencia, fechaHora, tamanoArchivo } from '@/utilidades/utilidades';

const MAXIMO_ADJUNTO = 10 * 1024 * 1024;
const TIPOS_ADJUNTO = ['image/jpeg', 'image/png', 'image/webp'];

type LineaRecepcion = {
  id: string;
  varianteId: string;
  presentacionId: string;
  cantidad: string;
  importe: string;
  referenciaProveedor: string;
  ubicacion: string;
};

function nuevaLinea(): LineaRecepcion {
  return { id: claveIdempotencia('linea'), varianteId: '', presentacionId: '', cantidad: '', importe: '0', referenciaProveedor: '', ubicacion: '' };
}

function hoyUtc() {
  return new Date().toISOString().slice(0, 10);
}

export function Compras({ contexto, avisar }: { contexto: Contexto; avisar: (mensaje: string) => void }) {
  const puedeConsultar = contexto.capacidades.compras;
  const puedeRegistrar = contexto.capacidades.comprasRegistrar;
  const [proveedorId, cambiarProveedorId] = useState('');
  const [desde, cambiarDesde] = useState('');
  const [hasta, cambiarHasta] = useState('');
  const [pagina, cambiarPagina] = useState(1);
  const [detalleId, elegirDetalle] = useState<string>();
  const [registrando, cambiarRegistrando] = useState(false);
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '10' });
  if (proveedorId.trim()) parametros.set('proveedorId', proveedorId.trim());
  if (desde) parametros.set('desde', desde);
  if (hasta) parametros.set('hasta', hasta);
  const consulta = useConsulta<Pagina & { sucursalId: string; compras: ResumenCompra[] }>(
    puedeConsultar ? '/compras?' + parametros : null,
  );
  const mostrarImportes = consulta.datos?.compras.some(compra => compra.importeTotal !== undefined) ?? false;
  const columnas = [
    { titulo: 'Compra', contenido: (compra: ResumenCompra) => <button className="enlace-fila" type="button"
      aria-label={'Ver detalle de compra ' + compra.id} onClick={() => elegirDetalle(compra.id)}>#{compra.id}</button> },
    { titulo: 'Recepción', contenido: (compra: ResumenCompra) => fechaHora(compra.recibidaEn) },
    { titulo: 'Proveedor', contenido: (compra: ResumenCompra) => compra.proveedor.nombre },
    { titulo: 'Referencia', contenido: (compra: ResumenCompra) => compra.referencia ?? '—' },
    { titulo: 'Origen', contenido: (compra: ResumenCompra) => compra.origen === 'carga_inicial' ? 'Carga inicial' : 'Compra' },
    { titulo: 'Líneas', contenido: (compra: ResumenCompra) => String(compra.cantidadLineas) },
    { titulo: 'Usuario', contenido: (compra: ResumenCompra) => compra.usuario.nombre },
    ...(mostrarImportes ? [{ titulo: 'Importe total', contenido: (compra: ResumenCompra) => compra.importeTotal ?? '—' }] : []),
  ];
  return <>
    <CabeceraPagina titulo="Compras" descripcion={puedeConsultar
      ? 'Consultá los ingresos de mercadería de la sucursal activa' + (puedeRegistrar ? ' y registrá recepciones.' : '.')
      : 'Registrá recepciones de mercadería en la sucursal activa.'}>
      {puedeRegistrar && <Boton variante="principal" onClick={() => cambiarRegistrando(true)}><Plus aria-hidden="true" /> Registrar recepción</Boton>}
    </CabeceraPagina>
    {puedeConsultar ? <PanelListado titulo="Historial de compras" filtros={
      <div className="filtros filtros-compra">
        <label className="busqueda"><Search aria-hidden="true" />
          <input aria-label="Buscar compras por proveedor" inputMode="numeric" placeholder="ID de proveedor" value={proveedorId}
            onChange={evento => { cambiarProveedorId(evento.target.value.replace(/\D/g, '')); cambiarPagina(1); }} />
        </label>
        <label className="filtro-campo"><span>Desde</span>
          <input type="date" aria-label="Compras desde" value={desde}
            onChange={evento => { cambiarDesde(evento.target.value); cambiarPagina(1); }} />
        </label>
        <label className="filtro-campo"><span>Hasta</span>
          <input type="date" aria-label="Compras hasta" value={hasta}
            onChange={evento => { cambiarHasta(evento.target.value); cambiarPagina(1); }} />
        </label>
      </div>
    }>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Historial de compras" clave={fila => fila.id} filas={consulta.datos.compras}
          vacio="No hay compras registradas en la sucursal activa para los filtros indicados." columnas={columnas} />
        <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
      </>}
    </PanelListado> : <p className="aviso-informativo">Tu cuenta puede registrar recepciones. Consultar el historial requiere permiso adicional.</p>}
    {puedeRegistrar && registrando && <RegistrarRecepcion cerrar={() => cambiarRegistrando(false)} guardado={compra => {
      cambiarRegistrando(false);
      if (puedeConsultar) consulta.recargar();
      avisar('Recepción registrada en la compra #' + compra.id + '.');
    }} />}
    {puedeConsultar && detalleId && <DetalleCompra id={detalleId} cerrar={() => elegirDetalle(undefined)} avisar={avisar}
      puedeCargarAdjunto={puedeRegistrar} puedeConsultarAdjuntos={contexto.capacidades.comprasAdjuntos} />}
  </>;
}

function RegistrarRecepcion({ cerrar, guardado }: { cerrar: () => void; guardado: (compra: Compra) => void }) {
  const [proveedorId, cambiarProveedorId] = useState('');
  const [referencia, cambiarReferencia] = useState('');
  const [recibidaEn, cambiarRecibidaEn] = useState(hoyUtc());
  const [lineas, cambiarLineas] = useState<LineaRecepcion[]>(() => [nuevaLinea()]);
  const [clave] = useState(() => claveIdempotencia('recepcion'));
  const mutacion = useMutacion();
  function actualizar(id: string, campo: keyof LineaRecepcion, valor: string) {
    cambiarLineas(actuales => actuales.map(linea => linea.id === id ? { ...linea, [campo]: valor } : linea));
  }
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const detalles = lineas.map(linea => ({
      varianteId: linea.varianteId.trim(),
      presentacionId: linea.presentacionId.trim(),
      cantidad: linea.cantidad.trim(),
      importe: linea.importe.trim(),
      ...(linea.referenciaProveedor.trim() ? { referenciaProveedor: linea.referenciaProveedor.trim() } : {}),
      ...(linea.ubicacion.trim() ? { ubicacion: linea.ubicacion.trim() } : {}),
    }));
    void mutacion.ejecutar(async () => {
      const compra = await solicitar<Compra>('/compras', {
        metodo: 'POST',
        datos: {
          proveedorId: proveedorId.trim(),
          ...(referencia.trim() ? { referencia: referencia.trim() } : {}),
          recibidaEn,
          claveIdempotencia: clave,
          detalles,
        },
      });
      guardado(compra);
    }, 'El proveedor o algún artículo están inactivos, la presentación no coincide con la variante o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo="Registrar recepción" descripcion="La mercadería se incorpora a la sucursal activa." ancho cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <p className="ayuda-inline"><Info aria-hidden="true" /> La búsqueda asistida de productos, variantes y presentaciones depende de la API de productos, aún no integrada. Ingresá los identificadores numéricos del contrato vigente.</p>
      <div className="rejilla-campos">
        <Campo etiqueta="Proveedor ID" ayuda="Identificador numérico del proveedor activo.">
          <input required inputMode="numeric" pattern="[0-9]+" value={proveedorId}
            onChange={evento => cambiarProveedorId(evento.target.value.replace(/\D/g, ''))} />
        </Campo>
        <Campo etiqueta="Fecha de recepción" ayuda="Se interpreta en UTC; si indicás solo la fecha abarca el día completo.">
          <input type="date" required value={recibidaEn} onChange={evento => cambiarRecibidaEn(evento.target.value)} />
        </Campo>
      </div>
      <Campo etiqueta="Referencia" ayuda="Opcional, hasta 160 caracteres.">
        <input maxLength={160} value={referencia} onChange={evento => cambiarReferencia(evento.target.value)} />
      </Campo>
      <div className="grupo-lineas">
        {lineas.map((linea, indice) => <fieldset className="linea-formulario" key={linea.id}>
          <legend>Línea {indice + 1}</legend>
          <div className="linea-cabecera">
            <span className="ayuda-inline">Cantidad positiva con hasta 4 decimales; importe no negativo con hasta 2 decimales.</span>
            {lineas.length > 1 && <Boton variante="discreto" aria-label={'Quitar línea ' + (indice + 1)}
              onClick={() => cambiarLineas(actuales => actuales.filter(actual => actual.id !== linea.id))}><Trash2 /></Boton>}
          </div>
          <div className="rejilla-campos">
            <Campo etiqueta="Variante ID"><input required inputMode="numeric" pattern="[0-9]+" value={linea.varianteId}
              onChange={evento => actualizar(linea.id, 'varianteId', evento.target.value.replace(/\D/g, ''))} /></Campo>
            <Campo etiqueta="Presentación ID"><input required inputMode="numeric" pattern="[0-9]+" value={linea.presentacionId}
              onChange={evento => actualizar(linea.id, 'presentacionId', evento.target.value.replace(/\D/g, ''))} /></Campo>
            <Campo etiqueta="Cantidad"><input required inputMode="decimal" value={linea.cantidad}
              onChange={evento => actualizar(linea.id, 'cantidad', evento.target.value)} /></Campo>
            <Campo etiqueta="Importe"><input required inputMode="decimal" value={linea.importe}
              onChange={evento => actualizar(linea.id, 'importe', evento.target.value)} /></Campo>
            <Campo etiqueta="Referencia del proveedor"><input maxLength={120} value={linea.referenciaProveedor}
              onChange={evento => actualizar(linea.id, 'referenciaProveedor', evento.target.value)} /></Campo>
            <Campo etiqueta="Ubicación"><input maxLength={120} value={linea.ubicacion}
              onChange={evento => actualizar(linea.id, 'ubicacion', evento.target.value)} /></Campo>
          </div>
        </fieldset>)}
      </div>
      <div><Boton onClick={() => cambiarLineas(actuales => [...actuales, nuevaLinea()])}><Plus /> Agregar línea</Boton></div>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Registrar recepción" />
    </form>
  </Modal>;
}

function DetalleCompra({ id, cerrar, avisar, puedeCargarAdjunto, puedeConsultarAdjuntos }: {
  id: string; cerrar: () => void; avisar: (mensaje: string) => void;
  puedeCargarAdjunto: boolean; puedeConsultarAdjuntos: boolean;
}) {
  const consulta = useConsulta<Compra>('/compras/' + id);
  const compra = consulta.datos;
  const mostrarImportes = compra?.detalles.some(detalle => detalle.importe !== undefined) ?? false;
  const columnas = [
    { titulo: 'Variante', contenido: (detalle: NonNullable<typeof compra>['detalles'][number]) => '#' + detalle.varianteId },
    { titulo: 'Presentación', contenido: (detalle: NonNullable<typeof compra>['detalles'][number]) =>
      '#' + detalle.presentacionId + ' · factor ' + detalle.factor + ' · escala ' + detalle.escala },
    { titulo: 'Cantidad', contenido: (detalle: NonNullable<typeof compra>['detalles'][number]) =>
      detalle.cantidadPresentacion + ' (base ' + detalle.cantidadBase + ')' },
    ...(mostrarImportes ? [
      { titulo: 'Importe', contenido: (detalle: NonNullable<typeof compra>['detalles'][number]) => detalle.importe ?? '—' },
      { titulo: 'Costo unitario base', contenido: (detalle: NonNullable<typeof compra>['detalles'][number]) => detalle.costoUnitarioBase ?? '—' },
    ] : []),
    { titulo: 'Lotes', contenido: (detalle: NonNullable<typeof compra>['detalles'][number]) =>
      detalle.lotes.length === 0 ? '—' : <ul className="lotes-lista">{detalle.lotes.map(lote => <li key={lote.id}>
        <strong>{lote.codigo}</strong><small>Saldo {lote.saldo} de {lote.cantidadInicial}{lote.referenciaProveedor ? ' · Ref. ' + lote.referenciaProveedor : ''}{lote.ubicacion ? ' · ' + lote.ubicacion : ''}</small>
      </li>)}</ul> },
  ];
  return <Modal titulo={'Detalle de compra #' + id} ancho cerrar={cerrar}>
    <div className="modal-cuerpo">
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {compra && <>
        <dl className="configuracion-resumen detalle-compra">
          <div><dt>Proveedor</dt><dd>{compra.proveedor.nombre}</dd></div>
          <div><dt>Origen</dt><dd>{compra.origen === 'carga_inicial' ? 'Carga inicial' : 'Compra'}</dd></div>
          <div><dt>Recepción</dt><dd>{fechaHora(compra.recibidaEn)}</dd></div>
          <div><dt>Registro</dt><dd>{fechaHora(compra.registradaEn)}</dd></div>
          <div><dt>Usuario</dt><dd>{compra.usuario.nombre}</dd></div>
          <div><dt>Referencia</dt><dd>{compra.referencia ?? '—'}</dd></div>
          {compra.importeTotal !== undefined && <div><dt>Importe total</dt><dd>{compra.importeTotal}</dd></div>}
        </dl>
        <p className="ayuda-inline"><Info aria-hidden="true" /> La descripción de productos y presentaciones por nombre se incorporará al integrar la API de productos; el contrato actual identifica variante y presentación por ID.</p>
        <Tabla titulo="Detalle de compra" clave={detalle => detalle.id} filas={compra.detalles}
          vacio="La compra no tiene líneas." columnas={columnas} />
        {(puedeCargarAdjunto || puedeConsultarAdjuntos) && <AdjuntosCompra compraId={compra.id} avisar={avisar}
          puedeCargar={puedeCargarAdjunto} puedeConsultar={puedeConsultarAdjuntos} />}
      </>}
    </div>
  </Modal>;
}

function AdjuntosCompra({ compraId, avisar, puedeCargar, puedeConsultar }: { compraId: string; avisar: (mensaje: string) => void; puedeCargar: boolean; puedeConsultar: boolean }) {
  const carga = useMutacion();
  const [archivo, cambiarArchivo] = useState<File | null>(null);
  const [errorArchivo, cambiarErrorArchivo] = useState('');
  const [adjuntos, cambiarAdjuntos] = useState<AdjuntoCompra[]>();
  const [errorLista, cambiarErrorLista] = useState('');
  const [cargandoLista, cambiarCargandoLista] = useState(false);
  const [vistas, cambiarVistas] = useState<Record<string, string>>({});
  const [errorVista, cambiarErrorVista] = useState('');
  const [viendo, cambiarViendo] = useState('');
  const selector = useRef<HTMLInputElement>(null);
  const vistasRef = useRef<Record<string, string>>({});

  useEffect(() => () => {
    Object.values(vistasRef.current).forEach(url => URL.revokeObjectURL(url));
  }, []);

  async function consultarAdjuntos() {
    cambiarCargandoLista(true);
    cambiarErrorLista('');
    try {
      const resultado = await solicitar<{ compraId: string; sucursalId: string; adjuntos: AdjuntoCompra[]; total: number }>(
        '/compras/' + compraId + '/adjuntos',
      );
      cambiarAdjuntos(resultado.adjuntos);
    } catch (error) {
      cambiarErrorLista(mensajeError(error));
    } finally {
      cambiarCargandoLista(false);
    }
  }

  function subir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    cambiarErrorArchivo('');
    if (!archivo) {
      cambiarErrorArchivo('Elegí una imagen para cargar.');
      return;
    }
    if (!TIPOS_ADJUNTO.includes(archivo.type)) {
      cambiarErrorArchivo('El formato debe ser JPEG, PNG o WebP.');
      return;
    }
    if (archivo.size > MAXIMO_ADJUNTO) {
      cambiarErrorArchivo('La imagen supera el máximo permitido de 10 MiB.');
      return;
    }
    void carga.ejecutar(async () => {
      await solicitar('/compras/' + compraId + '/adjuntos', {
        metodo: 'POST', cuerpo: archivo, cabeceras: { 'Content-Type': archivo.type },
      });
      cambiarArchivo(null);
      if (selector.current) selector.current.value = '';
      avisar('Adjunto privado cargado.');
      if (puedeConsultar) await consultarAdjuntos();
    }, 'La imagen está dañada, tiene un formato real distinto al declarado, es animada o supera los límites admitidos.');
  }

  async function verAdjunto(adjuntoId: string) {
    cambiarErrorVista('');
    cambiarViendo(adjuntoId);
    try {
      const blob = await descargarArchivo('/compras/' + compraId + '/adjuntos/' + adjuntoId + '/contenido');
      const anterior = vistasRef.current[adjuntoId];
      if (anterior) URL.revokeObjectURL(anterior);
      const url = URL.createObjectURL(blob);
      vistasRef.current[adjuntoId] = url;
      cambiarVistas({ ...vistasRef.current });
    } catch (error) {
      cambiarErrorVista(mensajeError(error));
    } finally {
      cambiarViendo('');
    }
  }

  return <section className="adjuntos-panel" aria-labelledby={'adjuntos-' + compraId}>
    <h3 id={'adjuntos-' + compraId}>Adjuntos privados</h3>
    <p className="ayuda-inline"><Info aria-hidden="true" />{puedeCargar && puedeConsultar
      ? ' La carga exige permiso para registrar compras. La consulta y la descarga exigen permisos de adjuntos y auditoría avanzada.'
      : puedeCargar ? ' La carga exige permiso para registrar compras.'
        : ' La consulta y la descarga exigen permisos de adjuntos y auditoría avanzada.'} Solo se admiten imágenes JPEG, PNG o WebP de hasta 10 MiB; el servidor las reprocesa sin metadatos.</p>
    {puedeCargar && <form className="formulario" onSubmit={subir}>
      <Campo etiqueta="Imagen adjunta" ayuda="Se envía como contenido binario; no se conserva el nombre original.">
        <input ref={selector} type="file" accept="image/jpeg,image/png,image/webp"
          onChange={evento => { cambiarArchivo(evento.target.files?.[0] ?? null); cambiarErrorArchivo(''); carga.limpiarError(); }} />
      </Campo>
      <div className="acciones-en-linea">
        <Boton type="submit" variante="principal" disabled={carga.ocupada || !archivo}><ImagePlus /> {carga.ocupada ? 'Cargando…' : 'Cargar adjunto'}</Boton>
        {puedeConsultar && <Boton onClick={() => void consultarAdjuntos()} disabled={cargandoLista}><ReceiptText /> {cargandoLista ? 'Consultando…' : 'Consultar adjuntos'}</Boton>}
      </div>
      <ErrorVisible mensaje={errorArchivo || carga.error} />
    </form>}
    {!puedeCargar && puedeConsultar && <div className="acciones-en-linea">
      <Boton onClick={() => void consultarAdjuntos()} disabled={cargandoLista}><ReceiptText /> {cargandoLista ? 'Consultando…' : 'Consultar adjuntos'}</Boton>
    </div>}
    {puedeConsultar && <>
      <ErrorVisible mensaje={errorLista} reintentar={() => void consultarAdjuntos()} />
      <ErrorVisible mensaje={errorVista} />
      {adjuntos && (adjuntos.length === 0
        ? <p className="aviso-informativo">La compra no tiene adjuntos cargados.</p>
        : <Tabla titulo="Adjuntos privados" clave={adjunto => adjunto.id} filas={adjuntos}
          vacio="La compra no tiene adjuntos cargados." columnas={[
            { titulo: 'Adjunto', contenido: adjunto => '#' + adjunto.id },
            { titulo: 'Formato', contenido: adjunto => adjunto.formato.toUpperCase() },
            { titulo: 'Tamaño', contenido: adjunto => tamanoArchivo(adjunto.bytes) },
            { titulo: 'Creado', contenido: adjunto => fechaHora(adjunto.creadoEn) },
            { titulo: 'Usuario', contenido: adjunto => adjunto.usuario.nombre },
            { titulo: 'Huella SHA-256', contenido: adjunto => <code title={adjunto.huella}>{adjunto.huella.slice(0, 16)}…</code> },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: adjunto => <Boton variante="discreto"
              aria-label={'Ver adjunto ' + adjunto.id} title="Ver adjunto" disabled={viendo === adjunto.id}
              onClick={() => void verAdjunto(adjunto.id)}><Search /></Boton> },
          ]} />)}
      {Object.keys(vistas).length > 0 && <div className="vistas-adjuntos">
        {Object.entries(vistas).map(([adjuntoId, url]) => <figure className="vista-adjunto" key={adjuntoId}>
          <img src={url} alt={'Adjunto ' + adjuntoId} />
          <figcaption>Adjunto #{adjuntoId}</figcaption>
        </figure>)}
      </div>}
    </>}
  </section>;
}
