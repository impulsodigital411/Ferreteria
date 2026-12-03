# Bordes, radios y sombras

Estado: `objetivo` para React · referencia actual en `styles.css:1-6` y reglas
`.stat-card`, `.panel`, `.modal-card`.

## 1. Bordes

| Token | Valor | Uso |
|---|---|---|
| `border-width` | 1 px | Estándar en tarjetas, inputs, tablas |
| `border-width-strong` | 2 px | Foco de input, selección activa |
| `--border` | `#E4E2DC` | Borde por defecto |
| `--border-strong` | `#CFCCC4` | Hover, separadores fuertes |
| `--primary` | `#131311` | Borde de foco y de elementos activos |
| `--destructive` | `#D91816` | Borde de error |

Reglas:

- No se usan bordes de más de 2 px.
- Un elemento con sombra no necesita borde fuerte; se elige uno de los dos.
- Las tablas usan borde exterior de 1 px y separadores internos de 1 px.
- Los bordes del sidebar son `#000000` a 1 px o el mismo negro de fondo.

## 2. Radios

| Token | Valor | Tailwind | Uso |
|---|---|---|---|
| `radius-xs` | 6 px | `rounded-md` | Chips pequeños, tags |
| `radius-sm` | 8 px | `rounded-lg` | Botones pequeños, celdas de acción |
| `radius-md` | 10 px | `rounded-[10px]` | Inputs, botones estándar |
| `radius-lg` | 12 px | `rounded-xl` | Bloques internos, badges grandes |
| `radius-xl` | 14 px | `rounded-2xl` | Tarjetas y paneles (radio base) |
| `radius-2xl` | 16 a 18 px | `rounded-[18px]` | Modales y diálogos |
| `radius-3xl` | 20 px | `rounded-[20px]` | Login, bottom sheet |
| `radius-full` | 9999 px | `rounded-full` | Badges tipo pill, avatares, scrollbar |

Reglas:

- Un mismo contenedor usa un solo radio.
- El radio interior de un hijo es menor o igual al del padre.
- Los botones dentro de una tarjeta no heredan el radio de la tarjeta: usan su
  propio token.
- En móvil, los modales tipo bottom sheet usan `20px` arriba y `0` abajo.

## 3. Sombras

| Token | Valor | Uso |
|---|---|---|
| `shadow-none` | `none` | Tarjetas planas sobre fondo blanco |
| `shadow-sm` | `0 1px 2px rgba(19,19,17,.05)` | Inputs, botones elevados |
| `shadow-md` | `0 4px 14px rgba(19,19,17,.06)` | Tarjetas y paneles |
| `shadow-lg` | `0 12px 34px rgba(19,19,17,.08)` | Modales, dropdowns |
| `shadow-xl` | `0 24px 60px rgba(19,19,17,.12)` | Overlays principales |
| `shadow-focus` | `0 0 0 2px #FFFFFF, 0 0 0 4px #F9CB05` | Foco en fondo claro |
| `shadow-focus-dark` | `0 0 0 2px #131311, 0 0 0 4px #F9CB05` | Foco en fondo oscuro |

Reglas:

- La elevación indica jerarquía temporal: modal > dropdown > tarjeta.
- No se apilan sombras. Una tarjeta con `shadow-md` no lleva además borde
  `--border-strong`.
- La sombra nunca es el único separador: tiene que existir un borde o un cambio
  de superficie.
- Las sombras usan el negro de marca con alfa, nunca negro puro ni azul.
- En modo de alto contraste del sistema, se prioriza el borde y se reduce la
  sombra.

## 4. Foco

El foco debe verse en cualquier superficie.

| Superficie | Anillo |
|---|---|
| Blanca o clara | Borde `#131311` de 2 px + halo `#F9CB05` de 2 px |
| Negra (sidebar, botón primario) | Halo `#F9CB05` de 2 px con offset 2 px |
| Amarilla | Borde `#131311` de 2 px |

Nunca se usa `outline: none` sin reemplazo visible.

## 5. Criterios de aceptación

- [ ] Radios y sombras salen de la tabla.
- [ ] El foco se ve sobre fondo blanco, negro y amarillo.
- [ ] No hay sombras de colores.
- [ ] Las tarjetas mantienen un único lenguaje de elevación.
- [ ] Los modales usan `shadow-lg` o `shadow-xl`, no ambos.
