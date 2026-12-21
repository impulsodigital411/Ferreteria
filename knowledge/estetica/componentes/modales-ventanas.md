# Modales y ventanas

Estado: `objetivo` · Hoy: `.modal`, `.modal-card`, `.icon-btn` en
`styles.css:37`; el modal de venta usa `.sale-dialog` en `styles.css:109-112` y
el escáner ocupa pantalla completa en móvil (`styles.css`, bloque ESCANER).

## 1. Tipos

| Tipo | Uso | Componente |
|---|---|---|
| Diálogo | Formulario corto, detalle de registro | `Dialog` |
| Confirmación | Acción destructiva o irreversible | `AlertDialog` |
| Panel lateral | Filtros, detalle extendido en escritorio | `Sheet` |
| Bottom sheet | Filtros y acciones en móvil | `Drawer` |
| Pantalla completa | POS, escáner, flujo complejo | `Dialog` a pantalla completa |

## 2. Apariencia

| Propiedad | Escritorio | Móvil |
|---|---|---|
| Ancho | `min(680px, 90vw)` · variante wide `820px` | 100 % |
| Alto máximo | 90 vh | 92 dvh |
| Radio | 16 a 18 px | 20 px arriba, 0 abajo |
| Fondo | `#FFFFFF` | `#FFFFFF` |
| Overlay | `rgba(19,19,17,.56)` + `blur(2px)` | Igual |
| Sombra | `shadow-xl` | `shadow-xl` |
| Padding | 24 px | 16 px |
| Cabecera | Título 18 a 20 px, cierre a la derecha | Igual |
| Footer | Acciones a la derecha, fijo | Acciones a ancho completo, fijo |

## 3. Estructura

```
+--------------------------------------------------+
| Título                                   [X]     |
| Descripción opcional                             |
+--------------------------------------------------+
| cuerpo con scroll interno                        |
|                                                  |
+--------------------------------------------------+
| [Cancelar]                          [Confirmar]  |
+--------------------------------------------------+
```

- La cabecera y el footer no scrollean.
- Solo el cuerpo scrollea.
- El botón de cierre mide 44 x 44 px en móvil.
- El título es único y describe la tarea.
- La descripción explica consecuencias, no repite el título.

## 4. Comportamiento

- Se abre con foco en el primer campo o en el botón de confirmación si es una
  confirmación simple.
- Atrapa el foco dentro del diálogo mientras está abierto.
- `Esc` cierra, salvo que haya cambios sin guardar: entonces pide confirmación.
- Clic en el overlay cierra solo si no hay datos cargados.
- Bloquea el scroll del body y conserva la posición al cerrar.
- Al cerrar, devuelve el foco al elemento que lo abrió.
- El botón de confirmar se deshabilita durante el envío y muestra spinner.

## 5. Confirmaciones destructivas

- Título explícito: "¿Anular la venta 0001-00000042?".
- Texto con la consecuencia: "El stock se repone y la venta queda registrada
  como anulada. No se puede deshacer."
- Acción destructiva a la derecha en rojo: "Anular venta".
- Acción segura a la izquierda en secundario: "Volver".
- No se usa "Sí/No". Se usan verbos.
- El foco inicial queda en la acción segura.

## 6. Responsive

| Breakpoint | Comportamiento |
|---|---|
| < 768 px | Bottom sheet o pantalla completa; acciones apiladas o en grilla de 2 |
| 768 a 1023 px | Diálogo centrado de 90 % de ancho |
| >= 1024 px | Diálogo centrado con ancho máximo |

En móvil, el POS y el escáner usan pantalla completa con `height: 100dvh` y
respetan `env(safe-area-inset-*)`. La acción principal del footer ocupa el ancho
completo y queda siempre visible.

## 7. Accesibilidad

- `role="dialog"` y `aria-modal="true"`.
- `aria-labelledby` apunta al título; `aria-describedby` a la descripción.
- Foco atrapado y restaurado.
- El fondo no es interactivo.
- Los mensajes de error se anuncian con `aria-live="polite"`.
- No se abre un modal desde otro modal si se puede evitar; si es necesario, el
  segundo se apila con su propio foco.

## 8. Criterios de aceptación

- [ ] El cuerpo scrollea, la cabecera y el footer no.
- [ ] En móvil la acción principal está siempre visible.
- [ ] `Esc` y el botón de cierre funcionan.
- [ ] El foco vuelve al disparador al cerrar.
- [ ] Las confirmaciones destructivas usan verbos y explican la consecuencia.
- [ ] No hay scroll del body detrás del modal.
