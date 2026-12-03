# Tablas, gráficos y formularios en móvil

Estado: `objetivo`.

## 1. Tablas

### Problema actual

`table { min-width: 860px }` en `styles.css:34` obliga a scroll horizontal en
cualquier pantalla menor a 860 px. Es el principal defecto responsive de la demo.

### Solución

| Rango | Presentación |
|---|---|
| >= 768 px | Tabla completa con encabezado fijo y paginación |
| < 768 px | Lista de tarjetas, sin scroll horizontal |

### Conversión a tarjeta

Cada fila se convierte en:

```
+--------------------------------------+
| Nombre del registro       [Badge]    |
|--------------------------------------|
| Etiqueta 1     Valor 1               |
| Etiqueta 2     Valor 2               |
| Etiqueta 3     Valor 3               |
|--------------------------------------|
| [Acción]                 [Ver más]   |
+--------------------------------------+
```

Reglas:

- Se conservan 3 o 4 datos clave.
- El identificador principal va arriba y en 14 px.
- Los importes se alinean a la derecha.
- Las acciones tienen 44 px de alto.
- La tarjeta no tiene scroll interno.
- Se muestra el conteo total y la paginación simplificada.
- Los filtros se abren en un bottom sheet.
- Si la tabla tiene selección múltiple, se mantiene con checkbox visible.

Nunca se resuelve con:

- `transform: scale()` para achicar la tabla.
- `overflow-x: auto` como única alternativa.
- Ocultar columnas sin explicación.
- Texto en 8 px.

## 2. Gráficos

| Aspecto | Móvil | Escritorio |
|---|---|---|
| Cantidad por fila | 1 | 2 |
| Altura | 180 a 220 px | 260 a 320 px |
| Etiquetas | Abreviadas, cada 2 | Completas |
| Leyenda | Debajo, 2 columnas | Arriba o al costado |
| Tooltip | Al tocar, dentro del viewport | Al hover |
| Series | Máximo 2 visibles | Máximo 4 |
| Categorías | Top 5 + Otros | Todas |

Reglas:

- El gráfico se mide con el contenedor, no con la ventana.
- No se fuerza scroll horizontal para ver una serie.
- Si hay muchas categorías, se ordenan por valor y se muestran las principales.
- El título y el período se mantienen visibles.
- La tabla de datos equivalente se puede abrir en un `details`.

## 3. Formularios

| Aspecto | Móvil | Escritorio |
|---|---|---|
| Columnas | 1 | 2 |
| Alto de control | 44 px | 40 px |
| Tipografía | 16 px | 14 px |
| Etiqueta | Arriba | Arriba |
| Acciones | Ancho completo, al final | Alineadas a la derecha |
| Teclado | `inputMode` y `autocomplete` correctos | Igual |

Reglas:

- El campo activo no queda tapado por el teclado.
- El botón de guardar es alcanzable con el pulgar.
- Los campos de fecha usan el selector nativo cuando conviene.
- Los errores aparecen junto al campo y se hace scroll al primero.
- Las secciones largas se dividen con títulos, no en múltiples pantallas sin
  necesidad.
- El formulario no provoca zoom: los inputs tienen 16 px.

## 4. Modales y bottom sheets

- En móvil, los formularios cortos usan bottom sheet.
- El POS y el escáner usan pantalla completa.
- El footer con la acción principal queda fijo y visible.
- El alto máximo es `92dvh`; el cuerpo scrollea.
- Se respeta el safe area inferior.
- El cierre mide 44 x 44 px.
- No se abre un modal que tape su propio botón de confirmación.

## 5. Tarjetas y KPIs

- El KPI crítico ocupa el ancho completo.
- Los secundarios van en 2 columnas.
- La etiqueta no se parte; si no entra, se acorta el texto.
- El valor no se corta ni se muestra en notación científica.
- La variación va debajo del valor, no al costado, si el ancho es menor a 160 px.
- No se usan carruseles horizontales para KPIs.

## 6. Listados y movimientos recientes

- Cada fila se convierte en un bloque de dos líneas: concepto y monto.
- La fecha va como metadato.
- El estado se muestra como badge.
- Si hay muchas filas, se limita a 5 o 10 con "Ver todo".
- No se usa scroll horizontal.

## 7. Filtros y búsqueda

- La búsqueda siempre está visible.
- Los filtros secundarios van en un botón "Filtros" con conteo de activos.
- El bottom sheet tiene "Aplicar" y "Limpiar".
- Los filtros aplicados se muestran como chips removibles.
- Al aplicar, se vuelve al listado sin perder la posición de scroll.

## 8. Criterios de aceptación

- [ ] A 360 px no existe scroll horizontal en tablas, gráficos ni formularios.
- [ ] Las tablas se convierten en tarjetas.
- [ ] Los gráficos se leen sin zoom.
- [ ] Los inputs tienen 16 px y 44 px de alto.
- [ ] La acción principal de un formulario queda visible con el teclado abierto.
- [ ] Los filtros funcionan en bottom sheet.
