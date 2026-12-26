import { useCallback, useState } from 'react';
import { ClipboardList, Layers, ListTree, PackageSearch, Wrench } from 'lucide-react';
import { Boton, CabeceraPagina } from '@/componentes/controles';
import type { Contexto } from '@/servicios/api';
import { Ajustes } from './Ajustes';
import { Conteos } from './Conteos';
import { Existencias } from './Existencias';
import { Lotes } from './Lotes';
import { Movimientos } from './Movimientos';

type Pestana = 'existencias' | 'lotes' | 'movimientos' | 'ajustes' | 'conteos';

const pestanas: { id: Pestana; nombre: string; disponible: (contexto: Contexto) => boolean }[] = [
  { id: 'existencias', nombre: 'Existencias', disponible: contexto => contexto.capacidades.inventario },
  { id: 'lotes', nombre: 'Lotes', disponible: contexto => contexto.capacidades.inventario },
  { id: 'movimientos', nombre: 'Movimientos', disponible: contexto => contexto.capacidades.inventario },
  { id: 'ajustes', nombre: 'Ajustes', disponible: contexto => contexto.capacidades.inventarioAjustar },
  { id: 'conteos', nombre: 'Conteos iniciales', disponible: contexto => contexto.capacidades.inventarioAjustar },
];

export function Inventario({ contexto, avisar }: { contexto: Contexto; avisar: (mensaje: string) => void }) {
  const disponibles = pestanas.filter(pestana => pestana.disponible(contexto));
  const [pestana, cambiarPestana] = useState<Pestana>(() => disponibles[0]?.id ?? 'existencias');
  const [loteInicial, cambiarLoteInicial] = useState<string | null>(null);
  const activa = disponibles.find(opcion => opcion.id === pestana)?.id;
  const consumirLoteInicial = useCallback(() => cambiarLoteInicial(null), []);
  function porAjustar(loteId: string) {
    if (!contexto.capacidades.inventarioAjustar) return;
    cambiarLoteInicial(loteId);
    cambiarPestana('ajustes');
  }
  if (!activa) return <CabeceraPagina titulo="Inventario" descripcion="Tu perfil no tiene permisos para consultar ni ajustar inventario." />;
  return <>
    <CabeceraPagina titulo="Inventario" descripcion="Consultá existencias, lotes y movimientos por sucursal, y administrá mínimos, ajustes y conteos iniciales." />
    <nav className="pestanas pestanas-inventario" aria-label="Secciones de inventario">
      {disponibles.map(({ id, nombre }) => <Boton key={id} variante="discreto" aria-pressed={activa === id}
        onClick={() => cambiarPestana(id)}>
        {id === 'existencias' && <PackageSearch aria-hidden="true" />}
        {id === 'lotes' && <Layers aria-hidden="true" />}
        {id === 'movimientos' && <ListTree aria-hidden="true" />}
        {id === 'ajustes' && <Wrench aria-hidden="true" />}
        {id === 'conteos' && <ClipboardList aria-hidden="true" />}
        {nombre}
      </Boton>)}
    </nav>
    {activa === 'existencias' && <Existencias contexto={contexto} avisar={avisar} />}
    {activa === 'lotes' && <Lotes onAjustar={porAjustar} puedeAjustar={contexto.capacidades.inventarioAjustar} />}
    {activa === 'movimientos' && <Movimientos />}
    {activa === 'ajustes' && <Ajustes avisar={avisar} loteInicial={loteInicial} consumirLoteInicial={consumirLoteInicial} />}
    {activa === 'conteos' && <Conteos avisar={avisar} />}
  </>;
}
