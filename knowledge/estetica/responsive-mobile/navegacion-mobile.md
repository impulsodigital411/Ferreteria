# Navegación móvil

Estado: `objetivo` · Hoy la navegación móvil es el sidebar apilado arriba del
contenido (`@media(max-width:780px)` en `styles.css:42`), lo que obliga a
scrollear para llegar al contenido.

## 1. Estructura

```
+--------------------------------+
| [menu]  Título        [acción] |  56 px
+--------------------------------+
|                                |
|  contenido                     |
|                                |
+--------------------------------+
| Inicio Ventas Productos Caja Más|  64 px + safe area
+--------------------------------+
```

## 2. Barra superior

| Elemento | Especificación |
|---|---|
| Alto | 56 px |
| Fondo | `#FFFFFF`, borde inferior `--border` |
| Título | 18 px, peso 700, una línea |
| Botón de menú | 44 x 44 px, ícono 22 px |
| Acción | Máximo una, 44 x 44 px |
| Sticky | Sí, `top: 0` |

El título se acorta con elipsis solo si es inevitable. No se muestran dos
acciones en la barra: la segunda va al menú.

## 3. Barra inferior

| Propiedad | Valor |
|---|---|
| Alto | 64 px + `env(safe-area-inset-bottom)` |
| Fondo | `#FFFFFF`, borde superior `--border` |
| Destinos | 4 o 5 |
| Ítem | Columna ícono + etiqueta |
| Ícono | 22 px |
| Etiqueta | 10 a 11 px |
| Activo | `#131311`, indicador amarillo de 3 px arriba |
| Inactivo | `#6F6F67` |
| Área táctil | Ancho del ítem x 44 px mínimo |
| Posición | `fixed`, `bottom: 0` |

Destinos recomendados:

1. Inicio (dashboard).
2. Ventas (POS e historial).
3. Productos (inventario).
4. Caja.
5. Más (sheet con el resto de los módulos).

Reglas:

- La barra no se oculta al scrollear.
- El contenido reserva espacio: `padding-bottom: calc(64px + safe-area + 16px)`.
- El ítem activo se marca con `aria-current="page"`.
- No se usa un botón flotante que tape la barra.

## 4. Menú completo (Sheet)

- Se abre desde el botón de menú de la barra superior.
- Ancho: 85 % de la pantalla, máximo 320 px.
- Fondo `#131311`, texto claro.
- Incluye todos los módulos agrupados, el usuario y la versión.
- Se cierra con el botón, con `Esc`, con swipe hacia la izquierda o tocando el
  overlay.
- El foco queda atrapado mientras está abierto.
- El scroll del fondo se bloquea.

## 5. Navegación de retorno

- El botón físico/gesto de atrás debe volver a la pantalla anterior.
- Los filtros y la página se conservan en la URL.
- Si se abre un detalle, la URL cambia; volver restaura el listado.
- No se usan modales que rompan el historial sin ofrecer cierre.

## 6. Safe areas

```css
.app-shell {
  padding-bottom: env(safe-area-inset-bottom);
}

.bottom-nav {
  padding-bottom: env(safe-area-inset-bottom);
  height: calc(64px + env(safe-area-inset-bottom));
}

.top-bar {
  padding-top: env(safe-area-inset-top);
}
```

- El contenido no queda debajo del notch ni de la barra de gestos.
- En PWA standalone se siguen respetando.
- Se prueba en un dispositivo con notch real o simulado.

## 7. Transiciones

- El sheet entra en 200 ms con `ease-out`.
- El cambio de sección no hace flash blanco.
- Se conserva la posición de scroll al volver a un listado.
- Con `prefers-reduced-motion`, la apertura es instantánea.

## 8. Criterios de aceptación

- [ ] La navegación principal está siempre accesible con una mano.
- [ ] El contenido no queda tapado por la barra inferior.
- [ ] El botón de menú mide 44 x 44 px.
- [ ] El sheet se cierra con gesto, botón y teclado.
- [ ] La URL refleja la pantalla y los filtros.
- [ ] Se respetan las safe areas.
