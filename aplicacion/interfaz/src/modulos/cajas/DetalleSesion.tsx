import { useState, type FormEvent } from 'react';
import { ArrowLeft, Info, Lock, Plus, Scale } from 'lucide-react';
import {
  AccionesFormulario, Boton, Campo, Cargando, ErrorVisible, Modal, Paginacion, PanelListado, Tabla,
} from '@/componentes/controles';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import {
  solicitar, type ArqueoCaja, type Caja, type Contexto, type MedioCaja, type MovimientoCaja, type Pagina,
  type ResumenCaja, type ResumenMedioCaja, type SesionCaja,
} from '@/servicios/api';
import { claveIdempotencia, fechaHora } from '@/utilidades/utilidades';
import {
  aCentavos, formatearCentavos, MEDIOS_CAJA, NOMBRES_MEDIOS, NOMBRES_ORIGENES_MOVIMIENTO,
  NOMBRES_TIPOS_MOVIMIENTO, nombreMedio, nombreOrigenMovimiento, nombreTipoMovimiento,
  ORIGENES_MOVIMIENTO_CAJA, TIPOS_MOVIMIENTO_CAJA,
} from './comunes';

type FilaMedio = ResumenMedioCaja & { medio: MedioCaja };
type FiltrosMovimientos = { tipo: string; medio: string; origen: string };
type ModalAbierto = 'movimiento' | 'arqueo' | 'cierre';

export function DetalleSesion({ contexto, avisar, caja, sesionId, volver }: {
  contexto: Contexto; avisar: (mensaje: string) => void; caja: Caja; sesionId: string; volver: () => void;
}) {
  const [filtros, cambiarFiltros] = useState<FiltrosMovimientos>({ tipo: '', medio: '', origen: '' });
  const [pagina, cambiarPagina] = useState(1);
  const [modal, cambiarModal] = useState<ModalAbierto>();
  const resumen = useConsulta<ResumenCaja>('/cajas/' + caja.id + '/sesiones/' + sesionId + '/resumen');
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '10' });
  if (filtros.tipo) parametros.set('tipo', filtros.tipo);
  if (filtros.medio) parametros.set('medio', filtros.medio);
  if (filtros.origen) parametros.set('origen', filtros.origen);
  const movimientos = useConsulta<Pagina & {
    sucursalId: string; cajaId: string; sesionCajaId: string; movimientos: MovimientoCaja[];
  }>('/cajas/' + caja.id + '/sesiones/' + sesionId + '/movimientos?' + parametros);
  const datos = resumen.datos;
  const sesion = datos?.sesion;
  const filasMedio: FilaMedio[] = datos
    ? MEDIOS_CAJA.map(medio => ({ medio, ...datos.medios[medio] })) : [];
  const mediosPendientes = datos ? MEDIOS_CAJA.filter(medio => !datos.medios[medio].arqueo) : [];
  const abierta = sesion?.estado === 'abierta';
  const puedeMover = contexto.capacidades.cajaRegistrarMovimiento;
  const puedeCerrar = contexto.capacidades.cajaCerrar;
  function recargarDatos() {
    resumen.recargar();
    movimientos.recargar();
  }
  function filtrar(campo: keyof FiltrosMovimientos, valor: string) {
    cambiarFiltros(actuales => ({ ...actuales, [campo]: valor }));
    cambiarPagina(1);
  }
  return <>
    <PanelListado titulo={'Resumen de la sesión #' + sesionId} filtros={
      <div className="acciones-caja">
        <Boton onClick={volver}><ArrowLeft aria-hidden="true" /> Volver a sesiones</Boton>
        {abierta && puedeMover && <Boton variante="principal" onClick={() => cambiarModal('movimiento')}>
          <Plus aria-hidden="true" /> Registrar movimiento
        </Boton>}
        {abierta && puedeCerrar && <Boton onClick={() => cambiarModal('arqueo')} disabled={!mediosPendientes.length}
          title={mediosPendientes.length ? undefined : 'Todos los medios ya tienen un arqueo registrado'}>
          <Scale aria-hidden="true" /> Registrar arqueo
        </Boton>}
        {abierta && puedeCerrar && <Boton variante="peligro" onClick={() => cambiarModal('cierre')}>
          <Lock aria-hidden="true" /> Cerrar sesión
        </Boton>}
      </div>
    }>
      <ErrorVisible mensaje={resumen.error} reintentar={resumen.recargar} />
      {resumen.cargando && <Cargando />}
      {datos && sesion && <>
        <div className="detalle-panel">
          {!abierta && <p className="ayuda-inline"><Info aria-hidden="true" /> La sesión está cerrada; su resumen, movimientos y arqueos son inmutables.</p>}
          {abierta && !puedeMover && !puedeCerrar && <p className="ayuda-inline"><Info aria-hidden="true" /> Tu perfil solo permite consultar esta sesión.</p>}
          <dl className="configuracion-resumen" aria-label="Datos de la sesión">
            <div><dt>Caja</dt><dd>{sesion.caja.nombre} · {sesion.caja.codigo}</dd></div>
            <div><dt>Estado</dt><dd><span className={'etiqueta ' + (abierta ? 'estado-activo' : '')}>
              {abierta ? 'Abierta' : 'Cerrada'}
            </span></dd></div>
            <div><dt>Fondo inicial</dt><dd>{sesion.fondoInicial}</dd></div>
            <div><dt>Abierta</dt><dd>{fechaHora(sesion.abiertaEn)} · {sesion.abiertaPor.nombre}</dd></div>
            <div><dt>Cerrada</dt><dd>{sesion.cerradaEn
              ? `${fechaHora(sesion.cerradaEn)} · ${sesion.cerradaPor?.nombre ?? '—'}` : 'Sin cerrar'}</dd></div>
            <div><dt>Monto declarado al cierre</dt><dd>{sesion.montoDeclarado ?? '—'}</dd></div>
          </dl>
          <Tabla titulo="Resumen por medio" filas={filasMedio} clave={fila => fila.medio}
            vacio="La sesión no tiene medios para resumir." columnas={[
              { titulo: 'Medio', contenido: fila => NOMBRES_MEDIOS[fila.medio] },
              { titulo: 'Fondo inicial', contenido: fila => fila.fondoInicial },
              { titulo: 'Ingresos', contenido: fila => fila.ingresos },
              { titulo: 'Egresos', contenido: fila => fila.egresos },
              { titulo: 'Esperado', contenido: fila => fila.esperado },
              { titulo: 'Movimientos', contenido: fila => String(fila.cantidad) },
              { titulo: 'Arqueo', contenido: fila => fila.arqueo ? <div className="detalle-fila">
                <strong>{fila.arqueo.montoDeclarado}</strong>
                <small>{fechaHora(fila.arqueo.registradoEn)} · {fila.arqueo.usuario.nombre}</small>
              </div> : <span className="etiqueta">Pendiente</span> },
              { titulo: 'Diferencia', contenido: fila => fila.arqueo?.diferencia ?? '—' },
              { titulo: 'Motivo', contenido: fila => fila.arqueo?.motivo ?? '—' },
            ]} />
          <h3 className="subtitulo-panel">Totales</h3>
          <dl className="configuracion-resumen" aria-label="Totales de la sesión">
            <div><dt>Fondo inicial</dt><dd>{datos.totales.fondoInicial}</dd></div>
            <div><dt>Ingresos</dt><dd>{datos.totales.ingresos}</dd></div>
            <div><dt>Egresos</dt><dd>{datos.totales.egresos}</dd></div>
            <div><dt>Esperado</dt><dd>{datos.totales.esperado}</dd></div>
          </dl>
        </div>
      </>}
    </PanelListado>
    {datos && <PanelListado titulo="Movimientos de la sesión" filtros={
      <div className="filtros">
        <select aria-label="Filtrar movimientos por tipo" value={filtros.tipo}
          onChange={evento => filtrar('tipo', evento.target.value)}>
          <option value="">Todos los tipos</option>
          {TIPOS_MOVIMIENTO_CAJA.map(tipo => <option key={tipo} value={tipo}>{NOMBRES_TIPOS_MOVIMIENTO[tipo]}</option>)}
        </select>
        <select aria-label="Filtrar movimientos por medio" value={filtros.medio}
          onChange={evento => filtrar('medio', evento.target.value)}>
          <option value="">Todos los medios</option>
          {MEDIOS_CAJA.map(medio => <option key={medio} value={medio}>{NOMBRES_MEDIOS[medio]}</option>)}
        </select>
        <select aria-label="Filtrar movimientos por origen" value={filtros.origen}
          onChange={evento => filtrar('origen', evento.target.value)}>
          <option value="">Todos los orígenes</option>
          {ORIGENES_MOVIMIENTO_CAJA.map(origen => <option key={origen} value={origen}>
            {NOMBRES_ORIGENES_MOVIMIENTO[origen]}
          </option>)}
        </select>
      </div>
    }>
      <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> Los movimientos vinculados a ventas o devoluciones son de solo lectura. Aquí solo se registran ingresos y egresos manuales con motivo.</p>
      <ErrorVisible mensaje={movimientos.error} reintentar={movimientos.recargar} />
      {movimientos.cargando && <Cargando />}
      {movimientos.datos && <>
        <Tabla titulo="Movimientos de la sesión" filas={movimientos.datos.movimientos} clave={fila => fila.id}
          vacio="No hay movimientos para los filtros indicados." columnas={[
            { titulo: 'Fecha', contenido: movimiento => fechaHora(movimiento.ocurridoEn) },
            { titulo: 'Tipo', contenido: movimiento => <span className={'etiqueta ' + (movimiento.tipo === 'ingreso' ? 'estado-activo' : '')}>
              {nombreTipoMovimiento(movimiento.tipo)}
            </span> },
            { titulo: 'Medio', contenido: movimiento => nombreMedio(movimiento.medio) },
            { titulo: 'Importe', contenido: movimiento => movimiento.importe },
            { titulo: 'Origen', contenido: movimiento => <div className="detalle-fila">
              <strong>{nombreOrigenMovimiento(movimiento.origen)}</strong>
              {movimiento.pagoId && <small>Pago #{movimiento.pagoId}</small>}
              {movimiento.reintegroId && <small>Reintegro #{movimiento.reintegroId}</small>}
            </div> },
            { titulo: 'Motivo', contenido: movimiento => movimiento.motivo ?? '—' },
            { titulo: 'Usuario', contenido: movimiento => <div className="detalle-fila">
              <strong>{movimiento.usuario.nombre}</strong><small>{movimiento.usuario.nombreUsuario}</small>
            </div> },
          ]} />
        <Paginacion {...movimientos.datos} cambiar={cambiarPagina} />
      </>}
    </PanelListado>}
    {datos && modal === 'movimiento' && <ModalMovimiento cajaId={caja.id} sesionId={sesionId}
      cerrar={() => cambiarModal(undefined)} guardado={movimiento => {
        cambiarModal(undefined);
        recargarDatos();
        avisar('Movimiento manual #' + movimiento.id + ' registrado.');
      }} />}
    {datos && modal === 'arqueo' && <ModalArqueo cajaId={caja.id} sesionId={sesionId} resumen={datos}
      cerrar={() => cambiarModal(undefined)} guardado={arqueo => {
        cambiarModal(undefined);
        recargarDatos();
        avisar(arqueo.diferencia === '0.00'
          ? 'Arqueo de ' + nombreMedio(arqueo.medio).toLowerCase() + ' registrado sin diferencia.'
          : 'Arqueo de ' + nombreMedio(arqueo.medio).toLowerCase() + ' registrado con diferencia ' + arqueo.diferencia + '.');
      }} />}
    {datos && modal === 'cierre' && <ModalCierre cajaId={caja.id} sesionId={sesionId} resumen={datos}
      cerrar={() => cambiarModal(undefined)} guardado={() => {
        cambiarModal(undefined);
        recargarDatos();
        avisar('Sesión cerrada.');
      }} />}
  </>;
}

function ModalMovimiento({ cajaId, sesionId, cerrar, guardado }: {
  cajaId: string; sesionId: string; cerrar: () => void; guardado: (movimiento: MovimientoCaja) => void;
}) {
  const [tipo, cambiarTipo] = useState<MovimientoCaja['tipo']>('ingreso');
  const [medio, cambiarMedio] = useState<MedioCaja>('efectivo');
  const [importe, cambiarImporte] = useState('');
  const [motivo, cambiarMotivo] = useState('');
  const [clave] = useState(() => claveIdempotencia('caja-movimiento'));
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      const movimiento = await solicitar<MovimientoCaja>('/cajas/' + cajaId + '/sesiones/' + sesionId + '/movimientos', {
        metodo: 'POST',
        datos: { tipo, medio, importe: importe.trim(), motivo: motivo.trim(), claveIdempotencia: clave },
      });
      guardado(movimiento);
    }, 'La sesión ya está cerrada o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo="Registrar movimiento manual" descripcion="Solo se admiten ingresos y egresos manuales con motivo."
    cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <div className="rejilla-campos">
        <Campo etiqueta="Tipo"><select value={tipo} onChange={evento => cambiarTipo(evento.target.value as MovimientoCaja['tipo'])}>
          {TIPOS_MOVIMIENTO_CAJA.map(opcion => <option key={opcion} value={opcion}>{NOMBRES_TIPOS_MOVIMIENTO[opcion]}</option>)}
        </select></Campo>
        <Campo etiqueta="Medio"><select value={medio} onChange={evento => cambiarMedio(evento.target.value as MedioCaja)}>
          {MEDIOS_CAJA.map(opcion => <option key={opcion} value={opcion}>{NOMBRES_MEDIOS[opcion]}</option>)}
        </select></Campo>
      </div>
      <Campo etiqueta="Importe" ayuda="Mayor que cero, hasta 2 decimales.">
        <input required inputMode="decimal" value={importe} onChange={evento => cambiarImporte(evento.target.value)} autoFocus />
      </Campo>
      <Campo etiqueta="Motivo" ayuda="Obligatorio, hasta 255 caracteres. Queda registrado en el movimiento y la auditoría.">
        <input required maxLength={255} value={motivo} onChange={evento => cambiarMotivo(evento.target.value)} />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Registrar movimiento" />
    </form>
  </Modal>;
}

function ModalArqueo({ cajaId, sesionId, resumen, cerrar, guardado }: {
  cajaId: string; sesionId: string; resumen: ResumenCaja; cerrar: () => void;
  guardado: (arqueo: ArqueoCaja) => void;
}) {
  const mediosDisponibles = MEDIOS_CAJA.filter(medio => !resumen.medios[medio].arqueo);
  const [medio, cambiarMedio] = useState<MedioCaja>(() => mediosDisponibles[0] ?? 'efectivo');
  const [montoDeclarado, cambiarMontoDeclarado] = useState('');
  const [motivo, cambiarMotivo] = useState('');
  const [clave] = useState(() => claveIdempotencia('caja-arqueo'));
  const mutacion = useMutacion();
  if (!mediosDisponibles.length) return null;
  const esperado = resumen.medios[medio].esperado;
  const esperadoCentavos = aCentavos(esperado);
  const declaradoCentavos = aCentavos(montoDeclarado);
  const diferencia = declaradoCentavos !== null && esperadoCentavos !== null
    ? declaradoCentavos - esperadoCentavos : null;
  const requiereMotivo = diferencia !== null && diferencia !== 0n;
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      const arqueo = await solicitar<ArqueoCaja>('/cajas/' + cajaId + '/sesiones/' + sesionId + '/arqueos', {
        metodo: 'POST',
        datos: {
          medio,
          montoDeclarado: montoDeclarado.trim(),
          ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
          claveIdempotencia: clave,
        },
      });
      guardado(arqueo);
    }, 'Ese medio ya tiene un arqueo registrado, la sesión está cerrada o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo="Registrar arqueo" descripcion="El arqueo queda asociado a un medio de la sesión abierta."
    cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <Campo etiqueta="Medio"><select value={medio} onChange={evento => cambiarMedio(evento.target.value as MedioCaja)}>
        {mediosDisponibles.map(opcion => <option key={opcion} value={opcion}>{NOMBRES_MEDIOS[opcion]}</option>)}
      </select></Campo>
      <Campo etiqueta="Monto declarado" ayuda="No negativo, hasta 2 decimales.">
        <input required inputMode="decimal" value={montoDeclarado}
          onChange={evento => cambiarMontoDeclarado(evento.target.value)} autoFocus />
      </Campo>
      <p className="ayuda-inline"><Info aria-hidden="true" /> Monto esperado: <strong>{esperado}</strong>.
        Diferencia: <strong>{diferencia === null ? '—' : formatearCentavos(diferencia)}</strong>.</p>
      <Campo etiqueta={requiereMotivo ? 'Motivo de la diferencia' : 'Motivo (opcional)'}
        ayuda={requiereMotivo ? 'Obligatorio porque el monto declarado difiere del esperado. Hasta 255 caracteres.'
          : 'Opcional cuando no hay diferencia. Hasta 255 caracteres.'}>
        <input required={requiereMotivo} maxLength={255} value={motivo} onChange={evento => cambiarMotivo(evento.target.value)} />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Registrar arqueo" />
    </form>
  </Modal>;
}

function ModalCierre({ cajaId, sesionId, resumen, cerrar, guardado }: {
  cajaId: string; sesionId: string; resumen: ResumenCaja; cerrar: () => void; guardado: () => void;
}) {
  const [montoDeclarado, cambiarMontoDeclarado] = useState('');
  const [clave] = useState(() => claveIdempotencia('caja-cierre'));
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      await solicitar<SesionCaja>('/cajas/' + cajaId + '/sesiones/' + sesionId + '/cierre', {
        metodo: 'POST',
        datos: { montoDeclarado: montoDeclarado.trim(), claveIdempotencia: clave },
      });
      guardado();
    }, 'La sesión ya fue cerrada o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo="Cerrar sesión" descripcion="El cierre es definitivo e irreversible."
    cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <p className="ayuda-inline"><Info aria-hidden="true" /> Total esperado de la sesión: <strong>{resumen.totales.esperado}</strong>.
        El cierre conserva el resumen, los movimientos y los arqueos, y no puede reabrirse.</p>
      <Campo etiqueta="Monto declarado al cierre" ayuda="No negativo, hasta 2 decimales.">
        <input required inputMode="decimal" value={montoDeclarado}
          onChange={evento => cambiarMontoDeclarado(evento.target.value)} autoFocus />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Cerrar sesión" peligro />
    </form>
  </Modal>;
}
