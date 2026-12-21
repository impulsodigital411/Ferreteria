# Estados de interacción

Estado: `objetivo`. Se aplica a todos los componentes interactivos.

## 1. Catálogo de estados

| Estado | Cuándo | Regla visual |
|---|---|---|
| Default | Reposo | Tokens base del componente |
| Hover | Puntero encima (solo dispositivos con hover) | Cambio de superficie o sombra, 150 ms |
| Focus | Teclado o foco programático | Anillo amarillo + borde negro, siempre visible |
| Active / pressed | Mientras se presiona | `scale(.98)` o cambio de tono, sin sombra |
| Selected | Elemento elegido | Borde negro 2 px o barra amarilla |
| Disabled | No disponible | `opacity: .45`, `cursor: not-allowed` |
| Loading | Operación en curso | Spinner, `aria-busy`, tamaño estable |
| Error | Validación o fallo | Rojo + texto explicativo |
| Success | Operación completada | Verde + texto, nunca solo color |
| Empty | Sin datos | Mensaje, contexto y acción de salida |
| Read-only | Visible, no editable | Fondo suave, sin borde de foco |

## 2. Duraciones y curvas

| Token | Valor | Uso |
|---|---|---|
| `duration-fast` | 100 ms | Cambio de color en hover |
| `duration-base` | 150 ms | Botones, inputs, tabs |
| `duration-slow` | 200 ms | Apertura de dropdown, toast |
| `duration-modal` | 240 ms | Modal y bottom sheet |
| `ease-out` | `cubic-bezier(.2, .8, .2, 1)` | Entradas |
| `ease-in-out` | `cubic-bezier(.4, 0, .2, 1)` | Movimientos |

Con `prefers-reduced-motion: reduce` se eliminan transformaciones y se deja solo
el cambio de opacidad o color.

## 3. Feedback

| Acción | Feedback |
|---|---|
| Guardar | Toast "Cambios guardados" + cierre del modal |
| Eliminar/anular | Confirmación previa + toast con opción "Deshacer" si es posible |
| Error de red | Toast rojo con "Reintentar" |
| Búsqueda sin resultados | Estado vacío dentro del contenedor |
| Carga inicial | Skeleton, no spinner de pantalla completa salvo login |
| Acción en curso | Spinner en el botón que la disparó |

Los toasts duran 4 segundos, se apilan hasta 3 y se anuncian con `aria-live`.

## 4. Foco y teclado

- `Tab` recorre solo elementos interactivos.
- `Shift+Tab` retrocede.
- `Enter` activa el elemento enfocado; en textarea inserta salto de línea.
- `Espacio` activa checkbox, radio y botones.
- `Esc` cierra modal, dropdown o bottom sheet.
- Las flechas navegan tabs, radios y menús.
- Nunca se usa `tabindex` mayor a 0.
- El foco inicial de una página va al título principal o al primer control.

## 5. Estados de carga

- Skeleton con la forma del contenido final, no bloques genéricos.
- No se muestra un skeleton durante menos de 200 ms: se evita el parpadeo.
- Si la carga supera 2 segundos, se agrega texto "Cargando...".
- Si falla, se reemplaza el skeleton por error con reintento.
- Los botones mantienen su ancho durante la carga.

## 6. Estados vacíos

Todo estado vacío responde tres preguntas:

1. Qué pasó ("Todavía no hay ventas registradas").
2. Por qué ("Las ventas aparecen al cobrar desde el punto de venta").
3. Qué hacer ("Nueva venta" o "Limpiar filtros").

Nunca se deja un panel en blanco sin explicación.

## 7. Estados de error

- Error de campo: borde rojo, mensaje debajo, foco al primer error.
- Error de bloque: borde rojo suave, mensaje y acción "Reintentar".
- Error de página: título, explicación, código de correlación y salida.
- Error de permiso: explicar el rol necesario, no mostrar "403".
- Nunca se muestra un stack trace al usuario.

## 8. Criterios de aceptación

- [ ] Todo elemento interactivo tiene los estados default, hover, focus, active y
      disabled.
- [ ] El foco es visible en cualquier superficie.
- [ ] Las animaciones respetan `prefers-reduced-motion`.
- [ ] Los estados vacíos y de error ofrecen una salida.
- [ ] El feedback no depende solo del color.
