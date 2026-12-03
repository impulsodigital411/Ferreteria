# Tarjetas y paneles

Estado: `objetivo` · Hoy: `.stat-card`, `.panel` en `styles.css:30-31`.

## 1. Tarjeta base

| Propiedad | Valor |
|---|---|
| Fondo | `#FFFFFF` |
| Borde | `1 px --border` |
| Radio | `14 px` (`--radius`) |
| Sombra | `shadow-md` |
| Padding | 16 px móvil, 20 a 24 px escritorio |
| Separación entre tarjetas | 12 px móvil, 16 px escritorio |
| Título | 16 px, peso 600 |
| Descripción | 13 px, `--muted-foreground` |

Una tarjeta contiene un solo tema. Si necesita dos títulos, son dos tarjetas o
una tarjeta con separador interno.

## 2. Tarjeta de KPI

| Elemento | Especificación |
|---|---|
| Etiqueta | 11 px, peso 600, mayúsculas, `--muted-foreground` |
| Valor | 28 a 32 px, peso 700, `--foreground`, `tabular-nums` |
| Variación | Badge 11 px: verde con `+`, rojo con `-`, neutro con `=` |
| Contexto | 11 px, `--muted-foreground` ("vs. ayer") |
| Ícono | 18 px, opcional, `--muted-foreground` |
| Sparkline | Opcional, 32 px de alto, sin ejes |

Reglas:

- El valor es lo más grande de la tarjeta.
- La etiqueta no se parte en dos líneas si se puede evitar.
- No se usan más de dos colores en una tarjeta de KPI.
- La variación siempre incluye signo y texto, no solo flecha.
- En móvil, las tarjetas críticas ocupan el ancho completo y las secundarias
  media fila.

## 3. Panel con encabezado

```
+--------------------------------------------------+
| Título                        [acción] [acción]  |
| Descripción breve                                |
+--------------------------------------------------+
| contenido                                        |
+--------------------------------------------------+
```

- El encabezado tiene el título a la izquierda y las acciones a la derecha.
- En móvil, las acciones bajan debajo del título si no entran.
- El título nunca se trunca.
- El panel puede tener un footer con una acción secundaria ("Ver todo").

## 4. Jerarquía visual

| Nivel | Superficie | Uso |
|---|---|---|
| 1 | `--background` | Fondo de página |
| 2 | `#FFFFFF` + borde | Tarjeta o panel |
| 3 | `--surface-soft` | Sub-bloque dentro de una tarjeta |
| 4 | `--muted` | Chip, skeleton, zona deshabilitada |

No se anidan más de dos superficies. Una tarjeta dentro de una tarjeta dentro de
otra tarjeta es un error de diseño.

## 5. Badges y estados

| Variante | Fondo | Texto | Uso |
|---|---|---|---|
| `neutral` | `--muted` | `#56564F` | Sin estado, borrador |
| `success` | `#E8F3EC` | `#1E7A4B` | Pagada, activo, ingreso |
| `warning` | `#FEF6D6` | `#6B5300` | Stock bajo, pendiente |
| `danger` | `#FDECEB` | `#B01210` | Anulada, vencida, error |
| `info` | `#F2F1ED` | `#131311` | Informativo |

Radio `9999 px`, padding `4px 8px`, 10 a 11 px, peso 600. Siempre con texto.

## 6. Tarjetas de módulo en móvil

- Se apilan a una columna.
- El encabezado de la tarjeta es visible sin scroll dentro de la tarjeta.
- El contenido largo se corta con "Ver más", no con truncado silencioso.
- Las acciones se mantienen al final del contenido.
- No se usan tarjetas con altura fija: crecen con el contenido.

## 7. Estados

| Estado | Presentación |
|---|---|
| Cargando | Skeleton con la forma del contenido |
| Vacío | Texto breve y acción cuando corresponde |
| Error | Borde rojo, mensaje y reintento |
| Deshabilitado | `opacity: .6`, sin interacción |

## 8. Accesibilidad

- Si la tarjeta es clicable, el encabezado contiene un enlace real.
- No se usa `onClick` en el contenedor si hay acciones dentro.
- El contraste de textos secundarios cumple 4.5:1.
- Las tarjetas no dependen del hover para mostrar información esencial.

## 9. Criterios de aceptación

- [ ] Todas las tarjetas comparten radio, borde, sombra y padding.
- [ ] El valor del KPI es el elemento más prominente.
- [ ] No hay anidamiento excesivo de superficies.
- [ ] En móvil las tarjetas no tienen scroll interno.
- [ ] Los badges incluyen texto además del color.
