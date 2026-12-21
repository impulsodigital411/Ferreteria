# Gráficos

Estado: `actual`. El frontend React usa Recharts
(`frontend/src/components/ui/chart.tsx`, `Dashboard.tsx` y `Reportes.tsx`). La
demo clásica mantiene barras CSS (`.bars`, `.bar-row`, `.bar-fill`) restilizadas
con la paleta oficial.

## 1. Librería de referencia

- Base: **Recharts** a través de los componentes de gráfico de **shadcn/ui**.
- Razón: SVG accesible, responsive por contenedor, composición con React y
  estilos con tokens Tailwind.
- No se mezclan dos librerías de gráficos en el mismo frontend.
- Toda serie, eje y tooltip se configura con los tokens de la paleta.

## 2. Paleta de datos

| Rol | Color | Uso |
|---|---|---|
| Serie principal | `#131311` | Dato que se quiere leer primero |
| Serie secundaria | `#F9CB05` | Comparación, meta, período anterior |
| Serie negativa | `#D91816` | Pérdida, egreso, caída |
| Serie de referencia | `#6F6F67` | Promedio, proyección, serie neutra |
| Positivo | `#1E7A4B` | Solo cuando el signo es la información principal |
| Grilla | `#E4E2DC` | 1 px, discontinua |
| Ejes | `#6F6F67` | Texto de 11 px |
| Fondo del gráfico | `transparent` | Hereda la tarjeta blanca |
| Tooltip | `#131311` | Texto blanco, valor amarillo |

Reglas:

- Máximo 4 series visibles. Si hay más, se agrupan o se usa un selector.
- Una serie no cambia de color entre pantallas.
- El color no es el único diferenciador: se agregan etiquetas directas, formas
  de línea o patrones.
- No se usan degradados salvo el relleno de área al 20 %.

## 3. Tipos y cuándo usarlos

| Tipo | Cuándo | Cuándo no |
|---|---|---|
| Barras verticales | Comparar categorías o períodos discretos | Series de tiempo largas |
| Barras horizontales | Nombres largos, rankings (productos más vendidos) | Más de 8 categorías |
| Líneas | Evolución en el tiempo, tendencia | Categorías sin orden natural |
| Área | Acumulado o volumen en el tiempo | Comparar más de 2 series |
| Torta / dona | Composición de un total, máximo 5 porciones | Tendencias o muchas categorías |
| Sparkline | Tendencia dentro de un KPI | Lectura precisa de valores |
| Indicador / medidor | Avance hacia una meta única | Comparaciones múltiples |

### Reglas por tipo

- **Barras:** radio superior de 4 px, ancho máximo 48 px, separación 8 px.
- **Líneas:** 2 px, sin sombra, puntos de 3 px solo en hover.
- **Área:** línea de 2 px y relleno al 20 % de opacidad.
- **Dona:** grosor del 30 % del radio, separadores blancos de 2 px, total al
  centro. Máximo 5 porciones; el resto se agrupa en "Otros".
- **Sparkline:** sin ejes, sin grilla, sin leyenda, 32 px de alto.

## 4. Ejes y grilla

- Eje Y con máximo 5 marcas y formato abreviado (`$ 1,2 M`).
- Eje X con etiquetas de 11 px; si no entran, se rotulan cada 2 o se abrevian.
- La grilla es horizontal únicamente, discontinua y de 1 px.
- No se dibuja el eje vertical como línea; solo las marcas.
- El cero se marca cuando hay valores negativos.
- Las unidades van en el título o en el eje, no repetidas en cada etiqueta.
- No se usan ejes dobles salvo que sea imprescindible y esté documentado.

## 5. Leyendas y etiquetas

- Leyenda arriba a la izquierda o debajo del gráfico, 12 px.
- Cada ítem: punto o línea de 8 px + nombre.
- Se puede ocultar una serie haciendo clic en la leyenda, con estado visible.
- Las etiquetas directas se prefieren en barras horizontales y donas.
- No se rotulan todos los puntos de una línea: solo el último o el máximo.
- Los valores monetarios usan el formato local y `tabular-nums`.

## 6. Tooltips

- Fondo `#131311`, texto blanco, radio 8 px, padding 8 a 12 px.
- Título: categoría o fecha en 11 px, `#CFCCC4`.
- Valor: 13 px, peso 700, `#F9CB05`.
- Se muestra la serie, el valor y, si aplica, la variación.
- Aparecen al hover y al foco por teclado.
- En móvil, aparecen al tocar y se cierran al tocar afuera.
- Nunca tapan el dato que se está leyendo: se posicionan arriba o al costado.

## 7. Estadísticas e indicadores

- Un KPI se compone de etiqueta, valor, variación y contexto temporal.
- La variación se expresa con signo, porcentaje y período ("+12,4 % vs. mes
  anterior").
- El color de la variación depende del significado del negocio: una suba de
  egresos es roja aunque el número sea positivo.
- Los indicadores no usan gráficos decorativos. Si el gráfico no agrega lectura,
  se usa solo el número.
- Los datos del dashboard muestran el período en el encabezado.

## 8. Responsive

| Contexto | Comportamiento |
|---|---|
| Móvil | Un gráfico por fila, altura 180 a 220 px |
| Móvil con muchas categorías | Top 5 + "Otros" o scroll horizontal con indicador |
| Tablet | Dos gráficos por fila si son simples |
| Escritorio | Gráfico principal 8 columnas, secundario 4 |

- El gráfico se adapta al ancho del contenedor, no al de la ventana.
- Las etiquetas se acortan o rotulan antes de reducir la tipografía por debajo
  de 10 px.
- La leyenda baja debajo del gráfico en móvil.
- El tooltip se abre dentro del viewport.
- No se usan gráficos de 3D ni efectos de perspectiva.

## 9. Estados

| Estado | Presentación |
|---|---|
| Cargando | Skeleton con la silueta del gráfico |
| Sin datos | Mensaje centrado "Sin datos para el período" |
| Error | Mensaje y "Reintentar" |
| Serie oculta | Leyenda tachada y gráfico sin esa serie |
| Período vacío | Se explica el rango y se ofrece cambiarlo |

## 10. Accesibilidad

- Todo gráfico tiene `role="img"` y `aria-label` con el resumen.
- Se ofrece una tabla de datos equivalente, visible o en un `<details>`.
- Las series se diferencian por color y por forma o etiqueta.
- El tooltip es alcanzable por teclado.
- No se transmiten datos solo por color.
- El contraste de ejes y grilla cumple 3:1 contra el fondo.

## 11. Criterios de aceptación

- [ ] El tipo de gráfico respeta la tabla de selección.
- [ ] Máximo 4 series y 5 porciones de dona.
- [ ] El tooltip usa los tokens definidos.
- [ ] En móvil se lee sin zoom ni scroll horizontal.
- [ ] Existe tabla alternativa o resumen textual.
- [ ] Los gráficos no inventan colores fuera de la paleta.
