import { useEffect, useRef, useState } from 'react';
import { mensajeError, solicitar } from '@/servicios/api';

const consultarRuta = <T,>(ruta: string, signal: AbortSignal) => solicitar<T>(ruta, { signal });

export function useConsulta<T>(ruta: string | null, consultar: (ruta: string, signal: AbortSignal) => Promise<T> = consultarRuta) {
  const [revision, cambiarRevision] = useState(0);
  const [estado, cambiarEstado] = useState<{ ruta: string; datos?: T; error?: string }>();
  useEffect(() => {
    if (!ruta) return;
    const control = new AbortController();
    consultar(ruta, control.signal).then(
      datos => { if (!control.signal.aborted) cambiarEstado({ ruta, datos }); },
      error => { if (!control.signal.aborted) cambiarEstado({ ruta, error: mensajeError(error) }); },
    );
    return () => control.abort();
  }, [ruta, revision, consultar]);
  const actual = estado?.ruta === ruta ? estado : undefined;
  return {
    datos: actual?.datos, error: actual?.error, cargando: ruta !== null && !actual,
    recargar: () => { cambiarEstado(undefined); cambiarRevision(valor => valor + 1); },
  };
}

export function useMutacion() {
  const bloqueo = useRef(false);
  const [ocupada, cambiarOcupada] = useState(false);
  const [error, cambiarError] = useState('');
  async function ejecutar(operacion: () => Promise<void>, conflicto?: string) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    cambiarOcupada(true);
    cambiarError('');
    try {
      await operacion();
    } catch (problema) {
      cambiarError(mensajeError(problema, conflicto));
    } finally {
      bloqueo.current = false;
      cambiarOcupada(false);
    }
  }
  return { ejecutar, ocupada, error, limpiarError: () => cambiarError('') };
}

export function useListado(ruta: string) {
  const [busqueda, cambiarBusqueda] = useState('');
  const [textoAplicado, aplicarTexto] = useState('');
  const [activo, cambiarActivo] = useState('');
  const [perfilId, cambiarPerfil] = useState('');
  const [pagina, cambiarPagina] = useState(1);
  useEffect(() => {
    const espera = window.setTimeout(() => aplicarTexto(busqueda.trim()), 220);
    return () => window.clearTimeout(espera);
  }, [busqueda]);
  const filtros = new URLSearchParams({ pagina: String(pagina), limite: '10' });
  if (textoAplicado) filtros.set('busqueda', textoAplicado);
  if (activo) filtros.set('activo', activo);
  if (perfilId) filtros.set('perfilId', perfilId);
  return {
    ruta: ruta + '?' + filtros,
    busqueda, activo, perfilId, pagina, cambiarPagina,
    buscar: (texto: string) => { cambiarBusqueda(texto); cambiarPagina(1); },
    filtrarActivo: (valor: string) => { cambiarActivo(valor); cambiarPagina(1); },
    filtrarPerfil: (id: string) => { cambiarPerfil(id); cambiarPagina(1); },
  };
}
