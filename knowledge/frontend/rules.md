---
scope: [index.html, styles.css, app.js]
---

# Frontend — reglas del dominio

- Identidad visual, componentes, responsive y stack objetivo:
  `knowledge/estetica/README.md`. Consultarlo antes de tocar estilos.
- Todo corre en el navegador. Los datos viven en `localStorage` bajo
  `STORAGE_KEY = "impulso_ferreteria_demo_v06"` (`app.js:4`). No hay backend por
  pantalla: `state` se guarda con `save()` (`app.js:66`, `app.js:99`).
- La navegación se resuelve con `data-section` (`index.html:62-106`) y
  `showSection()` (`app.js:144`). No hay array JS de navegación.
- Cada sección del HTML tiene un `render*` en `app.js` y se refresca desde
  `renderAll()` (`app.js:648`). Si se agrega una sección, hay que sumarla a
  `renderAll()` y al `modulos/README.md` en la misma tarea.
- Los perfiles se aplican con `applyRole()` (`app.js:136`) y las clases
  `admin-only` / `seller-access` del HTML.
- Los modales y el lector de huella son overlays; `openModal` está en
  `app.js:633`. El foco se restaura con las funciones de `app.js:78-84`.
- La versión de la UI se lee desde `/VERSION` (archivo `VERSION` en la raíz).
  No se escribe un número fijo en el HTML.
- Para verificar un cambio: abrir la URL pública y comprobar la pantalla; o
  `node --check app.js` para sintaxis. No hace falta reiniciar el servidor PHP.

## Fuentes negativas

`index.html` viejo en backups, `logs/`, historial de git y cualquier copia con
nombre `V2`, `FIX` o `CORREGIDO`.
