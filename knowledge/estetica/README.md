# Estética del ERP — índice central

Documentación viva de la identidad visual, componentes, responsive y arquitectura de frontend.

Esta carpeta no contiene código funcional. Define cómo debe verse y evolucionar la interfaz.

## Estado

| Campo | Valor |
|---|---|
| Identidad | Oficial a partir de 2026-12-03 |
| Stack de referencia | React + shadcn/ui + Tailwind CSS |
| Implementación actual | Interfaz administrativa React en `aplicacion/interfaz/src/` con tokens en `tema.css` y estilos en `estilos.css` |
| Estado del contrato | `actual`: verificado contra código. `objetivo`: por implementar. |

## Mapa

| Sección | Qué contiene | Entrada |
|---|---|---|
| `identidad-visual/` | Paleta, tipografía, espaciado, bordes, sombras y contraste | [identidad-visual/README.md](identidad-visual/README.md) |
| `componentes/` | Botones, inputs, tablas, tarjetas, modales, navegación y estados | [componentes/README.md](componentes/README.md) |
| `scrolls/` | Barras de desplazamiento | [scrolls/README.md](scrolls/README.md) |
| `graficos/` | Criterios para gráficos | [graficos/README.md](graficos/README.md) |
| `layout/` | Shell, sidebar y distribución | [layout/README.md](layout/README.md) |
| `filosofia-visual/` | Principios, UX y accesibilidad | [filosofia-visual/README.md](filosofia-visual/README.md) |
| `contexto-tecnico/` | Stack y ejecución | [contexto-tecnico/README.md](contexto-tecnico/README.md) |
| `responsive-mobile/` | Breakpoints y adaptación | [responsive-mobile/README.md](responsive-mobile/README.md) |
| `experiencia-multidispositivo/` | PWA/Capacitor (pendiente) | [experiencia-multidispositivo/README.md](experiencia-multidispositivo/README.md) |
| `skills/` | Reglas para agentes de frontend | [skills/README.md](skills/README.md) |

## Los cuatro colores

| Nombre | HEX | Rol |
|---|---|---|
| Blanco | `#FFFFFF` | Superficie principal |
| Negro | `#131311` | Texto/superficies oscuras/acción primaria |
| Amarillo | `#F9CB05` | Acento, foco, selección |
| Rojo | `#D91816` | Error, destrucción, alerta |

## Reglas duras

1. No inventar colores fuera de la paleta.
2. No duplicar componentes visuales.
3. Valores desde tokens.
4. Validar primero móvil, luego escritorio.
5. Sin emojis en UI ni documentación.
6. Accesibilidad: contraste, foco visible, etiquetas y área táctil mínima de 44x44 px.

## Historial

- `knowledge/estetica/CHANGELOG.md`
- `knowledge/CHANGELOG-knowledge.md`
