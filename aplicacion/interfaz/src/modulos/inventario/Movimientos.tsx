import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Cargando, ErrorVisible, Paginacion, PanelListado, Tabla } from '@/componentes/controles';
import { useConsulta } from '@/ganchos/operaciones';
import type { MovimientoInventario, Pagina } from '@/servicios/api';
import { fechaHora } from '@/utilidades/utilidades';

export function Movimientos() {
  const [filtros, cambiarFiltros] = useState({ varianteId: '', loteId: '', tipo: '' });
  const [aplicados, aplicar] = useState(filtros);
  const [pagina, cambiarPagina] = useState(1);
  useEffect(() => {
    const espera = window.setTimeout(() => { aplicar(filtros); cambiarPagina(1); }, 220);
    return () => window.clearTimeout(espera);
  }, [filtros]);
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '20' });
  if (aplicados.varianteId) parametros.set('varianteId', aplicados.varianteId);
  if (aplicados.loteId) parametros.set('loteId', aplicados.loteId);
  if (aplicados.tipo) parametros.set('tipo', aplicados.tipo);
  const consulta = useConsulta<Pagina & { sucursalId: string; movimientos: MovimientoInventario[] }>(
    '/inventario/movimientos?' + parametros,
  );
  return <PanelListado titulo="Movimientos de stock de la sucursal activa" filtros={
    <div className="filtros">
      <label className="busqueda"><Search aria-hidden="true" />
        <input type="search" aria-label="Filtrar movimientos por variante" inputMode="numeric" placeholder="ID de variante"
          value={filtros.varianteId} onChange={evento => cambiarFiltros(actual => ({ ...actual, varianteId: evento.target.value.replace(/\D/g, '') }))} />
      </label>
      <label className="busqueda"><Search aria-hidden="true" />
        <input type="search" aria-label="Filtrar movimientos por lote" inputMode="numeric" placeholder="ID de lote"
          value={filtros.loteId} onChange={evento => cambiarFiltros(actual => ({ ...actual, loteId: evento.target.value.replace(/\D/g, '') }))} />
      </label>
      <select aria-label="Filtrar movimientos por tipo" value={filtros.tipo}
        onChange={evento => cambiarFiltros(actual => ({ ...actual, tipo: evento.target.value }))}>
        <option value="">Todos los tipos</option><option value="entrada">Entrada</option><option value="ajuste">Ajuste</option>
      </select>
    </div>
  }>
    <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
    {consulta.cargando && <Cargando />}
    {consulta.datos && <>
      <Tabla titulo="Movimientos de stock" clave={fila => fila.id} filas={consulta.datos.movimientos}
        vacio="No hay movimientos que coincidan con los filtros." columnas={[
          { titulo: 'Fecha', contenido: fila => fechaHora(fila.ocurridoEn) },
          { titulo: 'Lote', contenido: fila => <div className="detalle-fila"><strong>{fila.loteCodigo}</strong><small>Lote #{fila.loteId} · Variante #{fila.varianteId}</small></div> },
          { titulo: 'Tipo', contenido: fila => <span className="etiqueta">{fila.tipo === 'entrada' ? 'Entrada' : 'Ajuste'}</span> },
          { titulo: 'Cantidad', contenido: fila => fila.cantidad },
          { titulo: 'Saldo anterior', contenido: fila => fila.saldoAnterior },
          { titulo: 'Saldo posterior', contenido: fila => fila.saldoPosterior },
          { titulo: 'Motivo', contenido: fila => fila.motivo ?? 'Recepción de mercadería' },
          { titulo: 'Usuario', contenido: fila => fila.usuario.nombre },
        ]} />
      <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
    </>}
  </PanelListado>;
}
