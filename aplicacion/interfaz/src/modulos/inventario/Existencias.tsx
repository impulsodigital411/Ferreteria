import { useEffect, useState, type FormEvent } from 'react';
import { Info, Search, SlidersHorizontal } from 'lucide-react';
import {
  AccionesFormulario, Boton, Campo, Cargando, ErrorVisible, Modal, Paginacion, PanelListado, Tabla,
} from '@/componentes/controles';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Contexto, type Existencia, type Pagina } from '@/servicios/api';

const estados: Record<Existencia['estado'], string> = {
  agotado: 'Agotado', bajo_minimo: 'Bajo mínimo', normal: 'Normal',
};

export function Existencias({ contexto, avisar }: { contexto: Contexto; avisar: (mensaje: string) => void }) {
  const puedeAjustar = contexto.capacidades.inventarioAjustar;
  const puedeConsultarOtras = contexto.capacidades.inventarioOtrasSucursales;
  const [busqueda, cambiarBusqueda] = useState('');
  const [aplicada, aplicarBusqueda] = useState('');
  const [sucursalId, cambiarSucursal] = useState(contexto.sucursalActiva.id);
  const [pagina, cambiarPagina] = useState(1);
  const [editando, cambiarEditando] = useState<Existencia>();
  const sucursales = useConsulta<{ sucursales: { id: string; codigo: string; nombre: string }[] }>(
    puedeConsultarOtras ? '/sucursales/autorizadas' : null,
  );
  useEffect(() => {
    if (!puedeConsultarOtras && sucursalId !== contexto.sucursalActiva.id) {
      cambiarSucursal(contexto.sucursalActiva.id);
      cambiarPagina(1);
    }
  }, [puedeConsultarOtras, sucursalId, contexto.sucursalActiva.id]);
  useEffect(() => {
    const espera = window.setTimeout(() => { aplicarBusqueda(busqueda.trim()); cambiarPagina(1); }, 220);
    return () => window.clearTimeout(espera);
  }, [busqueda]);
  const parametros = new URLSearchParams({ sucursalId, pagina: String(pagina), limite: '20' });
  if (aplicada) parametros.set('busqueda', aplicada);
  const consulta = useConsulta<Pagina & { sucursalId: string; existencias: Existencia[] }>(
    '/inventario/existencias?' + parametros,
  );
  const esActiva = consulta.datos?.sucursalId === contexto.sucursalActiva.id;
  const nombreSucursal = sucursales.datos?.sucursales.find(sede => sede.id === sucursalId)?.nombre
    ?? (sucursalId === contexto.sucursalActiva.id ? contexto.sucursalActiva.nombre : 'Sucursal seleccionada');
  const columnas = [
    { titulo: 'Variante', contenido: (fila: Existencia) => <div className="detalle-fila">
      <strong>{fila.nombre}</strong><small>{fila.producto.nombre} · Código {fila.codigoInterno} · Variante #{fila.varianteId}</small>
    </div> },
    { titulo: 'Saldo', contenido: (fila: Existencia) => fila.saldo },
    { titulo: 'Mínimo', contenido: (fila: Existencia) => fila.minimo ?? 'Sin mínimo' },
    { titulo: 'Estado', contenido: (fila: Existencia) => <span className={'etiqueta estado-' + fila.estado}>{estados[fila.estado]}</span> },
    ...(puedeAjustar ? [{ titulo: 'Acciones', clase: 'celda-acciones', contenido: (fila: Existencia) => esActiva
      ? <Boton variante="discreto" title="Configurar mínimo" aria-label={'Editar mínimo de ' + fila.nombre}
        onClick={() => cambiarEditando(fila)}><SlidersHorizontal /></Boton>
      : <span className="ayuda-inline">Solo lectura</span> }] : []),
  ];
  return <>
    <PanelListado titulo="Existencias por sucursal" filtros={
      <div className="filtros">
        <label className="busqueda"><Search aria-hidden="true" />
          <input type="search" aria-label="Buscar existencias" placeholder="Producto, variante o código"
            value={busqueda} onChange={evento => cambiarBusqueda(evento.target.value)} />
        </label>
        {puedeConsultarOtras && <select aria-label="Sucursal a consultar" value={sucursalId} onChange={evento => { cambiarSucursal(evento.target.value); cambiarPagina(1); }}>
          {sucursales.datos?.sucursales.map(sede => <option key={sede.id} value={sede.id}>{sede.nombre} · {sede.codigo}</option>)}
          {!sucursales.datos?.sucursales.some(sede => sede.id === contexto.sucursalActiva.id) &&
            <option value={contexto.sucursalActiva.id}>{contexto.sucursalActiva.nombre}</option>}
        </select>}
      </div>
    }>
      <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> Consulta de {nombreSucursal}.
        {puedeConsultarOtras && ' Otras sucursales requieren asignación vigente y la configuración de consulta externa habilitada; la edición de mínimos se aplica solo a la sucursal activa.'}
        {!puedeAjustar && ' La consulta es de solo lectura según tus permisos.'}</p>
      {puedeConsultarOtras && <ErrorVisible mensaje={sucursales.error} reintentar={sucursales.recargar} />}
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <>
        <Tabla titulo="Existencias" clave={fila => fila.varianteId} filas={consulta.datos.existencias}
          vacio="No hay existencias que coincidan con los filtros." columnas={columnas} />
        <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
      </>}
    </PanelListado>
    {puedeAjustar && editando && <EditorMinimo existencia={editando} cerrar={() => cambiarEditando(undefined)} avisar={mensaje => {
      cambiarEditando(undefined);
      consulta.recargar();
      avisar(mensaje);
    }} />}
  </>;
}

function EditorMinimo({ existencia, cerrar, avisar }: {
  existencia: Existencia; cerrar: () => void; avisar: (mensaje: string) => void;
}) {
  const [minimo, cambiarMinimo] = useState(existencia.minimo ?? '');
  const mutacion = useMutacion();
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valor = minimo.trim();
    void mutacion.ejecutar(async () => {
      await solicitar('/inventario/existencias/' + existencia.varianteId + '/minimo', {
        metodo: 'PUT', datos: { minimo: valor === '' ? null : valor },
      });
      avisar(valor === '' ? 'Mínimo quitado.' : 'Mínimo actualizado.');
    }, 'La variante o el producto están inactivos, o la existencia cambió durante la edición.');
  }
  return <Modal titulo="Configurar mínimo" descripcion={existencia.nombre} cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <dl className="configuracion-resumen">
        <div><dt>Saldo actual</dt><dd>{existencia.saldo}</dd></div>
        <div><dt>Mínimo actual</dt><dd>{existencia.minimo ?? 'Sin mínimo'}</dd></div>
        <div><dt>Sucursal activa</dt><dd>{existencia.sucursalId}</dd></div>
      </dl>
      <Campo etiqueta="Saldo mínimo" ayuda="Acepta hasta 4 decimales no negativos. En unidades de conteo debe ser entero. Dejalo vacío para quitar el mínimo.">
        <input inputMode="decimal" value={minimo} onChange={evento => cambiarMinimo(evento.target.value)} autoFocus />
      </Campo>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Guardar mínimo" />
    </form>
  </Modal>;
}
