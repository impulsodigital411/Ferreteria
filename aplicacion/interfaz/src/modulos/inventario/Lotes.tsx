import { useEffect, useState } from 'react';
import { Info, Search, Wrench } from 'lucide-react';
import { Boton, Cargando, ErrorVisible, Paginacion, PanelListado, Tabla } from '@/componentes/controles';
import { useConsulta } from '@/ganchos/operaciones';
import type { LoteInventario, Pagina } from '@/servicios/api';
import { fechaHora } from '@/utilidades/utilidades';

export function Lotes({ onAjustar, puedeAjustar }: { onAjustar: (loteId: string) => void; puedeAjustar: boolean }) {
  const [varianteId, cambiarVarianteId] = useState('');
  const [aplicado, aplicar] = useState('');
  const [pagina, cambiarPagina] = useState(1);
  useEffect(() => {
    const espera = window.setTimeout(() => { aplicar(varianteId.trim()); cambiarPagina(1); }, 220);
    return () => window.clearTimeout(espera);
  }, [varianteId]);
  const parametros = new URLSearchParams({ pagina: String(pagina), limite: '20' });
  if (aplicado) parametros.set('varianteId', aplicado);
  const consulta = useConsulta<Pagina & { sucursalId: string; lotes: LoteInventario[] }>('/inventario/lotes?' + parametros);
  const mostrarCostos = consulta.datos?.lotes.some(lote => lote.costoUnitarioBase !== undefined) ?? false;
  const columnas = [
    { titulo: 'Lote', contenido: (lote: LoteInventario) => <div className="detalle-fila"><strong>{lote.codigo}</strong><small>Lote #{lote.id} · Compra #{lote.compraId}</small></div> },
    { titulo: 'Variante', contenido: (lote: LoteInventario) => '#' + lote.varianteId + ' · escala ' + lote.escala },
    { titulo: 'Proveedor', contenido: (lote: LoteInventario) => lote.proveedor.nombre },
    { titulo: 'Recepción', contenido: (lote: LoteInventario) => fechaHora(lote.recibidaEn) },
    { titulo: 'Referencia', contenido: (lote: LoteInventario) => <div className="detalle-fila"><span>{lote.referenciaProveedor ?? '—'}</span><small>{lote.ubicacion ?? 'Sin ubicación'}</small></div> },
    { titulo: 'Cantidad inicial', contenido: (lote: LoteInventario) => lote.cantidadInicial },
    { titulo: 'Saldo', contenido: (lote: LoteInventario) => lote.saldo },
    ...(mostrarCostos ? [{ titulo: 'Costo unitario base', contenido: (lote: LoteInventario) => lote.costoUnitarioBase ?? '—' }] : []),
    ...(puedeAjustar ? [{ titulo: 'Acciones', clase: 'celda-acciones', contenido: (lote: LoteInventario) =>
      <Boton variante="discreto" title="Ajustar lote" aria-label={'Ajustar lote ' + lote.codigo} onClick={() => onAjustar(lote.id)}><Wrench /></Boton> }] : []),
  ];
  return <PanelListado titulo="Lotes de la sucursal activa" filtros={
    <div className="filtros">
      <label className="busqueda"><Search aria-hidden="true" />
        <input type="search" aria-label="Filtrar lotes por variante" inputMode="numeric" placeholder="ID de variante"
          value={varianteId} onChange={evento => cambiarVarianteId(evento.target.value.replace(/\D/g, ''))} />
      </label>
    </div>
  }>
    <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> Los lotes se identifican por variante; la búsqueda y descripción por nombre de producto quedará disponible al integrar la API de productos.</p>
    <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
    {consulta.cargando && <Cargando />}
    {consulta.datos && <>
      <Tabla titulo="Lotes" clave={fila => fila.id} filas={consulta.datos.lotes}
        vacio="No hay lotes en la sucursal activa para los filtros indicados." columnas={columnas} />
      <Paginacion {...consulta.datos} cambiar={cambiarPagina} />
    </>}
  </PanelListado>;
}
