---
scope: [knowledge/**, ROUTER.md]
---

# Regla 25 — Mantener el enrutamiento

Cierre obligatorio de cada tarea, en este orden:

1. Keywords nuevas → `manifest.json`, `index.md` y una línea en
   `CHANGELOG-knowledge.md`.
2. Módulo o bloque documentado → `README.md` del módulo, `Agent-base.md`,
   `Bloques/<bloque>.md`, `modulos/README.md`.
3. Lógica compartida (rol, ruta, estado, versión) → también la ficha del dueño.
4. Ítem nuevo en el sidebar → fila nueva en `modulos/README.md` y su carpeta
   con README + base + bloques.
5. Código contra doc → gana el código; se corrige la doc.
6. Más de 3 archivos o más de 1 sistema → plan en `plans/` antes de tocar código.
7. Doc vieja o router desactualizado → se propone, no se toca sin ok del usuario.
8. Sin evidencia, no se afirma que funciona.
