import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './estilos.css';
import { Aplicacion } from './Aplicacion';

const contenedor = document.getElementById('raiz');
if (!contenedor) {
  throw new Error('No se encontró el contenedor raíz de la interfaz');
}

createRoot(contenedor).render(
  <StrictMode>
    <Aplicacion />
  </StrictMode>,
);
