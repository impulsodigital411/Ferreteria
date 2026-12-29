import { useState, type FormEvent } from 'react';
import { ArrowLeft, Info, Plus, Search, Wallet } from 'lucide-react';
import {
  AccionesFormulario, Boton, Campo, Cargando, ErrorVisible, Estado, Modal, Paginacion, PanelListado, Tabla,
  fechaCorta,
} from '@/componentes/controles';
import { useConsulta, useListado, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Caja, type Contexto, type Pagina, type SesionCaja } from '@/servicios/api';
import { claveIdempotencia, fechaHora } from '@/utilidades/utilidades';

export function SesionesCaja({ contexto, avisar, cajaInicial, verSesion }: {
  contexto: Contexto; avisar: (mensaje: string) => void; cajaInicial?: Caja;
  verSesion: (caja: Caja, sesionId: string) => void;
}) {
  const [caja, elegirCaja] = useState<Caja | undefined>(cajaInicial);
  if (!caja) return <SelectorCaja verSesiones={elegirCaja} />;
  return <SesionesDeCaja key={caja.id} contexto={contexto} avisar={avisar} caja={caja}
    cambiarCaja={() => elegirCaja(undefined)} verSesion={verSesion} />;
}

function SelectorCaja({ verSesiones }: { verSesiones: (caja: Caja) => void }) {
  const lista = useListado('/cajas');
  const consulta = useConsulta<Pagina & { sucursalId: string; cajas: Caja[] }>(lista.ruta);
  return <PanelListado titulo="Elegí una caja" filtros={
    <div className="filtros">
      <label className="busqueda"><Search aria-hidden="true" />
        <input type="search" aria-label="Buscar cajas" placeholder="Buscar por código o nombre" value={lista.busqueda}
          onChange={evento => lista.buscar(evento.target.value)} />
      </label>
      <select aria-label="Filtrar por estado" value={lista.activo} onChange={evento => lista.filtrarActivo(evento.target.value)}>
        <option value="">Todos los estados</option><option value="true">Activas</option><option value="false">Inactivas</option>
      </select>
    </div>
  }>
    <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> Elegí una caja para abrir o consultar sus sesiones, movimientos, arqueos y cierres.</p>
    <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
    {consulta.cargando && <Cargando />}
    {consulta.datos && <>
      <Tabla titulo="Cajas disponibles para sesiones" filas={consulta.datos.cajas} clave={fila => fila.id}
        vacio="No hay cajas en la sucursal activa para los filtros indicados. Creá una desde la pestaña Cajas."
        columnas={[
          { titulo: 'Caja', contenido: caja => <div className="identidad-fila">
            <span className="avatar-fila" aria-hidden="true"><Wallet /></span>
            <div><strong>{caja.nombre}</strong><small>{caja.codigo}</small></div>
          </div> },
          { titulo: 'Estado', contenido: caja => <Estado activo={caja.activa} /> },
          { titulo: 'Alta', contenido: caja => fechaCorta(caja.creadaEn) },
          { titulo: 'Acciones', clase: 'celda-acciones', contenido: caja => <div className="acciones-fila">
            <Boton variante="secundario" aria-label={'Ver sesiones de ' + caja.nombre} onClick={() => verSesiones(caja)}>
              Ver sesiones
            </Boton>
          </div> },
        ]} />
      <Paginacion {...consulta.datos} cambiar={lista.cambiarPagina} />
    </>}
  </PanelListado>;
}

function SesionesDeCaja({ contexto, avisar, caja, cambiarCaja, verSesion }: {
  contexto: Contexto; avisar: (mensaje: string) => void; caja: Caja;
  cambiarCaja: () => void; verSesion: (caja: Caja, sesionId: string) => void;
}) {
  const [estado, cambiarEstado] = useState('');
  const [pagina, cambiarPagina] = useState(1);
  const [abriendo, cambiarAbriendo] = useState(false);
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '10' });
  if (estado) parametros.set('estado', estado);
  const consulta = useConsulta<Pagina & { sucursalId: string; cajaId: string; sesiones: SesionCaja[] }>(
    '/cajas/' + caja.id + '/sesiones?' + parametros,
  );
  const puedeAbrir = caja.activa && contexto.capacidades.cajaAbrir;
  return <>
    <PanelListado titulo={'Sesiones de ' + caja.nombre} filtros={
      <div className="acciones-caja">
        <select aria-label="Filtrar sesiones por estado" value={estado}
          onChange={evento => { cambiarEstado(evento.target.value); cambiarPagina(1); }}>
          <option value="">Todos los estados</option><option value="abierta">Abiertas</option><option value="cerrada">Cerradas</option>
        </select>
        <Boton onClick={cambiarCaja}><ArrowLeft aria-hidden="true" /> Cambiar caja</Boton>
        {puedeAbrir && <Boton variante="principal" onClick={() => cambiarAbriendo(true)}>
          <Plus aria-hidden="true" /> Abrir sesión
        </Boton>}
      </div>
    }>
      <p className="ayuda-inline nota-panel"><Info aria-hidden="true" />
        {caja.activa
          ? ' Cada caja admite una sola sesión abierta a la vez. Las sesiones cerradas se conservan para consulta.'
          : ' La caja está inactiva: no admite nuevas aperturas, pero conserva sus sesiones para consulta.'}
      </p>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo={'Sesiones de ' + caja.nombre} filas={consulta.datos.sesiones} clave={fila => fila.id}
          vacio="No hay sesiones para los filtros indicados." columnas={[
            { titulo: 'Sesión', contenido: sesion => <button className="enlace-fila" type="button"
              aria-label={'Ver sesión ' + sesion.id} onClick={() => verSesion(caja, sesion.id)}>#{sesion.id}</button> },
            { titulo: 'Estado', contenido: sesion => <span className={'etiqueta ' + (sesion.estado === 'abierta' ? 'estado-activo' : '')}>
              {sesion.estado === 'abierta' ? 'Abierta' : 'Cerrada'}
            </span> },
            { titulo: 'Fondo inicial', contenido: sesion => sesion.fondoInicial },
            { titulo: 'Abierta', contenido: sesion => <div className="detalle-fila">
              <span>{fechaHora(sesion.abiertaEn)}</span><small>{sesion.abiertaPor.nombre}</small>
            </div> },
            { titulo: 'Cerrada', contenido: sesion => sesion.cerradaEn ? <div className="detalle-fila">
              <span>{fechaHora(sesion.cerradaEn)}</span><small>{sesion.cerradaPor?.nombre ?? '—'}</small>
            </div> : '—' },
            { titulo: 'Monto declarado', contenido: sesion => sesion.montoDeclarado ?? '—' },
            { titulo: 'Acciones', clase: 'celda-acciones', contenido: sesion => <div className="acciones-fila">
              <Boton variante={sesion.estado === 'abierta' ? 'principal' : 'secundario'}
                aria-label={'Abrir detalle de sesión ' + sesion.id} onClick={() => verSesion(caja, sesion.id)}>
                {sesion.estado === 'abierta' ? 'Operar sesión' : 'Ver detalle'}
              </Boton>
            </div> },
          ]} />
        <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
      </>}
    </PanelListado>
    {abriendo && <AbrirSesion caja={caja} cerrar={() => cambiarAbriendo(false)} guardado={sesion => {
      cambiarAbriendo(false);
      avisar('Sesión abierta.');
      verSesion(caja, sesion.id);
    }} />}
  </>;
}

function AbrirSesion({ caja, cerrar, guardado }: {
  caja: Caja; cerrar: () => void; guardado: (sesion: SesionCaja) => void;
}) {
  const [fondoInicial, cambiarFondoInicial] = useState('');
  const [clave] = useState(() => claveIdempotencia('caja-apertura'));
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      const sesion = await solicitar<SesionCaja>('/cajas/' + caja.id + '/sesiones', {
        metodo: 'POST',
        datos: { fondoInicial: fondoInicial.trim(), claveIdempotencia: clave },
      });
      guardado(sesion);
    }, 'La caja ya tiene una sesión abierta, está inactiva o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo={'Abrir sesión en ' + caja.nombre} descripcion={'Caja ' + caja.codigo + ' · sucursal activa'}
    cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <p className="ayuda-inline"><Info aria-hidden="true" /> Solo puede existir una sesión abierta por caja. El fondo inicial se suma al efectivo esperado.</p>
      <Campo etiqueta="Fondo inicial" ayuda="No negativo, hasta 2 decimales. Podés ingresar 0.">
        <input required inputMode="decimal" value={fondoInicial} onChange={evento => cambiarFondoInicial(evento.target.value)} autoFocus />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Abrir sesión" />
    </form>
  </Modal>;
}
