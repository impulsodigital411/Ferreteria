---
scope: [knowledge/glosario.md, index.html, app.js]
---

# Regla 27 — Glosario vivo

El glosario se escribe cuando el usuario habla, no después. Es obligatorio
leerlo al arrancar (`AGENTS.md:3`) y agregarlo en la misma sesión en que aparece
una palabra nueva.

## Cuándo cargar una palabra

- El usuario dice una palabra y la asocia con algo de la página: botón, panel,
  módulo, indicador o acción.
- El usuario pregunta "¿qué es X?" y X ya está en la UI: se responde con la fila
  del glosario y se corrige si hacía falta.
- El usuario usa una palabra propia (ej. "rubro" por categoría) aunque el código
  diga otra cosa: se guarda **su palabra** en la tabla de vocabulario de la UI y
  se apunta al sentido del código.

## Cómo hacerlo

1. Tabla correcta: `Vocabulario del proyecto` si es término técnico o del
   proyecto; `Vocabulario de la UI` si es palabra del usuario → página.
2. La fila lleva `archivo:línea` verificado contra `index.html` o `app.js`.
3. Si la palabra tiene dos sentidos (ej. "entrada": Movimientos vs Asistencias),
   se escriben ambos con su referencia. Si no se puede resolver, se pregunta.
4. Si aún no hay evidencia, se escribe `pendiente de confirmación`; nunca se
   inventa un sentido.
5. Si cambia el código, se corrige la fila en la misma sesión (gana el código).
6. Cerrar con línea en `CHANGELOG-knowledge.md` (regla 25).

## Prohibido

- Crear otro glosario, un `glosario-v2.md` o una tabla paralela.
- Traducir la palabra del usuario a jerga técnica y guardar solo la traducción.
- Cargar significados que nadie dijo y no están en el código.
