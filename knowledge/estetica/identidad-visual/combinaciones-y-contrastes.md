# Combinaciones y contrastes

Estado: `objetivo`. Toda combinación de la interfaz debe salir de esta tabla.

## 1. Pares aprobados

| Fondo | Texto | Contraste | Uso |
|---|---|---|---|
| `#FFFFFF` | `#131311` | 18.6:1 | Texto principal sobre tarjeta |
| `#131311` | `#FFFFFF` | 18.6:1 | Sidebar, botón primario, tooltip |
| `#F9CB05` | `#131311` | 12.0:1 | Botón de acento, badge de advertencia |
| `#D91816` | `#FFFFFF` | 5.1:1 | Botón destructivo, badge de error |
| `#FFFFFF` | `#D91816` | 5.1:1 | Texto de error sobre blanco |
| `#FFFFFF` | `#6F6F67` | 5.1:1 | Texto secundario |
| `#FAFAF8` | `#131311` | 18.2:1 | Texto principal sobre fondo de app |
| `#F2F1ED` | `#56564F` | 6.5:1 | Texto terciario sobre superficie apagada |
| `#1E7A4B` | `#FFFFFF` | 5.3:1 | Badge de éxito |
| `#FFFFFF` | `#1E7A4B` | 5.3:1 | Texto de éxito sobre blanco |

## 2. Pares prohibidos

| Fondo | Texto | Contraste | Motivo |
|---|---|---|---|
| `#FFFFFF` | `#F9CB05` | 1.55:1 | Ilegible |
| `#F9CB05` | `#FFFFFF` | 1.55:1 | Ilegible |
| `#131311` | `#D91816` | 3.6:1 | Solo admite texto grande o íconos, no cuerpo |
| `#D91816` | `#131311` | 3.6:1 | Igual |
| `#F9CB05` | `#FFFFFF` en bordes finos | 1.55:1 | No se distingue |
| `#FFFFFF` | `#CFCCC4` | 1.5:1 | Solo decorativo |

## 3. Reglas de contraste

- Texto normal: mínimo 4.5:1 (WCAG AA).
- Texto grande (>= 24 px regular o >= 19 px bold): mínimo 3:1.
- Componentes de UI (bordes de input, íconos funcionales): mínimo 3:1.
- El foco debe tener 3:1 contra el fondo adyacente.
- El rojo se usa con texto blanco o como texto sobre blanco, nunca como texto
  sobre negro en cuerpo.
- El amarillo nunca es color de texto sobre blanco. Es fondo, acento, borde o
  serie de gráfico.
- Si un dato necesita énfasis, se usa tamaño y peso antes que color.

## 4. Daltonismo y percepción

- No se distingue ingreso de egreso solo por verde/rojo: se agrega signo `+`/`-`,
  flecha o etiqueta.
- Las series de gráfico se distinguen por color **y** por forma de línea, patrón
  o etiqueta directa.
- Los badges de estado incluyen texto.
- El amarillo sobre blanco no se usa como señal de error ni de éxito.

## 5. Modo oscuro

Estado: `pendiente`. La identidad actual es de tema claro con sidebar oscuro. No
se implementa modo oscuro completo hasta que exista una decisión y una tabla de
tokens propia. Mientras tanto, las superficies oscuras son solo el sidebar, los
tooltips y los botones primarios.

## 6. Criterios de aceptación

- [ ] Ningún par texto/fondo sale de la tabla aprobada.
- [ ] El foco se distingue en los tres fondos de marca.
- [ ] Los estados tienen texto o ícono además del color.
- [ ] Las tablas financieras usan signo y etiqueta, no solo color.
- [ ] El contraste se verifica con herramienta antes de cerrar un componente.
