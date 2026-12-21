---
scope: [index.html:373-411, index.html:483-485, app.js:550-595]
---

# Asistencias — Personal

Página: `data-section="asistencias"` (`index.html:94`) · Sirve: `renderAttendance` (`app.js:550`) · Estado: completo · Acceso: administrador; el grupo del sidebar es `admin-only` (`index.html:92`).

## Filosofía

Registrar jornadas con entrada y salida verificables. Corregir exige motivo y
anular conserva la fila: el historial de asistencia es una prueba, no una cola
de tareas.

## Qué hace

Registra entradas y salidas con un lector de huella simulado, calcula horas
trabajadas y permite corregir o anular sesiones.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Indicadores | Ver activos, sesiones finalizadas hoy, presentes y horas del día | `Bloques/indicadores.md` | completo |
| Listado y filtros | Consultar sesiones por empleado, estado, fecha exacta, rango y sector | `Bloques/listado.md` | completo |
| Resumen por empleado | Ver horas hoy, horas del período, asistencias y sesiones abiertas | `Bloques/resumen-por-empleado.md` | completo |
| Lector de huella | Registrar entrada y salida con una lectura simulada | `Bloques/lector-de-huella.md` | completo |

## Estado actual

- Cuatro KPI (`index.html:383-388`) y resumen por empleado (`index.html:410`).
- Estados: `En curso`, `Finalizada`, `Anulada` (`index.html:394`).
- Primera lectura abre sesión; segunda la cierra (`app.js:588`).
- Corregir exige motivo y salida posterior a la entrada (`app.js:594`).
- Anular conserva la fila (`app.js:595`); las anuladas no cuentan en los KPI (`app.js:563`).

## Próximas actualizaciones

- Propuesta, no aprobada: definir si el lector simulado se sustituye por hardware real o permanece como demo (`index.html:483-485`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- `entryAt` y `exitAt` son ISO; `entry` y `exit` son hora local de muestra.
- Solo un empleado activo puede iniciar sesión (`app.js:588`).
- No se permiten dos sesiones `En curso` para el mismo empleado (`app.js:594`).

## Archivos

- `index.html:374-411` — indicadores, filtros, tabla y resumen.
- `app.js:550-595` — render, lector, corrección y anulación.
