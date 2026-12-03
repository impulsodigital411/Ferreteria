# Componentes — índice

Cada componente tiene una ficha con apariencia, dimensiones, colores,
tipografía, variantes, estados, comportamiento responsive y criterios de
aceptación.

| Componente | Ficha | shadcn/ui de referencia |
|---|---|---|
| Botones y variantes | [botones.md](botones.md) | `Button` |
| Inputs y formularios | [inputs-formularios.md](inputs-formularios.md) | `Input`, `Label`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Textarea` |
| Tablas y paginación | [tablas-paginacion.md](tablas-paginacion.md) | `Table`, `Pagination`, `DropdownMenu` |
| Tarjetas y paneles | [tarjetas-paneles.md](tarjetas-paneles.md) | `Card`, `Badge`, `Separator` |
| Modales y ventanas | [modales-ventanas.md](modales-ventanas.md) | `Dialog`, `AlertDialog`, `Sheet`, `Drawer` |
| Menús y navegación | [menus-navegacion.md](menus-navegacion.md) | `NavigationMenu`, `Tabs`, `Breadcrumb`, `DropdownMenu` |
| Estados de interacción | [estados-de-interaccion.md](estados-de-interaccion.md) | Transversal a todos |

## Reglas comunes

1. Un componente nuevo se crea solo si no existe uno que resuelva el caso.
2. Se extiende por variante o composición, nunca copiando el archivo y
   cambiándole el color.
3. Toda variante nueva se documenta en la ficha y en `CHANGELOG.md`.
4. Los componentes consumen tokens; no llevan HEX ni medidas arbitrarias.
5. Todo componente interactivo tiene: default, hover, focus, active, disabled,
   loading si aplica, error si aplica y estado vacío si aplica.
6. Toda área táctil mide al menos 44 x 44 px en móvil.
7. Todo componente se valida en 360, 390, 768 y 1280 px como mínimo.

## Nomenclatura

- Componentes en PascalCase: `StatCard`, `SalesTable`, `PaymentDialog`.
- Variantes en minúscula: `primary`, `secondary`, `accent`, `destructive`,
  `ghost`, `outline`, `link`.
- Tamaños: `sm`, `md`, `lg`.
- Estados booleanos: `isLoading`, `isDisabled`, `hasError`.

## Prohibido

- Crear un botón con estilos propios dentro de una pantalla.
- Usar `div` con `onClick` en lugar de `button`.
- Duplicar un modal para cambiar el título.
- Ocultar un componente en móvil sin ofrecer una alternativa funcional.
