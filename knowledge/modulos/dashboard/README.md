---
scope: [index.html:159-191, app.js:349-364]
---

# Dashboard — General

Página: `data-section="dashboard"` (`index.html:63`) · Sirve: `renderDashboard` (`app.js:349`) · Estado: completo · Acceso: administrador (`index.html:63`); cuatro KPI son `admin-only` (`index.html:174-178`).

## Filosofía

Dar una lectura rápida del negocio sin generar datos: todo lo que se muestra
sale de registros `Vigente` y se recalcula solo. Si un número no se puede
explicar con una regla corta, no pertenece al dashboard.

## Qué hace

Resume ventas, stock, caja y asistencias en ocho indicadores y dos listados de
reposición y actividad reciente.

## Bloques

| Bloque | Para qué sirve | Archivo | Estado |
|---|---|---|---|
| Indicadores | Ver ventas de hoy, stock, resultado y presentes de un vistazo | `Bloques/indicadores.md` | completo |
| Actividad y stock bajo | Detectar reposición pendiente y ver las últimas operaciones | `Bloques/actividad.md` | completo |

## Estado actual

- Ocho KPI; los cuatro financieros y de personal son `admin-only` (`index.html:171-178`, `app.js:351-356`).
- "Ventas de hoy" cuenta solo `status === "Vigente"` y `date === today()` (`app.js:350`).
- "Stock bajo" son productos activos con `stock <= min` (`app.js:352`).
- "Últimas operaciones" mezcla ventas, compras y movimientos, máximo 5 (`app.js:358-363`).
- Solo lee `state`; se refresca desde `renderAll()` (`app.js:648`). No tiene endpoint.

## Próximas actualizaciones

- Propuesta, no aprobada: definir si el vendedor debe ver los KPI financieros hoy ocultos (`index.html:174-178`).
- Sin otra actualización definida. Se registra acá antes de tocar código.

## Reglas del módulo

- Los cálculos usan solo registros `Vigente` (`app.js:350`, `app.js:354`).
- El resultado del período es `ingresos - egresos` de contabilidad vigente (`app.js:354-355`).
- El inventario estimado es `stock * costo` de productos activos (`app.js:356`).
- Nunca se escribe en `state` desde este módulo.

## Archivos

- `index.html:160-191` — sección y bloques.
- `app.js:349-364` — cálculo y pintado.
- `app.js:648` — refresco global.
