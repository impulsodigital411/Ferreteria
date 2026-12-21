# Tablas y paginación

Estado: `objetivo` · Hoy: `table` con `min-width: 860px` y
`.table-wrap { overflow: auto }` en `styles.css:34`. Ese `min-width` es la causa
principal del scroll horizontal en móvil.

## 1. Tabla de escritorio

| Elemento | Especificación |
|---|---|
| Contenedor | Tarjeta blanca, borde `--border`, radio `12 px` |
| Encabezado | 11 px, peso 600, mayúsculas, `--muted-foreground`, fondo `--surface-soft` |
| Celda | 12 a 13 px, padding `12px`, borde inferior `1 px` |
| Alto de fila | 44 a 48 px |
| Hover de fila | Fondo `--surface-soft` |
| Fila seleccionada | Fondo `#FFF8DB` (amarillo al 12 %), borde izquierdo amarillo de 3 px |
| Alineación | Texto a la izquierda, números y moneda a la derecha, acciones al final |
| Encabezado fijo | `position: sticky` al hacer scroll vertical dentro del contenedor |
| Densidad | Cómoda por defecto; compacta opcional con 36 px de alto |

No se usa zebra striping. La separación la da el borde y el hover.

## 2. Columnas

- Máximo 7 columnas visibles en escritorio.
- La primera columna identifica el registro (nombre o código).
- Las columnas numéricas se alinean a la derecha y usan `tabular-nums`.
- Las acciones se agrupan en una columna final o en un menú `...` si son más de
  dos.
- Las columnas secundarias se pueden ocultar en tablet, nunca en móvil porque
  allí la tabla se convierte en tarjetas.
- Los títulos no se abrevian de forma ambigua.

## 3. Paginación

| Elemento | Especificación |
|---|---|
| Tamaño de página | 10 por defecto; opciones 10, 25, 50 |
| Posición | Debajo de la tabla, alineada a la derecha en escritorio |
| Información | "Mostrando 1-10 de 84" a la izquierda |
| Controles | Primera, anterior, números, siguiente, última |
| Botón de página | 32 x 32 px, radio 8 px |
| Página activa | Fondo `#F9CB05`, texto `#131311`, peso 700 |
| Página inactiva | Fondo blanco, borde `--border` |
| Deshabilitado | `opacity: .4`, sin interacción |
| Móvil | Solo anterior/siguiente + "Página 2 de 9"; sin números |

La paginación se oculta si hay una sola página. Si el listado es corto, se
muestra igual el conteo.

## 4. Tabla en móvil: tarjetas

Por debajo de 768 px la tabla **no se muestra con scroll horizontal**. Se
transforma en una lista de tarjetas.

Estructura de cada tarjeta:

1. Fila superior: identificador principal a la izquierda, estado a la derecha.
2. Dos o tres pares etiqueta/valor en grilla de 2 columnas.
3. Metadato secundario en 11 px.
4. Acciones en fila, con botones de al menos 44 px de alto.

Reglas:

- Se muestran los 3 o 4 datos más importantes; el resto va en "Ver detalle".
- La acción principal de la fila queda visible, no escondida en un menú.
- La tarjeta completa puede ser clicable, pero las acciones internas no disparan
  la navegación.
- El orden de los datos sigue la prioridad del usuario, no el orden de columnas
  de escritorio.

## 5. Estados de la tabla

| Estado | Presentación |
|---|---|
| Cargando | 5 filas skeleton con la misma altura |
| Vacío | Ícono lineal, título, explicación y acción primaria ("Crear el primero") |
| Sin resultados de filtro | "No hay resultados para estos filtros" + "Limpiar filtros" |
| Error | Mensaje, detalle técnico colapsado y "Reintentar" |
| Selección | Barra superior con conteo y acciones masivas |

## 6. Acciones masivas

- Checkbox en la primera columna, con `aria-label` por fila.
- Checkbox del encabezado para seleccionar la página visible.
- Barra flotante o fija sobre la tabla: "3 seleccionados · Anular · Exportar".
- Las acciones destructivas piden confirmación con el conteo.
- Al cambiar de página se limpia la selección salvo que el usuario active
  "Mantener selección".

## 7. Orden y filtros

- El orden se indica con flecha en el encabezado y `aria-sort`.
- Un clic ordena ascendente; otro, descendente; otro, quita el orden.
- Los filtros activos se muestran como chips sobre la tabla.
- El estado de filtros y página se refleja en la URL para poder compartir o
  recargar sin perder contexto.

## 8. Accesibilidad

- Se usa `table`, `thead`, `tbody`, `th` y `td` reales en escritorio.
- `scope="col"` en encabezados.
- El contenedor con scroll tiene `tabindex="0"` y `aria-label`.
- Los botones de acción tienen nombre accesible.
- En móvil, la lista usa `ul`/`li` o `article` con encabezado.
- No se depende del color para indicar estado.

## 9. Criterios de aceptación

- [ ] A 360 px no hay scroll horizontal: la tabla se convierte en tarjetas.
- [ ] La paginación es usable con una sola mano.
- [ ] El encabezado se mantiene visible en listados largos.
- [ ] Los números están alineados a la derecha.
- [ ] Los estados vacío y error tienen acción de salida.
