# Layout

Estado: `objetivo` · Hoy: `.app-view` con grilla `250px + 1fr`, `.topbar` de
82 px y `.content` con 24 px (`styles.css:24-29`).

## 1. Shell de escritorio

```
+------------+-----------------------------------------------+
|            |  barra superior 64-72 px                      |
|  sidebar   +-----------------------------------------------+
|  240-260   |                                               |
|  px        |  contenido  max 1440 px, padding 24-32 px      |
|            |                                               |
|  footer    |  hero / KPIs / gráficos / listados             |
+------------+-----------------------------------------------+
```

| Zona | Medida |
|---|---|
| Sidebar | 248 px (240 a 260) |
| Barra superior | 64 px (64 a 72) |
| Contenido máximo | 1440 px |
| Padding de contenido | 24 px en 1024-1439; 32 px en >= 1440 |
| Separación entre bloques | 24 px |
| Grilla | 12 columnas, gap 24 px |

El sidebar es fijo y scrolleable de forma independiente. La barra superior es
sticky. El contenido es la única zona con scroll de página.

## 2. Shell de tablet

- Sidebar colapsado a un `Sheet` que se abre con un botón de menú.
- Contenido a ancho completo con padding de 24 px.
- Grilla de 8 columnas.
- KPIs en 2 columnas.
- Gráficos apilados o en 2 columnas si son simples.

## 3. Shell de móvil

```
+--------------------------------+
| barra superior 56 px    [menu] |
+--------------------------------+
| contenido, padding 16 px       |
|                                |
| tarjetas apiladas              |
|                                |
+--------------------------------+
| nav inferior 64 px + safe area |
+--------------------------------+
```

- Sin sidebar visible.
- Barra superior con título y una acción.
- Navegación principal en barra inferior.
- Contenido a una columna.
- `padding-bottom` reservado para la barra inferior.

## 4. Estructura del dashboard

Orden recomendado, de arriba hacia abajo:

1. Encabezado de página con título, período y acción principal.
2. Cuatro tarjetas de KPI: ventas, facturación, ingresos, egresos o saldo.
3. Gráfico principal de evolución (8 columnas) + panel de composición o ranking
   (4 columnas).
4. Indicadores secundarios: stock bajo, productos más vendidos, medios de pago.
5. Movimientos recientes.
6. Accesos rápidos a módulos.

En móvil:

1. Título y acción principal.
2. Dos KPI críticos a ancho completo o en 2 columnas.
3. Gráfico principal.
4. Resto de KPI en 2 columnas.
5. Listados y accesos.

No se muestra todo con la misma jerarquía. Primero el dato que el dueño necesita
al abrir la app, después el detalle.

## 5. Encabezados

| Nivel | Escritorio | Móvil |
|---|---|---|
| Página | 24 px, peso 700, descripción 14 px | 20 px, descripción 13 px |
| Sección | 18 px, peso 600 | 16 px, peso 600 |
| Panel | 16 px, peso 600 | 15 px, peso 600 |
| Sub-bloque | 13 px, peso 600, mayúsculas | Igual |

El encabezado de página incluye, cuando aplica:

- Título.
- Descripción breve.
- Período o filtro global.
- Acción principal.
- Estado de actualización ("Actualizado hace 2 min").

## 6. Distribución de contenido

- Una idea por bloque.
- El bloque más importante ocupa más ancho, no solo más alto.
- Las acciones se ubican donde se usan: las de página arriba, las de fila en la
  fila, las de formulario al final.
- Los paneles laterales no superan 1/3 del ancho.
- No se usan tres columnas de contenido denso en 1024 px.
- El espacio vacío se usa para separar grupos, no para centrar todo.

## 7. Responsive

| Rango | Columnas | Sidebar | Padding |
|---|---|---|---|
| < 640 | 4 | Oculto + barra inferior | 16 px |
| 640-767 | 4 | Oculto + barra inferior | 16 px |
| 768-1023 | 8 | Sheet | 24 px |
| 1024-1439 | 12 | Fijo 248 px | 24 px |
| >= 1440 | 12 | Fijo 248 px | 32 px, contenido centrado |

## 8. Reglas

- Ningún módulo define su propio shell: todos usan el layout compartido.
- El título de la página se toma de la navegación, no se duplica.
- El contenido nunca excede el ancho de pantalla.
- El scroll horizontal se elimina en el body.
- La barra superior no tapa el contenido: se compensa con `scroll-padding-top`.
- El layout debe funcionar a 360, 390, 414, 768, 1024, 1280 y 1536 px.

## 9. Criterios de aceptación

- [ ] El shell es el mismo en todos los módulos.
- [ ] En móvil no hay sidebar visible ni scroll horizontal.
- [ ] La barra inferior no tapa contenido.
- [ ] El dashboard prioriza KPIs y gráfico principal.
- [ ] El contenido se centra y limita a 1440 px en pantallas grandes.
