import { useEffect, useState, type FormEvent } from 'react';
import { Info, Plus, Trash2, Wrench } from 'lucide-react';
import {
  AccionesFormulario, Boton, Campo, ErrorVisible, Modal, PanelListado, Tabla,
} from '@/componentes/controles';
import { useMutacion } from '@/ganchos/operaciones';
import { solicitar, type AjusteInventario } from '@/servicios/api';
import { claveIdempotencia, fechaHora } from '@/utilidades/utilidades';

type LineaAjuste = { id: string; loteId: string; cantidad: string };

function nuevaLinea(loteId = ''): LineaAjuste {
  return { id: claveIdempotencia('detalle'), loteId, cantidad: '' };
}

export function Ajustes({ avisar, loteInicial, consumirLoteInicial }: {
  avisar: (mensaje: string) => void; loteInicial: string | null; consumirLoteInicial: () => void;
}) {
  const [formulario, cambiarFormulario] = useState<{ clave: string; lineas: LineaAjuste[] }>();
  const [ultimo, cambiarUltimo] = useState<AjusteInventario>();
  useEffect(() => {
    if (!loteInicial) return;
    cambiarFormulario({ clave: claveIdempotencia('ajuste'), lineas: [nuevaLinea(loteInicial)] });
    consumirLoteInicial();
  }, [loteInicial, consumirLoteInicial]);
  return <>
    <PanelListado titulo="Ajustes trazables de inventario" filtros={
      <Boton variante="principal" onClick={() => cambiarFormulario({ clave: claveIdempotencia('ajuste'), lineas: [nuevaLinea()] })}>
        <Plus aria-hidden="true" /> Nuevo ajuste
      </Boton>
    }>
      <p className="ayuda-inline nota-panel"><Info aria-hidden="true" /> Cada ajuste requiere motivo y líneas por lote. El saldo de un lote no puede quedar negativo y toda modificación genera movimientos trazables. Las cantidades admiten hasta 4 decimales; en unidades de conteo deben ser enteras.</p>
      {ultimo && <section className="resultado-ajuste">
        <h3>Ajuste registrado: {ultimo.motivo}</h3>
        <Tabla titulo="Movimientos del ajuste" clave={fila => fila.id} filas={ultimo.movimientos}
          vacio="El ajuste no generó movimientos." columnas={[
            { titulo: 'Fecha', contenido: fila => fechaHora(fila.ocurridoEn) },
            { titulo: 'Lote', contenido: fila => <div className="detalle-fila"><strong>{fila.loteCodigo}</strong><small>Variante #{fila.varianteId}</small></div> },
            { titulo: 'Cantidad', contenido: fila => fila.cantidad },
            { titulo: 'Saldo anterior', contenido: fila => fila.saldoAnterior },
            { titulo: 'Saldo posterior', contenido: fila => fila.saldoPosterior },
            { titulo: 'Motivo', contenido: fila => fila.motivo ?? '—' },
            { titulo: 'Usuario', contenido: fila => fila.usuario.nombre },
          ]} />
      </section>}
      {!ultimo && <p className="aviso-informativo">Usá “Nuevo ajuste” o elegí un lote desde la pestaña Lotes para registrar un ajuste.</p>}
    </PanelListado>
    {formulario && <FormularioAjuste claveInicial={formulario.clave} lineasIniciales={formulario.lineas}
      cerrar={() => cambiarFormulario(undefined)} guardado={ajuste => {
        cambiarFormulario(undefined);
        cambiarUltimo(ajuste);
        avisar('Ajuste de inventario registrado.');
      }} />}
  </>;
}

function FormularioAjuste({ claveInicial, lineasIniciales, cerrar, guardado }: {
  claveInicial: string; lineasIniciales: LineaAjuste[]; cerrar: () => void; guardado: (ajuste: AjusteInventario) => void;
}) {
  const [motivo, cambiarMotivo] = useState('');
  const [lineas, cambiarLineas] = useState(lineasIniciales);
  const mutacion = useMutacion();
  function actualizar(id: string, campo: 'loteId' | 'cantidad', valor: string) {
    cambiarLineas(actuales => actuales.map(linea => linea.id === id ? { ...linea, [campo]: valor } : linea));
  }
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void mutacion.ejecutar(async () => {
      const ajuste = await solicitar<AjusteInventario>('/inventario/ajustes', {
        metodo: 'POST',
        datos: {
          motivo: motivo.trim(),
          claveIdempotencia: claveInicial,
          detalles: lineas.map(linea => ({ loteId: linea.loteId.trim(), cantidad: linea.cantidad.trim() })),
        },
      });
      guardado(ajuste);
    }, 'Algún lote no pertenece a la sucursal activa, el saldo resultante sería negativo o la clave de idempotencia ya se usó con otros datos.');
  }
  return <Modal titulo="Nuevo ajuste de inventario" descripcion="Sucursal activa" ancho cerrar={cerrar} ocupado={mutacion.ocupada}>
    <form className="modal-cuerpo formulario" onSubmit={enviar}>
      <Campo etiqueta="Motivo" ayuda="Obligatorio, hasta 255 caracteres. Queda registrado en los movimientos y la auditoría.">
        <input required maxLength={255} value={motivo} onChange={evento => cambiarMotivo(evento.target.value)} autoFocus />
      </Campo>
      <div className="grupo-lineas">
        {lineas.map((linea, indice) => <fieldset className="linea-formulario" key={linea.id}>
          <legend>Detalle {indice + 1}</legend>
          <div className="linea-cabecera">
            <span className="ayuda-inline">Cantidad firmada distinta de cero: positiva suma y negativa resta.</span>
            {lineas.length > 1 && <Boton variante="discreto" aria-label={'Quitar detalle ' + (indice + 1)}
              onClick={() => cambiarLineas(actuales => actuales.filter(actual => actual.id !== linea.id))}><Trash2 /></Boton>}
          </div>
          <div className="rejilla-campos">
            <Campo etiqueta="Lote ID"><input required inputMode="numeric" pattern="[0-9]+" value={linea.loteId}
              onChange={evento => actualizar(linea.id, 'loteId', evento.target.value.replace(/\D/g, ''))} /></Campo>
            <Campo etiqueta="Cantidad"><input required inputMode="decimal" value={linea.cantidad}
              onChange={evento => actualizar(linea.id, 'cantidad', evento.target.value)} /></Campo>
          </div>
        </fieldset>)}
      </div>
      <div><Boton onClick={() => cambiarLineas(actuales => [...actuales, nuevaLinea()])}><Plus /> Agregar lote</Boton></div>
      <ErrorVisible mensaje={mutacion.error} />
      <AccionesFormulario cancelar={cerrar} ocupado={mutacion.ocupada} texto="Registrar ajuste" />
    </form>
  </Modal>;
}
