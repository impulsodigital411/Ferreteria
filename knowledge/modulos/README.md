---
scope: [index.html:62-106]
---

# Módulos del sistema — índice

Un módulo es un ítem del sidebar (`data-section` en `index.html:62-106`). Cada
módulo tiene **una carpeta directa** en `knowledge/modulos/<modulo>/`, y cada
bloque de la pantalla es un `.md` dentro de `Bloques/`.

Estructura de cada carpeta:

- `README.md` — pantalla, acceso, lista de bloques y archivos.
- `Agent-base.md` — contrato común del módulo.
- `Bloques/<bloque>.md` — una ficha por sección con título de la pantalla.

Ruta directa: "En Reportes, bloque rentabilidad" abre
`reportes/Bloques/rentabilidad.md` sin leer el resto.

Estado: los 11 módulos están `completo`.

Convención de bloques: el encabezado (`section-toolbar` o `hero`) no cuenta como
bloque; sí cuentan los paneles, tarjetas y secciones con título debajo de él. Los
overlays se documentan como bloque del módulo al que pertenecen.

Cada README de módulo lleva `Filosofía`, `Qué hace`, tabla de bloques con "Para
qué sirve", `Estado actual` y `Próximas actualizaciones`. La regla 26 obliga a
sincronizarlos en la misma sesión en que cambia el código.

| # | Carpeta | `data-section` | Sirve | Acceso | Bloques |
|---|---|---|---|---|---|
| 1 | [dashboard](dashboard/README.md) | `dashboard` (`index.html:63`) | `renderDashboard` (`app.js:349`) | Administrador | 2 |
| 2 | [productos](productos/README.md) | `inventario` (`index.html:70`) | `renderProducts` (`app.js:367`) | Vendedor (consulta) y administrador | 2 |
| 3 | [categorias](categorias/README.md) | `categorias` (`index.html:71`) | `renderCategories` (`app.js:420`) | Administrador | 2 |
| 4 | [movimientos](movimientos/README.md) | `movimientos` (`index.html:72`) | `renderMoves` (`app.js:434`) | Administrador | 3 |
| 5 | [compras](compras/README.md) | `compras` (`index.html:73`) | `renderPurchases` (`app.js:459`) | Administrador | 2 |
| 6 | [ventas](ventas/README.md) | `ventas` (`index.html:82`) | `renderSales` (`app.js:318`), `confirmSale` (`app.js:285`) | Vendedor y administrador | 2 |
| 7 | [caja-finanzas](caja-finanzas/README.md) | `contabilidad` (`index.html:83`) | `renderAccounting` (`app.js:487`) | Administrador | 3 |
| 8 | [reportes](reportes/README.md) | `reportes` (`index.html:84`) | `renderReports` (`app.js:599`) | Administrador | 7 |
| 9 | [empleados](empleados/README.md) | `empleados` (`index.html:93`) | `renderEmployees` (`app.js:510`) | Administrador | 4 |
| 10 | [asistencias](asistencias/README.md) | `asistencias` (`index.html:94`) | `renderAttendance` (`app.js:550`) | Administrador | 4 |
| 11 | [usuarios](usuarios/README.md) | `usuarios` (`index.html:103`) | `renderUsers` (`app.js:618`) | Administrador | 3 |

Las carpetas `movimientos` y `caja-finanzas` usan el nombre corto del módulo
("Movimientos de stock" y "Caja / Finanzas"); el `data-section` es el que manda.

## Fichas por bloque

- **dashboard** — [indicadores](dashboard/Bloques/indicadores.md) · [actividad](dashboard/Bloques/actividad.md)
- **productos** — [listado](productos/Bloques/listado.md) · [alta y edición](productos/Bloques/alta-y-edicion.md)
- **categorias** — [listado](categorias/Bloques/listado.md) · [alta y edición](categorias/Bloques/alta-y-edicion.md)
- **movimientos** — [indicadores](movimientos/Bloques/indicadores.md) · [listado](movimientos/Bloques/listado.md) · [registro y anulación](movimientos/Bloques/registro-y-anulacion.md)
- **compras** — [listado](compras/Bloques/listado.md) · [registro y anulación](compras/Bloques/registro-y-anulacion.md)
- **ventas** — [historial](ventas/Bloques/historial.md) · [punto de venta](ventas/Bloques/punto-de-venta.md)
- **caja-finanzas** — [indicadores](caja-finanzas/Bloques/indicadores.md) · [listado](caja-finanzas/Bloques/listado.md) · [movimiento manual](caja-finanzas/Bloques/movimiento-manual.md)
- **reportes** — [período y resumen](reportes/Bloques/periodo-y-resumen.md) · [productos más vendidos](reportes/Bloques/productos-mas-vendidos.md) · [medios de pago](reportes/Bloques/ventas-por-medio-de-pago.md) · [valor del inventario](reportes/Bloques/valor-del-inventario.md) · [rentabilidad](reportes/Bloques/rentabilidad.md) · [stock bajo](reportes/Bloques/stock-bajo-y-agotado.md) · [ventas por día](reportes/Bloques/ventas-por-dia.md)
- **empleados** — [indicadores](empleados/Bloques/indicadores.md) · [trabajando ahora](empleados/Bloques/trabajando-ahora.md) · [listado](empleados/Bloques/listado.md) · [alta y edición](empleados/Bloques/alta-y-edicion.md)
- **asistencias** — [indicadores](asistencias/Bloques/indicadores.md) · [listado](asistencias/Bloques/listado.md) · [resumen por empleado](asistencias/Bloques/resumen-por-empleado.md) · [lector de huella](asistencias/Bloques/lector-de-huella.md)
- **usuarios** — [perfiles](usuarios/Bloques/perfiles.md) · [listado](usuarios/Bloques/listado.md) · [alta y edición](usuarios/Bloques/alta-y-edicion.md)

## Páginas y overlays fuera del sidebar

No tienen carpeta propia: son parte de un módulo.

| Pantalla | Quién la sirve | Pertenece a |
|---|---|---|
| Ingreso al sistema (`index.html:28`) | `login` (`app.js:123`) | Puerta de entrada de la demo |
| Modal de nueva venta (`index.html:444`) | `openNewSale` (`app.js:684`) | Ventas |
| Lector de huella (`index.html:483`) | overlay de Asistencias | Asistencias |
| Modal genérico (`index.html:496`) | `openModal` (`app.js:633`) | Reutilizado por varios módulos |
| Escáner de código (`index.html:507`) | overlay del modal de venta | Ventas |

## Reglas de este índice

1. Un módulo = una carpeta directa. Los bloques son `.md` dentro de `Bloques/`.
2. Los bloques se leen del HTML: secciones con título.
3. Todo módulo documentado lleva `README.md`, `Agent-base.md` y una ficha por bloque.
4. Cambios en navegación o permisos implican actualizar este archivo,
   `knowledge/index.md`, `knowledge/manifest.json` y el changelog.
5. Si el código contradice la doc, gana el código y se corrige la ficha.
