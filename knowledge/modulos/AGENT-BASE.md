---
scope: [knowledge/modulos/**]
---

# Contrato común — Módulos

Se aplica a todos los módulos del sidebar.

1. Un módulo = un ítem de `index.html:62-106` y una carpeta directa en
   `knowledge/modulos/<modulo>/`; un bloque = una sección con título dentro de
   esa pantalla y un `.md` en `Bloques/`.
2. La ruta directa es `<modulo>/README.md` → `Agent-base.md` →
   `Bloques/<bloque>.md`. No hay niveles de grupo (General, Contabilidad, ...).
3. El encabezado (`section-toolbar` o `hero`) no es un bloque. Sí lo son los
   paneles, tarjetas y secciones con título ubicados debajo. Los overlays se
   documentan como bloque del módulo al que pertenecen.
4. Todo bloque usa la plantilla de 9 apartados, aunque diga "Ninguno verificado".
5. Todo README de módulo lleva `Filosofía`, `Qué hace`, tabla de bloques con
   "Para qué sirve", `Estado actual` y `Próximas actualizaciones`.
6. Si una ficha nueva aún no está documentada, se marca `pendiente` y se
   pregunta: no se inventa comportamiento ni actualizaciones futuras.
7. Toda ficha lleva referencias `archivo:línea` verificadas contra el código.
8. Si el módulo es solo administrador, se indica en el README del módulo.
9. Toda sesión que toca el módulo aplica
   `knowledge/reglas/26-sincronizar-modulos.md`: ficha y bloque se actualizan
   antes de cerrar, con línea en el changelog.
10. Cambios en permisos, estado o navegación implican actualizar este índice y
    `knowledge/frontend/rules.md`.
