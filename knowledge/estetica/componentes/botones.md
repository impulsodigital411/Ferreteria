# Botones y variantes

Estado: `actual`. En React: `frontend/src/components/ui/button.tsx` con `cva`
y las variantes de este documento. En la demo clásica: `.btn`, `.btn.primary`,
`.btn.secondary`, `.btn.ghost`, `.btn.small`, `.btn.light`, `.btn.danger`,
`.btn.warn`, restilizados por el bloque `IDENTIDAD 0.0.04` de `styles.css`.

## 1. Apariencia

- Forma rectangular con radio `radius-md` (10 px).
- Sin sombra en reposo. Sombra `shadow-sm` solo en hover.
- Altura por tamaño, ancho según contenido o completo en formularios móviles.
- Ícono opcional de 16 px, separado 8 px del texto.
- Nunca solo ícono sin `aria-label`.

## 2. Dimensiones

| Tamaño | Alto | Padding horizontal | Tipografía | Ícono | Uso |
|---|---|---|---|---|---|
| `sm` | 32 px | 12 px | 12 px / 600 | 14 px | Acciones dentro de tablas y chips |
| `md` | 40 px | 16 px | 13 px / 600 | 16 px | Uso general |
| `lg` | 48 px | 20 px | 15 px / 600 | 18 px | Acción principal de formulario o login |
| `icon` | 40 x 40 px | 0 | — | 18 px | Cerrar, menú, filtro |
| `icon-mobile` | 44 x 44 px | 0 | — | 20 px | Barra superior móvil |

En móvil, todo botón de acción principal mide al menos 44 px de alto, aunque sea
`md` en escritorio.

## 3. Variantes

| Variante | Fondo | Texto | Borde | Uso |
|---|---|---|---|---|
| `primary` | `#131311` | `#FFFFFF` | transparente | Guardar, ingresar, confirmar |
| `accent` | `#F9CB05` | `#131311` | transparente | Acción destacada del dashboard, "Nueva venta" |
| `secondary` | `#FFFFFF` | `#131311` | `--border` | Cancelar, acciones alternativas |
| `outline` | transparente | `#131311` | `--border-strong` | Acciones en barras de herramientas |
| `ghost` | transparente | `#131311` | transparente | Acciones terciarias, ítems de menú |
| `destructive` | `#D91816` | `#FFFFFF` | transparente | Eliminar, anular |
| `destructive-ghost` | transparente | `#D91816` | `#F3C9C8` | Anular dentro de una fila |
| `link` | transparente | `#131311` subrayado | — | Navegación secundaria |

Reglas:

- Una pantalla tiene una sola acción `primary` o `accent` visible a la vez.
- `destructive` nunca se usa para "cancelar".
- Las acciones masivas usan `secondary` con conteo: "Anular 3".
- El amarillo no se usa en dos botones contiguos.

## 4. Tipografía

- `font-weight: 600`.
- Sin mayúsculas sostenidas.
- Sin `letter-spacing` extra.
- Texto corto: verbo + objeto ("Guardar cambios", "Nueva venta").
- No se usan puntos suspensivos salvo en acciones que abren un diálogo.

## 5. Estados

| Estado | Cambio visual |
|---|---|
| Default | Fondo y texto de la variante |
| Hover | `primary` → `#2A2A26`; `accent` → `#E3B804`; `secondary` → `--surface-soft`; sombra `shadow-sm` |
| Active | `transform: scale(.98)`, sin sombra |
| Focus | Anillo `#F9CB05` de 2 px + borde `#131311` de 2 px, offset 2 px |
| Disabled | `opacity: .45`, `cursor: not-allowed`, sin hover |
| Loading | Spinner de 16 px, texto "Guardando...", ancho estable, `aria-busy` |
| Selected | Borde `#131311` de 2 px y fondo `--surface-soft` |

La transición dura 150 ms con `ease-out`. Con `prefers-reduced-motion` se elimina
el `transform`.

## 6. Responsive

| Contexto | Comportamiento |
|---|---|
| Móvil | Acción principal a ancho completo; secundarias en fila de 2 o en menú |
| Tablet | Fila de acciones con `gap: 8px` |
| Escritorio | Ancho según contenido, alineadas a la derecha del encabezado |
| Barra fija inferior | Acción principal ocupa todo el ancho, con `padding-bottom: env(safe-area-inset-bottom)` |

Nunca se achica un botón por debajo de 44 px de alto en móvil. Si no entran dos
botones, se apilan.

## 7. Implementación de referencia

```tsx
<Button variant="primary" size="md">Guardar cambios</Button>
<Button variant="accent" size="lg" className="w-full sm:w-auto">Nueva venta</Button>
<Button variant="destructive-ghost" size="sm" aria-label="Anular venta">Anular</Button>
```

## 8. Accesibilidad

- Elemento `button` real, nunca `div` clicable.
- `type="button"` por defecto; `type="submit"` solo dentro de un formulario.
- `aria-label` cuando el contenido es solo un ícono.
- `aria-busy="true"` y `disabled` durante el envío.
- El foco se mantiene visible aunque el botón esté en una fila de tabla.
- El texto del botón describe la acción, no "OK" ni "Aceptar" cuando hay dos
  acciones posibles.

## 9. Criterios de aceptación

- [ ] La altura mínima táctil es 44 px en móvil.
- [ ] Cada pantalla tiene una sola acción primaria.
- [ ] Los estados hover, focus, active y disabled están implementados.
- [ ] El botón de carga no cambia de ancho.
- [ ] No hay botones con estilos ad hoc fuera del componente.
