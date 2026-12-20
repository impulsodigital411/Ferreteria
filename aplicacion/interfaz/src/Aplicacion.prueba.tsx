import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Aplicacion } from './Aplicacion';
import { Filtros, Paginacion } from './componentes/controles';
import { solicitar, ErrorApi } from './servicios/api';

afterEach(() => vi.unstubAllGlobals());

describe('interfaz administrativa', () => {
  it('ofrece el formulario de ingreso cuando no hay una sesión válida', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    render(<Aplicacion />);
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.getByLabelText('Usuario', { exact: true })).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveAttribute('type', 'text');
  });

  it('propaga búsqueda, filtros y navegación desde los controles', () => {
    const buscar = vi.fn();
    const filtrarActivo = vi.fn();
    const cambiar = vi.fn();
    render(<><Filtros etiqueta="Buscar usuarios" busqueda="" buscar={buscar} activo="" filtrarActivo={filtrarActivo} />
      <Paginacion pagina={1} limite={10} total={12} cambiar={cambiar} /></>);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar usuarios' }), { target: { value: 'Marina' } });
    fireEvent.change(screen.getByLabelText('Filtrar por estado'), { target: { value: 'true' } });
    expect(buscar).toHaveBeenCalledWith('Marina');
    expect(filtrarActivo).toHaveBeenCalledWith('true');
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(cambiar).toHaveBeenCalledWith(2);
  });

  it('incluye cookie y CSRF, y conserva el estado HTTP de un conflicto', async () => {
    const fetch = vi.fn(async () => new Response('{"codigo":"conflicto"}', { status: 409 }));
    vi.stubGlobal('fetch', fetch);
    await expect(solicitar('/configuraciones/general/clave', { metodo: 'PUT', datos: { version: '1', valor: true } }))
      .rejects.toMatchObject({ estado: 409 });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/v1/configuraciones/general/clave'), expect.objectContaining({
      credentials: 'include', method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Proteccion-CSRF': '1' },
    }));
    expect(new ErrorApi(503).message).toContain('indisponible');
  });
});
