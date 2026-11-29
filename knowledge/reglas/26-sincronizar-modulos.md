---
scope: [knowledge/modulos/**, index.html, app.js]
---

# Regla 26 — Sincronizar módulos en cada sesión

Se aplica siempre que una sesión cambie, revise o aprenda algo de un módulo.
La ficha es parte del cambio: no se deja para después.

## Al abrir la sesión

1. Si el pedido nombra un módulo, leer primero su `README.md` y solo el
   `Bloques/<bloque>.md` afectado.
2. Si el pedido dice "cambiar algo de ventas" sin bloque, preguntar qué bloque;
   no recorrer los 11 módulos.
3. `git diff --name-only` sobre `index.html` y `app.js` indica qué módulos se
   tocaron en la sesión anterior; si hay cambios sin ficha, corregirlos antes de
   seguir.

## Al cerrar la sesión

1. ¿Cambió `index.html` o `app.js` de un módulo? → actualizar en la misma
   tarea:
   - `<modulo>/README.md`: `Estado actual` con lo que hoy hace el código y
     `archivo:línea` verificado.
   - `Bloques/<bloque>.md`: handlers, reglas, criterios de aceptación y
     archivos con línea. Si el bloque nuevo no existe, crearlo con la plantilla
     de 9 apartados.
   - `Filosofía`: solo si cambia el propósito del módulo. Si no cambió, no
     reescribirla.
   - `Próximas actualizaciones`: pasar lo terminado a `Estado actual` y sacar
     la línea; agregar lo nuevo recién decidido.
2. ¿Cambió un título/panel del HTML? → actualizar la tabla de bloques del
   README y `knowledge/modulos/README.md` (cantidad y link).
3. ¿Cambió el acceso (quién lo ve)? → actualizar README, índice de módulos,
   `frontend/rules.md` y `manifest.json`.
4. ¿Cambiaron números de línea? → revisar los `archivo:línea` de los bloques
   afectados. Una referencia vieja es documentación incorrecta.
5. ¿Se aprendió una keyword nueva? → `manifest.json` + `index.md` + changelog
   (regla 25).
6. Línea obligatoria en `CHANGELOG-knowledge.md` con el formato
   `YYYY-MM-DD · modulo/<nombre> · qué cambió · archivos tocados`.

## Convención de bloques

- El encabezado de la página (`section-toolbar` o `hero`) **no** es un bloque.
- Sí lo son los paneles, tarjetas y secciones con título ubicadas debajo.
- Los overlays (modales, lector de huella, escáner) se documentan como bloque
  del módulo al que pertenecen, no como módulo nuevo.
- Todo bloque lleva los 9 apartados de la plantilla, aunque algún apartado diga
  "Ninguno verificado".

## Prohibido

- Decir que un módulo está "actualizado" sin haber tocado su ficha.
- Crear `README_V2.md`, `FIX.md` o copias paralelas: se edita el original.
- Inventar próximas actualizaciones: si no hay decisión, se escribe
  "Sin actualizaciones definidas" y se registra cuando aparezca.
