---
scope: [knowledge/glosario.md, aplicacion/interfaz/src/**, aplicacion/servidor/src/**]
---

# Regla 27 — Glosario vivo

El glosario se escribe cuando el usuario habla, no después.

## Cuándo cargar una palabra

- El usuario asocia una palabra con algo de la página (botón, panel, módulo, acción).
- El usuario pregunta qué significa una palabra usada en la UI.
- El usuario usa una palabra propia distinta al nombre técnico.

## Cómo hacerlo

1. Guardar la palabra del usuario, no solo la traducción técnica.
2. Apuntarla a un módulo/pantalla/archivo real verificado.
3. Si hay dos sentidos posibles, preguntar.
4. Si no hay evidencia, marcar `pendiente de confirmación`.
5. Si cambia el código, corregir la fila en la misma sesión.

## Prohibido

- Crear otro glosario paralelo.
- Inventar significados.
