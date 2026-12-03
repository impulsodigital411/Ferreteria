# Scrolls

Estado: `objetivo`. Hoy el proyecto no define estilos de scrollbar; el navegador
usa los del sistema. Esta ficha fija el criterio para el frontend React.

## 1. Objetivo

Que el desplazamiento sea visible, consistente y cómodo, sin robar atención ni
romper la identidad. La barra es parte de la interfaz, no un detalle del sistema
operativo.

## 2. Dimensiones

| Contexto | Grosor | Largo mínimo del pulgar |
|---|---|---|
| Scroll vertical de página | 10 px | 32 px |
| Scroll vertical de panel o tabla | 8 px | 28 px |
| Scroll horizontal | 8 px | 40 px |
| Móvil (vertical y horizontal) | 6 px | 24 px |

En pantallas táctiles la barra puede ser más fina porque el gesto es el canal
principal, pero nunca se oculta por completo en un contenedor con contenido
scrolleable.

## 3. Colores

| Elemento | Color |
|---|---|
| Track | `transparent` |
| Track en hover del contenedor | `rgba(19,19,17,.04)` |
| Pulgar | `rgba(19,19,17,.22)` |
| Pulgar hover | `rgba(19,19,17,.38)` |
| Pulgar active | `#F9CB05` |
| Pulgar sobre fondo oscuro | `rgba(255,255,255,.28)` |
| Pulgar sobre fondo oscuro hover | `rgba(255,255,255,.45)` |

El pulgar activo amarillo indica que el usuario está desplazando. No se usa
amarillo en reposo para no competir con las acciones.

## 4. Forma

- Radio `9999 px`.
- Borde transparente de 2 px con `background-clip: content-box` para dar aire.
- Sin flechas ni botones en los extremos.
- Sin sombra.
- Esquinas del track sin redondear.

## 5. Comportamiento

- El scroll vertical de la página usa la barra del navegador estilizada.
- Los paneles con scroll interno muestran su propia barra solo cuando el
  contenido excede la altura.
- No se anidan dos contenedores con scroll vertical en el mismo eje.
- El scroll horizontal se reserva para tablas en escritorio, tabs y carruseles.
- Al abrir un modal se bloquea el scroll del body y se conserva la posición.
- Al cerrar, se restaura la posición sin salto.
- `overscroll-behavior: contain` en modales y paneles para no encadenar el scroll.
- En iOS se usa `-webkit-overflow-scrolling: touch` solo si es necesario; el
  comportamiento nativo es la referencia.

## 6. Estados

| Estado | Cambio |
|---|---|
| Reposo | Pulgar al 22 % de opacidad |
| Hover del contenedor | Track apenas visible, pulgar al 30 % |
| Hover del pulgar | Pulgar al 38 % |
| Arrastrando | Pulgar amarillo |
| Contenido no scrolleable | Sin barra, sin espacio reservado |

## 7. Compatibilidad

| Navegador | Implementación |
|---|---|
| Chrome, Edge, Safari | `::-webkit-scrollbar` y variantes |
| Firefox | `scrollbar-width: thin` y `scrollbar-color` |
| Safari iOS | Barra superpuesta del sistema; se respeta y se prueba el contraste |
| Navegadores sin soporte | Barra nativa; el layout no depende del grosor |

Reglas:

- No se usa `overflow: hidden` para "arreglar" un scroll horizontal: se corrige
  el ancho del contenido.
- No se usa `scrollbar-gutter: stable` en contenedores pequeños; sí en el
  contenedor principal para evitar saltos al aparecer la barra.
- El estilizado nunca debe impedir el scroll por teclado, rueda o gesto.

## 8. Especificación CSS de referencia

```css
/* Global */
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(19, 19, 17, .22) transparent;
}

/* WebKit */
::-webkit-scrollbar {
  width: 10px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(19, 19, 17, .22);
  border: 2px solid transparent;
  background-clip: content-box;
  border-radius: 9999px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(19, 19, 17, .38);
  background-clip: content-box;
}

::-webkit-scrollbar-thumb:active {
  background: #F9CB05;
  background-clip: content-box;
}

/* Contenedor con scroll interno */
.scroll-area {
  overflow: auto;
  overscroll-behavior: contain;
}
```

## 9. Uniformidad

- Todas las tablas, paneles, modales y listados usan la misma barra.
- El sidebar oscuro usa la variante clara.
- No se mezclan barras del sistema y barras personalizadas en la misma pantalla.
- La barra horizontal de una tabla aparece solo si la tabla no se convirtió en
  tarjetas.

## 10. Criterios de aceptación

- [ ] La barra se ve en Chrome, Edge, Firefox y Safari.
- [ ] El pulgar es arrastrable y tiene estados hover y active.
- [ ] No hay scroll horizontal en el body a 360 px.
- [ ] Los modales no encadenan el scroll del fondo.
- [ ] La barra del sidebar tiene contraste suficiente sobre negro.
