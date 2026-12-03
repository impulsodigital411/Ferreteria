# Menús y navegación

Estado: `objetivo` · Hoy: sidebar con `data-section` en `index.html:62-106`,
grupos plegables en `styles.css` (bloque "Sidebar agrupado v0.5") y navegación
móvil apilada en `@media(max-width:780px)`.

## 1. Navegación de escritorio

| Propiedad | Valor |
|---|---|
| Sidebar | 240 a 260 px de ancho, fondo `#131311` |
| Padding | 20 px |
| Ítem | 40 px de alto, radio 8 px, 13 px de texto |
| Ícono | 18 px, separado 10 px |
| Ítem normal | Texto `#D4D1C9` |
| Hover | Fondo `#2A2A26`, texto `#FFFFFF` |
| Activo | Fondo `#2A2A26`, texto `#FFFFFF`, barra amarilla de 3 px a la izquierda |
| Grupo | Título 12 px, peso 700, chevron a la derecha |
| Footer | Tarjeta de usuario y versión, ancladas abajo |
| Scroll | Propio, con la barra documentada en `scrolls/README.md` |

Reglas:

- Solo un ítem activo por vez.
- El grupo del ítem activo se abre automáticamente.
- El estado plegado se conserva durante la sesión.
- La versión se lee de `/VERSION`; nunca se escribe a mano.
- El sidebar no se colapsa a solo íconos sin una decisión documentada.

## 2. Barra superior de escritorio

| Propiedad | Valor |
|---|---|
| Alto | 64 a 72 px |
| Fondo | `#FFFFFF` con borde inferior `--border` |
| Título | 20 a 24 px, peso 700 |
| Acciones | A la derecha, `gap: 8px` |
| Estado del sistema | Punto verde de 7 px + texto de 11 px |
| Sticky | Sí, con `backdrop-filter: blur(12px)` |

En móvil, la barra superior se reduce a 56 px: título de pantalla, botón de menú
y una acción principal como máximo.

## 3. Navegación móvil

| Elemento | Especificación |
|---|---|
| Barra inferior | 4 a 5 destinos, 64 px de alto + safe area |
| Ítem | Ícono 22 px + etiqueta 10 a 11 px |
| Activo | Ícono y texto `#131311`, indicador amarillo de 3 px arriba |
| Inactivo | `#6F6F67` |
| Área táctil | 44 x 44 px mínimo, ancho completo del ítem |
| Menú completo | `Sheet` lateral desde la izquierda |
| Botón de menú | 44 x 44 px en la barra superior |

Destinos sugeridos de la barra inferior: Inicio, Ventas, Productos, Caja y Más.
"Más" abre el resto de los módulos.

Reglas:

- La barra inferior no se oculta al scrollear si contiene la navegación principal.
- El contenido reserva `padding-bottom: calc(64px + env(safe-area-inset-bottom))`.
- No se usan menús que dependan de hover en móvil.
- El botón "Atrás" del sistema/navegador debe funcionar.

## 4. Tabs

- Se usan para vistas hermanas de una misma página, no para navegación global.
- Altura 40 px, indicador inferior amarillo de 2 px.
- En móvil, si hay más de 4 tabs, se vuelven scroll horizontal con indicador de
  degradado, nunca se comprimen.
- El tab activo tiene `aria-selected="true"` y se navega con flechas.

## 5. Breadcrumbs

- Solo en escritorio y en páginas de detalle con más de un nivel.
- 12 px, `--muted-foreground`; el último elemento es texto, no enlace.
- Se ocultan en móvil si el título de página ya da contexto.

## 6. Dropdowns

- Se abren al hacer clic, no solo al pasar el mouse.
- Ancho mínimo 180 px, máximo 320 px.
- Ítem de 36 a 40 px de alto.
- Acción destructiva separada por un `Separator` y en rojo.
- Cierran con `Esc` y al hacer clic afuera.
- En móvil, si el menú tiene más de 6 ítems, se usa un bottom sheet.

## 7. Estados

| Estado | Presentación |
|---|---|
| Activo | Barra amarilla + texto blanco/negro |
| Hover | Fondo `--surface-soft` o `#2A2A26` |
| Focus | Anillo amarillo visible |
| Disabled | `opacity: .45`, sin interacción |
| Colapsado | Chevron rotado, submenú oculto |

## 8. Accesibilidad

- Se usa `nav` con `aria-label`.
- El ítem activo lleva `aria-current="page"`.
- Los grupos plegables usan `aria-expanded` y `aria-controls`.
- El orden del DOM coincide con el orden visual.
- Se puede recorrer toda la navegación con teclado.
- El foco no queda atrapado en el sidebar.

## 9. Criterios de aceptación

- [ ] En móvil existe navegación principal sin depender del sidebar.
- [ ] El ítem activo se identifica sin ambigüedad.
- [ ] Los ítems táctiles miden al menos 44 px.
- [ ] El contenido no queda tapado por la barra inferior.
- [ ] La versión del sidebar se lee de `/VERSION`.
