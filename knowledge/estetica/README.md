# Estética del ERP — índice central

Documentación viva de la identidad visual, los componentes, el responsive y la
arquitectura de frontend del ERP de Ferretería MyA.

Esta carpeta no contiene código funcional. Define **cómo debe verse, comportarse
y evolucionar** la interfaz. Es la referencia obligatoria para desarrolladores y
agentes antes de tocar cualquier pantalla.

## Estado de esta documentación

| Campo | Valor |
|---|---|
| Identidad | Oficial a partir de 2026-12-03 |
| Stack de referencia | React + shadcn/ui + Tailwind CSS |
| Estrategia | Mobile First, con experiencia de escritorio orientada a productividad |
| Implementación actual | Demo estática (`index.html`, `styles.css`, `app.js`) con paleta beige/marrón, sin React |
| Estado del contrato | `objetivo`: describe la interfaz a construir. `actual`: describe lo que hoy existe en el repo |

Regla de honestidad: ningún documento declara implementado algo que no está en el
código. Cuando una medida o color todavía no existe, se marca `objetivo` y se
cita el archivo real que hoy lo contradice.

## Mapa de la carpeta

| Sección | Qué contiene | Entrada |
|---|---|---|
| `identidad-visual/` | Paleta, tipografía, espaciado, bordes, sombras y contraste | [identidad-visual/README.md](identidad-visual/README.md) |
| `componentes/` | Botones, inputs, tablas, tarjetas, modales, navegación y estados | [componentes/README.md](componentes/README.md) |
| `scrolls/` | Barras de desplazamiento y su comportamiento | [scrolls/README.md](scrolls/README.md) |
| `graficos/` | Tipos de gráfico, colores, tooltips y criterios de uso | [graficos/README.md](graficos/README.md) |
| `layout/` | Shell del dashboard, sidebar, encabezados y distribución | [layout/README.md](layout/README.md) |
| `filosofia-visual/` | Principios, UX, consistencia, accesibilidad y reglas de alta | [filosofia-visual/README.md](filosofia-visual/README.md) |
| `contexto-tecnico/` | React, shadcn/ui, Tailwind, PHP, base de datos, túnel y ejecución | [contexto-tecnico/README.md](contexto-tecnico/README.md) |
| `responsive-mobile/` | Breakpoints, adaptación, navegación móvil, ejemplos y problemas | [responsive-mobile/README.md](responsive-mobile/README.md) |
| `experiencia-multidispositivo/` | Mobile App First, Desktop Productivity First, PWA y Capacitor | [experiencia-multidispositivo/README.md](experiencia-multidispositivo/README.md) |
| `skills/` | Instrucciones para agentes: crear, modificar y documentar | [skills/README.md](skills/README.md) |

## Los cuatro colores

| Nombre | HEX | Rol |
|---|---|---|
| Blanco | `#FFFFFF` | Superficie principal, texto sobre negro |
| Negro | `#131311` | Texto, superficies oscuras, acción primaria |
| Amarillo | `#F9CB05` | Acento, foco, selección, datos destacados |
| Rojo | `#D91816` | Error, destrucción, alerta, egreso |

Detalle, derivados neutros y usos: [identidad-visual/paleta-de-colores.md](identidad-visual/paleta-de-colores.md).

## Orden de lectura para un agente

1. Este archivo.
2. `filosofia-visual/README.md`.
3. `identidad-visual/paleta-de-colores.md` y `identidad-visual/tipografias.md`.
4. La ficha del componente o sección que va a tocar.
5. `responsive-mobile/README.md` y `experiencia-multidispositivo/README.md` si el
   cambio afecta pantallas.
6. `skills/reglas-crear-componentes.md` o `skills/reglas-modificar-componentes.md`.
7. Al cerrar: `skills/procedimiento-actualizar-documentacion.md`.

## Reglas duras

1. No se inventan colores fuera de la paleta. Cualquier excepción se documenta con
   justificación y aprobación.
2. No se crean componentes visuales paralelos si ya existe uno documentado.
3. Todo valor (color, tamaño, radio, sombra, breakpoint) sale de un token.
4. Toda pantalla se valida primero en móvil y después en tablet y escritorio.
5. Ningún componente se considera terminado sin ficha, estados y validación
   responsive.
6. La documentación se actualiza en la misma sesión que el cambio.
7. Sin emojis en UI ni en documentación.
8. La accesibilidad no es opcional: contraste, foco visible, etiquetas y área
   táctil mínima de 44 x 44 px.

## Cómo se marca el estado

- `actual`: verificado hoy contra el código, con `archivo:línea`.
- `objetivo`: contrato a implementar en el frontend React.
- `pendiente`: decisión no tomada; no se debe inventar.
- `excepción`: apartamiento deliberado de la identidad, con motivo escrito.

## Historial

Los cambios de esta carpeta se registran en [CHANGELOG.md](CHANGELOG.md). Los
cambios de enrutamiento se registran además en
`knowledge/CHANGELOG-knowledge.md`.
