# Ejemplos y problemas detectados

Estado: `objetivo`. Los wireframes son esquemas, no capturas.

## 1. Dashboard en celular (360 px)

```
+----------------------------------+
| [menu]  Inicio          [avatar] |
+----------------------------------+
| Hola, Diego                      |
| Resumen de hoy                   |
|                                  |
| +------------------------------+ |
| | VENTAS DE HOY                | |
| | $ 1.245.000                  | |
| | +12,4 % vs. ayer             | |
| +------------------------------+ |
|                                  |
| +-------------+ +-------------+  |
| | Facturación | | Saldo       |  |
| | $ 980.000   | | $ 265.000   |  |
| +-------------+ +-------------+  |
|                                  |
| +------------------------------+ |
| | Evolución de ventas          | |
| | [gráfico de líneas]          | |
| +------------------------------+ |
|                                  |
| +------------------------------+ |
| | Movimientos recientes        | |
| | Venta #0042      $ 12.500    | |
| | Compra #0018     $ 45.000    | |
| | [Ver todo]                   | |
| +------------------------------+ |
|                                  |
+----------------------------------+
| Inicio Ventas Productos Caja Más |
+----------------------------------+
```

## 2. Ventas en celular

```
+----------------------------------+
| [menu]  Ventas          [+]      |
+----------------------------------+
| [Buscar producto..............]  |
| [Filtros (2)]                    |
|                                  |
| +------------------------------+ |
| | Venta #0041       [Pagada]   | |
| | 12/03 14:32                  | |
| | Total          $ 12.500      | |
| | [Ver detalle]                | |
| +------------------------------+ |
| +------------------------------+ |
| | Venta #0040       [Anulada]  | |
| | 12/03 13:10                  | |
| | Total          $ 8.200       | |
| | [Ver detalle]                | |
| +------------------------------+ |
|                                  |
| <  Página 1 de 9  >              |
+----------------------------------+
| Inicio Ventas Productos Caja Más |
+----------------------------------+
```

## 3. Tablet (768 px)

```
+------------------------------------------------+
| [menu]  Dashboard                 [Nueva venta]|
+------------------------------------------------+
| +----------+ +----------+ +----------+ +------+|
| | KPI 1    | | KPI 2    | | KPI 3    | | KPI 4||
| +----------+ +----------+ +----------+ +------+|
|                                                |
| +--------------------+ +---------------------+ |
| | Gráfico principal  | | Ranking / dona      | |
| +--------------------+ +---------------------+ |
|                                                |
| +--------------------------------------------+ |
| | Tabla completa si entra; si no, tarjetas   | |
| +--------------------------------------------+ |
+------------------------------------------------+
```

## 4. Escritorio (1280 px)

```
+----------+-----------------------------------------------------+
| sidebar  | barra superior                                      |
|          +-----------------------------------------------------+
| Inicio   | Dashboard                        [Nueva venta]      |
| Ventas   |                                                      |
| Compras  | +--------+ +--------+ +--------+ +--------+         |
| Caja     | | KPI 1  | | KPI 2  | | KPI 3  | | KPI 4  |         |
| Reportes | +--------+ +--------+ +--------+ +--------+         |
| ...      |                                                      |
|          | +-----------------------------+ +------------------+ |
| usuario  | | Gráfico principal (8 col)   | | Panel (4 col)    | |
| versión  | +-----------------------------+ +------------------+ |
|          |                                                      |
|          | +---------------------------------------------------+ |
|          | | Tabla con filtros, orden y paginación            | |
|          | +---------------------------------------------------+ |
+----------+-----------------------------------------------------+
```

## 5. Problemas detectados en la demo actual

| Síntoma | Causa en el código | Solución objetivo |
|---|---|---|
| Scroll horizontal en móvil | `table { min-width: 860px }` (`styles.css:34`) | Tarjetas por debajo de 768 px |
| El menú ocupa media pantalla al inicio | Sidebar apilado arriba del contenido (`styles.css:42`) | Barra inferior + sheet |
| La barra superior se parte en dos líneas | `.topbar` con `flex-wrap` y muchos controles (`styles.css:105`) | Máximo una acción; el resto al menú |
| Filtros de 3 columnas comprimidos | `.filters` se fuerza a 1 columna solo a 780 px (`styles.css:42`) | Búsqueda visible + bottom sheet |
| Modal de venta incómodo | `.sale-dialog` al 85 vw y footer con grilla (`styles.css:109-112`) | Pantalla completa en móvil, footer fijo |
| Texto pequeño en campos | Inputs sin tamaño móvil explícito (`styles.css:19`) | 16 px en móvil para evitar zoom iOS |
| KPIs en una sola columna y muy altos | `.stats-grid` pasa a 1 columna a 780 px (`styles.css:42`) | 2 columnas para secundarios, crítico a ancho completo |
| Scroll del body detrás del modal | No hay bloqueo documentado | Bloquear scroll y restaurar posición |
| Barra de scroll del sistema distinta en cada navegador | No hay estilos de scrollbar | Tokens de `scrolls/README.md` |
| Sidebar sin indicador claro en móvil | No existe navegación móvil | Ítem activo con barra amarilla |

## 6. Problemas a verificar en cada módulo nuevo

| Verificación | Cómo |
|---|---|
| Overflow horizontal | Comparar `scrollWidth` y `clientWidth` a 360 px |
| Texto cortado | Revisar títulos y celdas con nombres largos |
| Superposición | Abrir teclado en formularios y modales |
| Táctil | Probar con dedo, no solo con mouse |
| Contraste | Revisar textos secundarios y badges |
| Foco | Recorrer con Tab y ver el anillo |
| Carga | Simular red lenta; verificar skeletons |
| Vacío | Probar un período sin datos |
| Error | Cortar la red y ver el mensaje |

## 7. Cómo registrar un problema nuevo

Agregar una fila a la tabla 5 con:

1. Síntoma observable.
2. Causa con `archivo:línea` o componente.
3. Solución aplicada o propuesta.
4. Fecha y responsable en `CHANGELOG.md`.

No se borra el historial: si el problema se resolvió, se marca "resuelto" y se
deja la referencia.
