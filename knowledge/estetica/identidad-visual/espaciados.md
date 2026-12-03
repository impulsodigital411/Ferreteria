# Espaciados

Estado: `objetivo` para React · `actual` de referencia: `styles.css` (padding de
`24px` en contenido, `18px` en tarjetas, `13-14px` entre tarjetas).

## 1. Escala

Base de 4 px. La escala es cerrada.

| Token | Valor | Tailwind | Uso típico |
|---|---|---|---|
| `space-0` | 0 | `p-0` | Sin espacio |
| `space-1` | 4 px | `p-1` / `gap-1` | Separación ícono-texto mínima |
| `space-2` | 8 px | `p-2` / `gap-2` | Chips, badges, botones de icono |
| `space-3` | 12 px | `p-3` / `gap-3` | Celdas compactas, campos |
| `space-4` | 16 px | `p-4` / `gap-4` | Padding móvil, separación de campos |
| `space-5` | 20 px | `p-5` / `gap-5` | Padding de tarjeta en escritorio |
| `space-6` | 24 px | `p-6` / `gap-6` | Padding de página en escritorio |
| `space-8` | 32 px | `p-8` / `gap-8` | Secciones y bloques grandes |
| `space-10` | 40 px | `p-10` / `gap-10` | Separación entre bloques de dashboard |
| `space-12` | 48 px | `p-12` / `gap-12` | Hero, login |
| `space-16` | 64 px | `p-16` / `gap-16` | Solo landing o login amplio |

## 2. Padding por contexto

| Contexto | Móvil (<768) | Tablet (768-1023) | Escritorio (>=1024) |
|---|---|---|---|
| Página (`main`) | 16 px | 24 px | 24 a 32 px |
| Tarjeta / panel | 16 px | 20 px | 20 a 24 px |
| Modal | 16 px | 24 px | 24 px |
| Sidebar | 16 px | 16 px | 20 px |
| Barra superior | 16 px | 20 px | 24 px |
| Tabla: celda | 10 x 12 px | 12 x 12 px | 12 x 12 px |
| Formulario: campo | 12 px | 12 px | 12 px |

## 3. Separación entre elementos

| Relación | Espacio |
|---|---|
| Etiqueta y campo | 6 px |
| Campo y campo | 16 px |
| Campo y texto de ayuda | 4 px |
| Título y descripción | 6 px |
| Título de panel y contenido | 12 px |
| Tarjetas de KPI | 12 px móvil, 16 px escritorio |
| Bloques del dashboard | 16 px móvil, 24 px escritorio |
| Secciones de página | 24 px móvil, 32 px escritorio |
| Botones de un mismo grupo | 8 px |
| Acción primaria y secundaria | 8 a 12 px |

## 4. Grilla

- 12 columnas en escritorio, `gap: 24px`, ancho máximo de contenido `1440px`.
- 8 columnas en tablet, `gap: 16px`.
- 4 columnas en móvil, `gap: 12px`.
- Las tarjetas de KPI ocupan 3 columnas en escritorio, 4 en tablet (2 filas) y
  ancho completo o media fila en móvil según criticidad.
- Los gráficos principales ocupan 8 columnas; el panel lateral, 4.

## 5. Reglas

- No se usan valores arbitrarios como `17px` o `23px`.
- Todo margen entre bloques se resuelve con `gap` del contenedor, no con
  `margin-bottom` encadenado.
- El primer y último elemento de una página no suman padding extra al del
  contenedor.
- En móvil, el espacio horizontal mínimo entre el borde de pantalla y el
  contenido es 16 px.
- El espacio vertical se prioriza sobre el horizontal cuando falta lugar: se
  apila, no se comprime.
- Las zonas táctiles nunca se reducen para ahorrar espacio. Se reordena.

## 6. Criterios de aceptación

- [ ] Todos los espacios pertenecen a la escala.
- [ ] El padding de página es 16 px en móvil y 24-32 px en escritorio.
- [ ] Las tarjetas mantienen separación uniforme en toda la app.
- [ ] No hay scroll horizontal causado por padding o `gap`.
- [ ] El contenido respira sin desperdiciar media pantalla.
