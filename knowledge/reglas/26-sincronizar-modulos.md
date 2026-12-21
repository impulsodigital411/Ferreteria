---
scope: [aplicacion/interfaz/src/**, aplicacion/servidor/src/**, documentacion/sistema/**, knowledge/**]
---

# Regla 26 — Sincronizar módulos en cada sesión

Se aplica cuando una sesión cambia, revisa o aprende algo de un módulo.

## Al abrir

1. Leer primero la documentación dueña del módulo en `documentacion/sistema/` y el código real.
2. Si el pedido no identifica el módulo/bloque, preguntar antes de recorrer todo.

## Al cerrar

1. Si cambió comportamiento, permisos, rutas o datos: actualizar la doc del sistema correspondiente.
2. Si cambió la interfaz: actualizar la referencia visual en `knowledge/estetica/` o `knowledge/frontend/rules.md` cuando corresponda.
3. Si cambió navegación/acceso/versión: revisar `Aplicacion.tsx`, `Navegacion.tsx`, rutas de servidor y docs relacionadas.
4. No dejar referencias a archivos inexistentes (`index.html`/`app.js` de la demo anterior).
5. Registrar cambios de enrutamiento/conocimiento en `knowledge/CHANGELOG-knowledge.md`.
