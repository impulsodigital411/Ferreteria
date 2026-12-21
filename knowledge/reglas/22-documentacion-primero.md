---
scope: [PROTOCOLO-DOCUMENTACION.md]
---

# Regla 22 — Documentación primero

Se aplica en todo el repo.

1. Antes de tocar código, actualizar la ficha correspondiente con lo que se va a
   hacer y la evidencia `archivo:línea`.
2. El código se abre solo para verificar un punto puntual. No se lee un archivo
   completo "por si acaso".
3. Una sola fuente de verdad. Si existe `docs/...` con el contenido, se apunta a
   él desde `knowledge/index.md`; no se copia el texto a otra ficha.
4. Prohibidos `FIX`, `V2`, `NUEVO`, `CORREGIDO`. Un cambio edita el original.
5. Si doc y código contradicen, gana el código y se corrige la doc en la misma
   tarea (ejemplo: `README.md` vs `app.js:43-44`).
6. No declarar nada funcionando sin evidencia: comando ejecutado o respuesta
   verificada.
