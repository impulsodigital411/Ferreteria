import { useState, type FormEvent } from 'react';
import { Building2, Globe2, SlidersHorizontal } from 'lucide-react';
import { AccionesFormulario, Boton, CabeceraPagina, Campo, Cargando, ErrorVisible } from '@/componentes/controles';
import { Tarjeta } from '@/componentes/ui/tarjeta';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import { ErrorApi, solicitar, type Contexto } from '@/servicios/api';

const clave = 'inventario.consulta_otras_sucursales';
type Valor = { valor: boolean | null; version: string; valorEfectivo: boolean; origen: 'sucursal' | 'general' | 'predeterminado' };
const origenes: Record<Valor['origen'], string> = { sucursal: 'Sucursal', general: 'General', predeterminado: 'Predeterminado' };

export function Configuraciones({ contexto, avisar }: { contexto: Contexto; avisar: (mensaje: string) => void }) {
  const [eleccion, elegir] = useState<'general' | 'sucursal'>('general');
  const { configuracionGeneral, configuracionSucursal } = contexto.capacidades;
  const general = configuracionGeneral && (eleccion === 'general' || !configuracionSucursal);
  const ruta = '/configuraciones/' + (general ? 'general' : 'sucursales/' + contexto.sucursalActiva.id) + '/' + clave;
  const consulta = useConsulta<Valor>(ruta);
  return <>
    <CabeceraPagina titulo="Configuración" descripcion={configuracionGeneral
      ? 'Administrá las opciones generales del negocio y las de la sucursal activa.'
      : 'Administrá las opciones de tu sucursal activa.'} />
    {configuracionGeneral && configuracionSucursal && <nav className="pestanas" aria-label="Ámbito de configuración">
      <Boton aria-pressed={general} variante="discreto" onClick={() => elegir('general')}><Globe2 /> General</Boton>
      <Boton aria-pressed={!general} variante="discreto" onClick={() => elegir('sucursal')}><Building2 /> Sucursal activa</Boton>
    </nav>}
    <Tarjeta className="panel-configuracion">
      <div className="configuracion-cabecera"><span className="avatar-fila"><SlidersHorizontal /></span><div>
        <h2>Consulta de stock de otras sucursales</h2><p>{general ? 'Configuración general' : contexto.sucursalActiva.nombre}</p>
      </div></div>
      <ErrorVisible mensaje={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando && <Cargando />}
      {consulta.datos && <EditorValor key={ruta + ':' + consulta.datos.version} ruta={ruta} valor={consulta.datos} general={general}
        actualizar={consulta.recargar} avisar={avisar} />}
    </Tarjeta>
  </>;
}

function EditorValor({ ruta, valor, general, actualizar, avisar }:
{ ruta: string; valor: Valor; general: boolean; actualizar: () => void; avisar: (mensaje: string) => void }) {
  const [seleccion, elegir] = useState(valor.valor === null ? '' : String(valor.valor));
  const [conflicto, cambiarConflicto] = useState(false);
  const mutacion = useMutacion();
  const igual = seleccion === (valor.valor === null ? '' : String(valor.valor));
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!seleccion || igual || conflicto) return;
    void mutacion.ejecutar(async () => {
      try {
        await solicitar(ruta, { metodo: 'PUT', datos: { valor: seleccion === 'true', version: valor.version } });
      } catch (error) {
        if (error instanceof ErrorApi && error.estado === 409) cambiarConflicto(true);
        throw error;
      }
      actualizar();
      avisar('Configuración guardada.');
    }, 'Otra operación cambió este valor. Recargá la configuración antes de volver a editarlo.');
  }
  return <form onSubmit={enviar} className="formulario configuracion-formulario">
    <dl className="configuracion-resumen">
      <div><dt>Valor efectivo</dt><dd>{valor.valorEfectivo ? 'Habilitada' : 'Deshabilitada'}</dd></div>
      <div><dt>Origen</dt><dd>{origenes[valor.origen]}</dd></div>
      <div><dt>Versión</dt><dd>{valor.version}</dd></div>
    </dl>
    <Campo etiqueta="Consulta de stock externo"
      ayuda={general ? 'Se aplica en las sucursales que usan el valor general.' : 'El valor de esta sucursal tiene prioridad sobre el general.'}>
      <select value={seleccion} onChange={e => elegir(e.target.value)} disabled={conflicto}>
        {valor.valor === null && <option value="">{general ? 'Usar valor predeterminado' : 'Heredar valor efectivo'}</option>}
        <option value="true">Habilitar</option><option value="false">Deshabilitar</option>
      </select>
    </Campo>
    <ErrorVisible mensaje={mutacion.error} reintentar={conflicto ? actualizar : undefined} />
    <AccionesFormulario ocupado={mutacion.ocupada} deshabilitar={!seleccion || igual || conflicto} />
  </form>;
}
