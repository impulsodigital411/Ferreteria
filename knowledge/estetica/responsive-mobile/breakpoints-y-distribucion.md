# Breakpoints y distribución

Estado: `objetivo` · Hoy: `@media(max-width:1050px)` y `@media(max-width:780px)`
en `styles.css:41-42`.

## 1. Cortes oficiales

Se adoptan los breakpoints de Tailwind para no inventar una escala paralela.

| Nombre | Ancho | Dispositivo típico | Columnas | Padding |
|---|---|---|---|---|
| `base` | 360 a 639 px | Celular | 4 | 16 px |
| `sm` | 640 a 767 px | Celular grande | 4 | 16 px |
| `md` | 768 a 1023 px | Tablet vertical | 8 | 24 px |
| `lg` | 1024 a 1279 px | Notebook | 12 | 24 px |
| `xl` | 1280 a 1535 px | Monitor | 12 | 24 px |
| `2xl` | >= 1536 px | Monitor grande | 12 | 32 px |

Ancho mínimo soportado: **360 px**. Ancho máximo de contenido: **1440 px**.

### Equivalencia con la demo

| Corte actual | Se reemplaza por | Motivo |
|---|---|---|
| `max-width: 1050px` | `lg` (1024 px) | Alinear con Tailwind |
| `max-width: 780px` | `md` (768 px) | Alinear con Tailwind |

La migración no debe dejar los cortes viejos activos.

## 2. Distribución por rango

### 360 a 767 px (móvil)

| Zona | Regla |
|---|---|
| Shell | Una columna, sin sidebar |
| Barra superior | 56 px, título + menú + una acción |
| Navegación | Barra inferior de 64 px + safe area |
| Contenido | Padding 16 px, bloques apilados |
| KPIs | 1 o 2 columnas; el crítico a ancho completo |
| Gráficos | 1 por fila, 180 a 220 px de alto |
| Tablas | Tarjetas, sin scroll horizontal |
| Formularios | 1 columna, controles de 44 px |
| Modales | Bottom sheet o pantalla completa |
| Acciones | Ancho completo para la principal |

### 768 a 1023 px (tablet)

| Zona | Regla |
|---|---|
| Shell | Sin sidebar fijo; `Sheet` con botón de menú |
| Barra superior | 64 px |
| Navegación | Sheet; la barra inferior puede mantenerse |
| Contenido | Padding 24 px |
| KPIs | 2 o 4 columnas |
| Gráficos | 1 o 2 por fila |
| Tablas | Tabla completa si entra; si no, tarjetas |
| Formularios | 2 columnas para campos cortos |
| Modales | Diálogo centrado al 90 % |

### 1024 px en adelante (escritorio)

| Zona | Regla |
|---|---|
| Shell | Sidebar fijo de 248 px |
| Barra superior | 64 a 72 px |
| Contenido | Padding 24 a 32 px, máximo 1440 px |
| KPIs | 4 columnas |
| Gráficos | 8 + 4 columnas |
| Tablas | Tabla completa con filtros y paginación |
| Formularios | 2 columnas |
| Modales | Centrados, ancho máximo |

## 3. Grilla

| Rango | Columnas | Gap |
|---|---|---|
| base | 4 | 12 px |
| md | 8 | 16 px |
| lg+ | 12 | 24 px |

Reglas:

- Los elementos ocupan columnas completas, no fracciones raras.
- Una tarjeta de KPI nunca mide menos de 150 px de ancho.
- Un gráfico nunca mide menos de 280 px de ancho.
- Las acciones no se separan del dato que modifican.

## 4. Tipografía y espacios

| Elemento | base | md | lg+ |
|---|---|---|---|
| Título de página | 20 px | 22 px | 24 px |
| Título de panel | 15 px | 16 px | 16 px |
| Cuerpo | 14 px | 14 px | 14 px |
| KPI | 26 px | 28 px | 32 px |
| Input | 16 px | 14 px | 14 px |
| Padding de página | 16 px | 24 px | 24-32 px |
| Separación de bloques | 16 px | 20 px | 24 px |

## 5. Unidades

- Anchos y alturas en `rem` o `px` según el token.
- Alturas de pantalla con `dvh`, no `vh`, para evitar el salto de la barra del
  navegador móvil.
- `env(safe-area-inset-*)` para notch y barra inferior.
- `min()`, `max()` y `clamp()` solo con valores de la escala.
- No se usan `vw` para tipografía.
- `100vw` está prohibido porque incluye la barra de scroll.

## 6. Reglas de adaptación

1. Primero se define la jerarquía de la información.
2. Después se decide qué se apila, qué se convierte y qué se mueve.
3. No se oculta información: se reubica o se ofrece en un detalle.
4. No se achica la tipografía para hacer entrar.
5. No se reduce el área táctil.
6. El orden del DOM debe seguir el orden visual en móvil.
7. El contenido debe ser legible con una mano y sin zoom.

## 7. Criterios de aceptación

- [ ] No hay cortes distintos a los de la tabla.
- [ ] El ancho mínimo probado es 360 px.
- [ ] Cada rango tiene definida su distribución.
- [ ] El contenido no supera 1440 px.
- [ ] No se usa `100vw` ni `vh` para alturas críticas.
