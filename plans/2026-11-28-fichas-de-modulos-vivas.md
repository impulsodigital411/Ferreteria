# Plan: fichas de módulos vivas y representación exacta de bloques

Estado: aprobado por pedido del usuario el 2026-11-28. Sin push.

## Motivo

El usuario pidió que los bloques estén bien representados, que se actualicen en
cada sesión que modifique un módulo, que se explicite la filosofía de cada módulo
y que se registren estado actual y próximas actualizaciones.

## Pasos

1. Auditar los bloques contra `index.html:133-435` y los handlers de `app.js`.
   Convención: el encabezado (`section-toolbar` / `hero`) no es un bloque; sí lo
   son los paneles, tarjetas y secciones con título debajo de él. Resultado: los
   11 módulos y sus 34 bloques ya coinciden; se corrigen dos referencias.
2. Agregar a los 11 `README.md` de módulo las secciones `Filosofía`,
   `Estado actual` y `Próximas actualizaciones`, y una columna "Para qué sirve"
   en la tabla de bloques.
3. Crear `knowledge/reglas/26-sincronizar-modulos.md`: obligación de sincronizar
   ficha y bloque en la misma sesión en que cambia el código del módulo.
4. Conectar la regla 26 con `AGENTS.md`, `ROUTER.md`, `knowledge/index.md`,
   `knowledge/manifest.json`, `knowledge/modulos/AGENT-BASE.md` y
   `knowledge/modulos/README.md`.
5. Cerrar con `CHANGELOG-knowledge.md` y verificación de links/paths.

## Evidencia usada

- `index.html:133-435` — secciones y títulos reales de los 11 módulos.
- `app.js:285-296`, `app.js:441-456`, `app.js:599-615` — corrección de
  referencias y detección de la diferencia de criterio de "stock bajo".
- `knowledge/modulos/*/README.md` — estado previo de las fichas.
