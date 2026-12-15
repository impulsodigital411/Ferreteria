import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Aplicacion } from './Aplicacion';

describe('Aplicacion', () => {
  it('muestra la pantalla inicial de la base técnica', () => {
    render(<Aplicacion />);
    expect(screen.getByRole('heading', { name: /interfaz inicial del sistema/i })).toBeInTheDocument();
    expect(screen.getByText(/base técnica local/i)).toBeInTheDocument();
  });
});
