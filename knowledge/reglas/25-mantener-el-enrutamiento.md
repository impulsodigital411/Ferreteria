---
scope: [knowledge/**, documentacion/**]
---

# Regla 25 — Mantener el enrutamiento

Cierre obligatorio de cada tarea:

1. Keywords nuevas → `manifest.json`, `index.md` y una línea en `CHANGELOG-knowledge.md`.
2. Si se tocó un módulo de interfaz/servidor, actualizar la documentación viva correspondiente en `documentacion/sistema/` y, si aplica, `knowledge/`.
3. Lógica compartida (rol, ruta, estado, versión) → actualizar también la ficha dueña.
4. Código contra doc → gana el código; se corrige la doc.
5. Más de 3 archivos o más de 1 sistema → plan antes de tocar código.
6. Sin evidencia, no se afirma que funciona.
