---
scope: [aplicacion/interfaz/src/**, aplicacion/servidor/src/**]
---

# Frontend — reglas del dominio

- Identidad visual, componentes, responsive y stack: `knowledge/estetica/README.md`. Consultarlo antes de tocar estilos.
- La interfaz activa es React + TypeScript + Vite en `aplicacion/interfaz/src/`. El backend es Fastify en `aplicacion/servidor/src/`.
- La navegación se define en `aplicacion/interfaz/src/componentes/Navegacion.tsx` (`secciones`) y se renderiza por estado en `aplicacion/interfaz/src/Aplicacion.tsx`. No duplicar rutas ni menús.
- Los datos de sesión y permisos vienen de la API (`/api/v1/acceso/contexto`); la UI solo muestra acciones permitidas, pero el servidor siempre vuelve a validar.
- La versión visible en el sidebar se obtiene desde `/api/v1/salud` (campos `version` y `commit`). La fuente de versión es `VERSION` en la raíz; no escribir números fijos en la UI.
- Para cambios visuales: revisar móvil y escritorio, foco visible, etiquetas y área táctil mínima.
- Para verificar: compilar/pruebas del workspace correspondiente y revisar la pantalla afectada.

## Fuentes negativas

No usar como referencia la demo estática eliminada (`index.html`, `styles.css`, `app.js` en raíz) ni copias con nombre `V2`, `FIX` o `CORREGIDO`.
