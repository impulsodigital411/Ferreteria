# Inputs y formularios

Estado: `objetivo` · Hoy: `input, select` en `styles.css:19-20`; grillas
`.form-grid` en `styles.css:37`; filtros `.filters` en `styles.css:33`.

## 1. Estructura de un campo

1. Etiqueta (`Label`) arriba, 13 px, peso 500.
2. Control.
3. Texto de ayuda opcional, 12 px, `--muted-foreground`.
4. Mensaje de error, 12 px, `#D91816`, con ícono y `aria-describedby`.

La etiqueta nunca es un placeholder. El placeholder es un ejemplo, no la
identificación del campo.

## 2. Dimensiones

| Elemento | Móvil | Escritorio |
|---|---|---|
| Alto del control | 44 px | 40 px |
| Padding horizontal | 12 px | 12 px |
| Tipografía | 16 px | 14 px |
| Radio | 10 px | 10 px |
| Borde | 1 px | 1 px |
| Separación etiqueta-control | 6 px | 6 px |
| Separación entre campos | 16 px | 16 px |
| Área táctil de checkbox/radio | 44 x 44 px | 20 x 20 px visible + área mayor |

## 3. Estados

| Estado | Borde | Fondo | Texto |
|---|---|---|---|
| Default | `#E4E2DC` | `#FFFFFF` | `#131311` |
| Hover | `#CFCCC4` | `#FFFFFF` | `#131311` |
| Focus | `#131311` 2 px + halo `#F9CB05` | `#FFFFFF` | `#131311` |
| Filled | `#E4E2DC` | `#FFFFFF` | `#131311` |
| Disabled | `#E4E2DC` | `#F2F1ED` | `#8C8C84` |
| Read-only | `#E4E2DC` | `#F7F6F3` | `#56564F` |
| Error | `#D91816` | `#FDECEB` | `#131311` |
| Success | `#1E7A4B` | `#FFFFFF` | `#131311` |

El foco nunca se elimina. El error no se marca solo con color: lleva texto.

## 4. Tipos de control

| Control | Uso | Regla |
|---|---|---|
| `Input` texto | Nombres, códigos, búsqueda | `autocomplete` correcto |
| `Input` numérico | Cantidad, precio, stock | `inputMode="decimal"`, alineado a la derecha |
| `Input` moneda | Importes | `inputMode="decimal"`, formateo al perder foco |
| `Input` búsqueda | Filtros | Ícono de lupa, botón limpiar, `type="search"` |
| `Select` | Listas cerradas | Si hay más de 20 opciones, buscador |
| `Combobox` | Producto, proveedor, cliente | Búsqueda por nombre y código |
| `Textarea` | Observaciones | Mínimo 3 líneas, `resize: vertical` |
| `Checkbox` | Selección múltiple | Etiqueta clicable completa |
| `RadioGroup` | Elección única | Máximo 5 opciones visibles |
| `Switch` | Preferencia binaria | No para confirmar acciones destructivas |
| `DatePicker` | Fechas y períodos | Calendario con atajos "Hoy", "Este mes" |
| `FileUpload` | Importaciones | Drag and drop en escritorio, botón en móvil |

## 5. Layout del formulario

- Una columna por defecto en móvil.
- Dos columnas en escritorio para campos relacionados (nombre/apellido,
  cantidad/precio).
- Los campos de texto largo y las observaciones ocupan el ancho completo.
- El orden visual sigue el orden del DOM y del tabulador.
- La acción de guardar va al final, alineada a la derecha en escritorio y a ancho
  completo en móvil.
- Los formularios largos se agrupan con `fieldset` y leyenda.
- Las secciones se separan con `Separator` de 1 px y 24 px de espacio.

## 6. Filtros

- Barra de filtros arriba de la tabla o listado.
- En escritorio: búsqueda ancha + 2 o 3 selects en línea.
- En móvil: búsqueda a ancho completo y un botón "Filtros" que abre un bottom
  sheet con los selects y las acciones "Aplicar" y "Limpiar".
- Los filtros activos se muestran como chips removibles.
- Nunca se oculta el filtro de búsqueda en móvil.

## 7. Validación

- Se valida al perder el foco y al enviar.
- No se valida en cada tecla mientras el usuario escribe.
- El mensaje explica cómo corregir: "El stock no puede ser negativo".
- El primer campo con error recibe el foco al enviar.
- Los errores se resumen arriba si hay más de tres.
- El botón de envío se deshabilita solo durante el envío, no por errores de
  validación (el usuario debe poder corregir y reintentar).

## 8. Accesibilidad

- Cada control tiene `label` asociado por `htmlFor`/`id`.
- `aria-invalid` y `aria-describedby` en error.
- Los grupos de checkbox/radio usan `fieldset` y `legend`.
- El tamaño de fuente en móvil es 16 px para evitar zoom en iOS.
- El orden de tabulación es lógico y no depende de `tabindex` positivo.
- Los campos obligatorios se indican con texto, no solo con asterisco.

## 9. Criterios de aceptación

- [ ] Todo control tiene etiqueta visible.
- [ ] En móvil los controles miden 44 px y usan 16 px de tipografía.
- [ ] Los errores se explican con texto.
- [ ] Los filtros se convierten en bottom sheet en móvil.
- [ ] No hay scroll horizontal en el formulario a 360 px.
