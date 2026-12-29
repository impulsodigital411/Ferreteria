import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type {
  ArqueoCaja, Caja, Contexto, MedioCaja, MovimientoCaja, ResumenCaja, SesionCaja,
} from '@/servicios/api';
import { Cajas } from './Cajas';

const caja: Caja = {
  id: '10', sucursalId: '1', codigo: 'PRINCIPAL', nombre: 'Caja Principal', activa: true,
  creadaEn: '2026-12-29T10:00:00.000Z',
};

const usuario = { id: '1', nombre: 'Admin Prueba', nombreUsuario: 'admin' };

const contextoBase: Contexto = {
  usuario: { id: '1', nombre: 'Admin Prueba', nombreUsuario: 'admin' },
  perfil: { id: '1', codigo: 'administrador', nombre: 'Administrador' },
  sucursalActiva: { id: '1', codigo: 'CENTRO', nombre: 'Centro' },
  capacidades: {
    usuarios: true, perfiles: true, permisos: true, sucursales: true, sucursalActiva: true, asignaciones: true,
    configuracionGeneral: true, configuracionSucursal: true, proveedores: true, compras: true,
    comprasRegistrar: true, comprasAdjuntos: true, inventario: true, inventarioAjustar: true,
    inventarioOtrasSucursales: true, cajas: true, cajasAdministrar: true, cajaAbrir: true,
    cajaRegistrarMovimiento: true, cajaCerrar: true,
  },
};

const contextoLectura: Contexto = {
  ...contextoBase,
  capacidades: {
    ...contextoBase.capacidades, cajasAdministrar: false, cajaAbrir: false, cajaRegistrarMovimiento: false, cajaCerrar: false,
  },
};

function respuesta(datos: unknown, estado = 200) {
  return new Response(JSON.stringify(datos), { status: estado, headers: { 'Content-Type': 'application/json' } });
}

function cuerpoSolicitud(init?: RequestInit) {
  return JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
}

function simularFetch(manejador: (url: URL, init?: RequestInit) => Response | Promise<Response>) {
  const fetch = vi.fn(async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(entrada), 'http://localhost');
    return manejador(url, init);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const listadoCajas = { sucursalId: '1', cajas: [caja], pagina: 1, limite: 10, total: 1 };

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() { this.setAttribute('open', ''); },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value() { this.removeAttribute('open'); },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('módulo administrativo de cajas', () => {
  it('oculta la administración sin capacidad y conserva el acceso a las sesiones de lectura', async () => {
    simularFetch(url => {
      if (url.pathname === '/api/v1/cajas') return respuesta(listadoCajas);
      throw new Error('Solicitud inesperada: ' + url.pathname);
    });
    render(<Cajas contexto={contextoLectura} avisar={vi.fn()} />);
    expect(await screen.findByText('Caja Principal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver sesiones de Caja Principal' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nueva caja' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar caja Caja Principal' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Desactivar caja Caja Principal' })).not.toBeInTheDocument();
  });

  it('explica el conflicto al desactivar una caja con sesión abierta y permite reactivar otra', async () => {
    const avisar = vi.fn();
    let cajas: Caja[] = [caja, { ...caja, id: '11', codigo: 'AUXILIAR', nombre: 'Caja Auxiliar', activa: false }];
    const cambios: Record<string, unknown>[] = [];
    simularFetch((url, init) => {
      const metodo = init?.method ?? 'GET';
      if (url.pathname === '/api/v1/cajas' && metodo === 'GET') {
        return respuesta({ ...listadoCajas, cajas, total: cajas.length });
      }
      if (url.pathname === '/api/v1/cajas/10' && metodo === 'DELETE') {
        return respuesta({ codigo: 'conflicto', mensaje: 'La caja tiene una sesión abierta.' }, 409);
      }
      if (url.pathname === '/api/v1/cajas/11' && metodo === 'PATCH') {
        const datos = cuerpoSolicitud(init);
        cambios.push(datos);
        cajas = cajas.map(item => item.id === '11' ? { ...item, ...datos } as Caja : item);
        return respuesta(cajas[1]);
      }
      throw new Error('Solicitud inesperada: ' + metodo + ' ' + url.pathname);
    });
    render(<Cajas contexto={contextoBase} avisar={avisar} />);
    expect(await screen.findByText('Caja Auxiliar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar caja Caja Principal' }));
    let dialogo = await screen.findByRole('dialog', { name: 'Desactivar caja' });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Desactivar' }));
    expect(await within(dialogo).findByText('La caja tiene una sesión abierta y no se puede desactivar.'))
      .toBeInTheDocument();
    expect(avisar).not.toHaveBeenCalled();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Desactivar caja' })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Reactivar caja Caja Auxiliar' }));
    dialogo = await screen.findByRole('dialog', { name: 'Reactivar caja' });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Reactivar' }));
    await waitFor(() => expect(avisar).toHaveBeenCalledWith('Caja reactivada.'));
    expect(cambios).toEqual([{ activa: true }]);
    expect(await screen.findByRole('button', { name: 'Desactivar caja Caja Auxiliar' })).toBeInTheDocument();
  });

  it('reintenta el alta de una caja tras un error conservando los datos ingresados', async () => {
    let intentosAlta = 0;
    const altaCuerpos: Record<string, unknown>[] = [];
    simularFetch((url, init) => {
      if (url.pathname === '/api/v1/cajas' && (!init?.method || init.method === 'GET')) return respuesta(listadoCajas);
      if (url.pathname === '/api/v1/cajas' && init?.method === 'POST') {
        intentosAlta += 1;
        altaCuerpos.push(cuerpoSolicitud(init));
        if (intentosAlta === 1) return respuesta({ codigo: 'error' }, 503);
        return respuesta({ ...caja, id: '11', nombre: 'Caja Nueva', codigo: 'NUEVA' }, 201);
      }
      throw new Error('Solicitud inesperada: ' + url.pathname);
    });
    const avisar = vi.fn();
    render(<Cajas contexto={contextoBase} avisar={avisar} />);
    expect(await screen.findByText('Caja Principal')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nueva caja' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Nueva caja' });
    fireEvent.change(within(dialogo).getByLabelText('Nombre de la caja'), { target: { value: 'Caja Nueva' } });
    fireEvent.change(within(dialogo).getByLabelText('Código'), { target: { value: 'nueva' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear caja' }));
    expect(await within(dialogo).findByText(/temporalmente indisponible/i)).toBeInTheDocument();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear caja' }));
    await waitFor(() => expect(avisar).toHaveBeenCalledWith('Caja creada.'));
    expect(intentosAlta).toBe(2);
    expect(altaCuerpos[0]).toEqual({ codigo: 'nueva', nombre: 'Caja Nueva' });
    expect(altaCuerpos[1]).toEqual(altaCuerpos[0]);
    expect(screen.queryByRole('dialog', { name: 'Nueva caja' })).not.toBeInTheDocument();
  });

  it('abre una sesión y registra movimiento, arqueo con diferencia justificada y cierre manual', async () => {
    const avisar = vi.fn();
    let sesion: SesionCaja = {
      id: '20', cajaId: '10', caja: { id: '10', codigo: 'PRINCIPAL', nombre: 'Caja Principal' }, sucursalId: '1',
      estado: 'abierta', fondoInicial: '100.00', abiertaEn: '2026-12-29T12:00:00.000Z', abiertaPor: usuario,
      cerradaEn: null, cerradaPor: null, montoDeclarado: null,
    };
    const movimientos: MovimientoCaja[] = [];
    const arqueos: Partial<Record<MedioCaja, ArqueoCaja>> = {};
    const cuerpos: Record<string, Record<string, unknown>> = {};
    function formatear(centavos: number) {
      const signo = centavos < 0 ? '-' : '';
      const absoluto = Math.abs(centavos);
      return signo + Math.floor(absoluto / 100) + '.' + String(absoluto % 100).padStart(2, '0');
    }
    function resumenActual(): ResumenCaja {
      const ingresos = movimientos.filter(movimiento => movimiento.tipo === 'ingreso')
        .reduce((total, movimiento) => total + Math.round(Number(movimiento.importe) * 100), 0);
      const egresos = movimientos.filter(movimiento => movimiento.tipo === 'egreso')
        .reduce((total, movimiento) => total + Math.round(Number(movimiento.importe) * 100), 0);
      const esperado = 10000 + ingresos - egresos;
      const base = { fondoInicial: '100.00', ingresos: formatear(ingresos), egresos: formatear(egresos),
        esperado: formatear(esperado), cantidad: movimientos.length, arqueo: arqueos.efectivo ?? null };
      const vacio = { fondoInicial: '0.00', ingresos: '0.00', egresos: '0.00', esperado: '0.00', cantidad: 0, arqueo: null };
      return {
        sesion,
        medios: {
          efectivo: base,
          transferencia: { ...vacio, arqueo: arqueos.transferencia ?? null },
          tarjeta: { ...vacio, arqueo: arqueos.tarjeta ?? null },
        },
        totales: { fondoInicial: '100.00', ingresos: formatear(ingresos), egresos: formatear(egresos), esperado: formatear(esperado) },
      };
    }
    simularFetch((url, init) => {
      const metodo = init?.method ?? 'GET';
      if (url.pathname === '/api/v1/cajas' && metodo === 'GET') return respuesta(listadoCajas);
      if (url.pathname === '/api/v1/cajas/10/sesiones' && metodo === 'GET') {
        return respuesta({ sucursalId: '1', cajaId: '10', sesiones: [], pagina: 1, limite: 10, total: 0 });
      }
      if (url.pathname === '/api/v1/cajas/10/sesiones' && metodo === 'POST') {
        cuerpos.apertura = cuerpoSolicitud(init);
        return respuesta(sesion, 201);
      }
      if (url.pathname === '/api/v1/cajas/10/sesiones/20/resumen' && metodo === 'GET') {
        return respuesta(resumenActual());
      }
      if (url.pathname === '/api/v1/cajas/10/sesiones/20/movimientos' && metodo === 'GET') {
        return respuesta({ sucursalId: '1', cajaId: '10', sesionCajaId: '20', movimientos: [...movimientos].reverse(),
          pagina: 1, limite: 10, total: movimientos.length });
      }
      if (url.pathname === '/api/v1/cajas/10/sesiones/20/movimientos' && metodo === 'POST') {
        const datos = cuerpoSolicitud(init);
        cuerpos.movimiento = datos;
        const movimiento: MovimientoCaja = {
          id: '30', sesionCajaId: '20', tipo: datos.tipo as MovimientoCaja['tipo'],
          medio: datos.medio as MedioCaja, importe: String(datos.importe), origen: 'manual',
          motivo: String(datos.motivo), pagoId: null, reintegroId: null,
          ocurridoEn: '2026-12-29T12:05:00.000Z', usuario,
        };
        movimientos.push(movimiento);
        return respuesta(movimiento, 201);
      }
      if (url.pathname === '/api/v1/cajas/10/sesiones/20/arqueos' && metodo === 'POST') {
        const datos = cuerpoSolicitud(init);
        cuerpos.arqueo = datos;
        const medio = datos.medio as MedioCaja;
        const resumen = resumenActual();
        const esperado = resumen.medios[medio].esperado;
        const diferencia = Math.round(Number(datos.montoDeclarado) * 100) - Math.round(Number(esperado) * 100);
        const arqueo: ArqueoCaja = {
          id: '40', sesionCajaId: '20', medio, montoEsperado: esperado,
          montoDeclarado: String(datos.montoDeclarado), diferencia: formatear(diferencia),
          motivo: datos.motivo === undefined ? null : String(datos.motivo),
          registradoEn: '2026-12-29T12:10:00.000Z', usuario,
        };
        arqueos[medio] = arqueo;
        return respuesta(arqueo, 201);
      }
      if (url.pathname === '/api/v1/cajas/10/sesiones/20/cierre' && metodo === 'POST') {
        const datos = cuerpoSolicitud(init);
        cuerpos.cierre = datos;
        sesion = {
          ...sesion, estado: 'cerrada', cerradaEn: '2026-12-29T12:15:00.000Z', cerradaPor: usuario,
          montoDeclarado: String(datos.montoDeclarado),
        };
        return respuesta(sesion);
      }
      throw new Error('Solicitud inesperada: ' + metodo + ' ' + url.pathname + url.search);
    });

    render(<Cajas contexto={contextoBase} avisar={avisar} />);
    expect(await screen.findByText('Caja Principal')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver sesiones de Caja Principal' }));
    expect(await screen.findByRole('heading', { name: 'Sesiones de Caja Principal' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir sesión' }));
    let dialogo = await screen.findByRole('dialog', { name: 'Abrir sesión en Caja Principal' });
    fireEvent.change(within(dialogo).getByLabelText('Fondo inicial'), { target: { value: '100' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Abrir sesión' }));
    expect(await screen.findByRole('heading', { name: 'Resumen de la sesión #20' })).toBeInTheDocument();
    expect(cuerpos.apertura).toMatchObject({ fondoInicial: '100' });
    expect(String(cuerpos.apertura.claveIdempotencia)).toMatch(/^caja-apertura-/);

    fireEvent.click(await screen.findByRole('button', { name: 'Registrar movimiento' }));
    dialogo = await screen.findByRole('dialog', { name: 'Registrar movimiento manual' });
    fireEvent.change(within(dialogo).getByLabelText('Tipo'), { target: { value: 'ingreso' } });
    fireEvent.change(within(dialogo).getByLabelText('Medio'), { target: { value: 'efectivo' } });
    fireEvent.change(within(dialogo).getByLabelText('Importe'), { target: { value: '50.00' } });
    fireEvent.change(within(dialogo).getByLabelText('Motivo'), { target: { value: 'Reposición de cambio' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Registrar movimiento' }));
    await waitFor(() => expect(avisar).toHaveBeenCalledWith('Movimiento manual #30 registrado.'));
    expect(cuerpos.movimiento).toMatchObject({ tipo: 'ingreso', medio: 'efectivo', importe: '50.00', motivo: 'Reposición de cambio' });
    expect(String(cuerpos.movimiento.claveIdempotencia)).toMatch(/^caja-movimiento-/);
    expect(await screen.findByText('Reposición de cambio')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar arqueo' }));
    dialogo = await screen.findByRole('dialog', { name: 'Registrar arqueo' });
    fireEvent.change(within(dialogo).getByLabelText('Monto declarado'), { target: { value: '140.00' } });
    expect(within(dialogo).getByText('-10.00')).toBeInTheDocument();
    expect(within(dialogo).getByLabelText('Motivo de la diferencia')).toBeRequired();
    fireEvent.change(within(dialogo).getByLabelText('Motivo de la diferencia'), { target: { value: 'Faltante de caja' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Registrar arqueo' }));
    await waitFor(() => expect(avisar).toHaveBeenCalledWith('Arqueo de efectivo registrado con diferencia -10.00.'));
    expect(cuerpos.arqueo).toMatchObject({ medio: 'efectivo', montoDeclarado: '140.00', motivo: 'Faltante de caja' });
    expect(String(cuerpos.arqueo.claveIdempotencia)).toMatch(/^caja-arqueo-/);
    expect(await screen.findByText('Faltante de caja')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    dialogo = await screen.findByRole('dialog', { name: 'Cerrar sesión' });
    fireEvent.change(within(dialogo).getByLabelText('Monto declarado al cierre'), { target: { value: '140.00' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cerrar sesión' }));
    await waitFor(() => expect(avisar).toHaveBeenCalledWith('Sesión cerrada.'));
    expect(cuerpos.cierre).toMatchObject({ montoDeclarado: '140.00' });
    expect(String(cuerpos.cierre.claveIdempotencia)).toMatch(/^caja-cierre-/);
    expect(await screen.findByText(/La sesión está cerrada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar movimiento' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar arqueo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument();
  });
});
