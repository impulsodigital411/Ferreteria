---
scope: [index.html:334-371, app.js:510-547]
---

# Empleados — Personal

Página: `data-section="empleados"` (`index.html:93`) · Sirve: `renderEmployees` (`app.js:510`) · Estado: completo · Acceso: administrador; el grupo del sidebar es `admin-only` (`index.html:92`).

## Filosofía

El personal es la base de las asistencias: un empleado se da de baja, no se
borra, y no se desactiva mientras tenga una jornada abierta. Así el histórico de
horas siempre sigue teniendo un responsable.

## Qué hace

Gestiona datos básicos del personal, sector, puesto y estado laboral, con
indicadores de presencia calculados desde Asistencias.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Indicadores | Ver activos, presentes, sesiones abiertas, ausentes, horas y sectores | `Bloques/indicadores.md` | completo |
| Trabajando ahora | Ver quién tiene una sesión de asistencia abierta | `Bloques/trabajando-ahora.md` | completo |
| Listado y filtros | Buscar por nombre, DNI o sector y filtrar por estado y puesto | `Bloques/listado.md` | completo |
| Alta y edición | Cargar, corregir y desactivar empleados | `Bloques/alta-y-edicion.md` | completo |

## Estado actual

- Seis KPI (`index.html:344-350`) calculados en `app.js:524-531`.
- Panel "Trabajando ahora" desde sesiones `En curso` (`index.html:352`, `app.js:532`).
- Los selects de sector y puesto se reconstruyen desde los datos (`app.js:512-516`).
- DNI único (`app.js:544`); baja lógica `Activo` / `Inactivo` (`app.js:547`).
- No se desactiva a quien tiene sesión `En curso` (`app.js:547`).

## Próximas actualizaciones

- Propuesta, no aprobada: definir cómo se registra personal que no usa lector de huella (hoy solo cambia el indicador de ausente).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- `sector`, `position` y `phone` son texto; `dni` es identificador único.
- Los indicadores combinan `state.employees` y `state.attendance`.
- Cerrar la sesión abierta antes de desactivar (`app.js:547`).

## Archivos

- `index.html:335-371` — indicadores, presentes, filtros y tabla.
- `app.js:510-547` — render y operaciones.
