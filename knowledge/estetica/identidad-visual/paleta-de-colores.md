# Paleta de colores

Estado: `actual` en el frontend React y en la demo clásica restilizada.

## 1. Colores oficiales

| Nombre | HEX | HSL | Token | Uso principal |
|---|---|---|---|---|
| Blanco | `#FFFFFF` | `0 0% 100%` | `--brand-white` | Superficies, tarjetas, texto sobre negro |
| Negro | `#131311` | `60 6% 7%` | `--brand-black` | Texto, sidebar, acción primaria, series de datos |
| Amarillo | `#F9CB05` | `49 96% 50%` | `--brand-yellow` | Acento, foco, selección, indicadores destacados |
| Rojo | `#D91816` | `1 82% 47%` | `--brand-red` | Error, destructivo, alerta, egresos |

No se agrega un quinto color a la identidad. Los neutros y los estados
funcionales se derivan de estos cuatro y se documentan abajo.

## 2. Neutros derivados

Se obtienen mezclando negro sobre blanco. No son colores nuevos: son escalas de
la misma identidad. Se usan para bordes, fondos suaves y texto secundario.

| Token | HEX | HSL | Uso |
|---|---|---|---|
| `--background` | `#FAFAF8` | `60 17% 98%` | Fondo general de la app |
| `--surface` | `#FFFFFF` | `0 0% 100%` | Tarjetas, paneles, modales |
| `--surface-soft` | `#F7F6F3` | `45 20% 96%` | Filas alternas, bloques internos |
| `--muted` | `#F2F1ED` | `45 18% 94%` | Fondo de badges neutros, skeletons |
| `--border` | `#E4E2DC` | `40 13% 88%` | Bordes de 1 px |
| `--border-strong` | `#CFCCC4` | `40 10% 79%` | Bordes en hover o separadores fuertes |
| `--muted-foreground` | `#6F6F67` | `60 3% 42%` | Texto secundario, ayudas |
| `--foreground` | `#131311` | `60 6% 7%` | Texto principal |
| `--ink-500` | `#56564F` | `60 5% 32%` | Texto terciario, ejes de gráficos |
| `--ink-700` | `#2A2A26` | `60 5% 16%` | Hover de superficies negras |
| `--ink-800` | `#1C1C19` | `60 6% 10%` | Sidebar hover, tooltips |

## 3. Tokens semánticos

Mapeo directo a las variables que consumen shadcn/ui y Tailwind.

| Token semántico | Valor | Texto encima | Cuándo |
|---|---|---|---|
| `--background` | `#FAFAF8` | `--foreground` | Fondo de la aplicación |
| `--foreground` | `#131311` | `--background` | Texto base |
| `--card` | `#FFFFFF` | `--foreground` | Tarjetas y paneles |
| `--card-foreground` | `#131311` | — | Texto de tarjeta |
| `--primary` | `#131311` | `#FFFFFF` | Acción principal |
| `--primary-foreground` | `#FFFFFF` | — | Texto de acción principal |
| `--secondary` | `#FFFFFF` | `#131311` | Acción secundaria con borde |
| `--accent` | `#F9CB05` | `#131311` | Énfasis, selección, CTA destacada |
| `--accent-foreground` | `#131311` | — | Texto sobre amarillo |
| `--destructive` | `#D91816` | `#FFFFFF` | Eliminar, anular, error |
| `--destructive-foreground` | `#FFFFFF` | — | Texto sobre rojo |
| `--muted` | `#F2F1ED` | `#6F6F67` | Superficie apagada |
| `--muted-foreground` | `#6F6F67` | — | Texto secundario |
| `--border` | `#E4E2DC` | — | Bordes |
| `--input` | `#E4E2DC` | — | Borde de inputs |
| `--ring` | `#F9CB05` | — | Anillo de foco |
| `--radius` | `0.875rem` (14 px) | — | Radio base |

### Variables HSL para shadcn/ui

```css
:root {
  --background: 60 17% 98%;
  --foreground: 60 6% 7%;
  --card: 0 0% 100%;
  --card-foreground: 60 6% 7%;
  --popover: 0 0% 100%;
  --popover-foreground: 60 6% 7%;
  --primary: 60 6% 7%;
  --primary-foreground: 0 0% 100%;
  --secondary: 0 0% 100%;
  --secondary-foreground: 60 6% 7%;
  --muted: 45 18% 94%;
  --muted-foreground: 60 3% 42%;
  --accent: 49 96% 50%;
  --accent-foreground: 60 6% 7%;
  --destructive: 1 82% 47%;
  --destructive-foreground: 0 0% 100%;
  --border: 40 13% 88%;
  --input: 40 13% 88%;
  --ring: 49 96% 50%;
  --radius: 0.875rem;
}
```

### Colores funcionales de estado

La paleta de marca no incluye verde. Para no depender solo del color y no romper
la semántica de una tabla financiera, se documenta **una excepción funcional**:

| Estado | HEX | Token | Justificación |
|---|---|---|---|
| Éxito / activo / ingreso | `#1E7A4B` | `--success` | Distinguir positivo de negativo en tablas, badges y gráficos sin usar el amarillo, que ya significa atención |

Reglas de la excepción:

- Solo se usa en badges, indicadores y series de datos. Nunca en botones
  primarios, sidebar, fondos grandes ni decoración.
- Siempre va acompañado de texto o ícono: el color no es el único portador del
  significado.
- Cualquier otro color funcional requiere la misma tabla, justificación y
  aprobación. Sin eso, se usa rojo, amarillo o neutro.

## 4. Usos por elemento

| Elemento | Color | Detalle |
|---|---|---|
| Fondo de la app | `--background` | Blanco cálido, no compite con tarjetas |
| Sidebar | `#131311` | Texto blanco; activo con barra amarilla |
| Barra superior | `#FFFFFF` con borde | Fondo translúcido permitido sobre contenido |
| Botón primario | `#131311` | Texto blanco |
| Botón de acento | `#F9CB05` | Texto negro obligatorio |
| Botón destructivo | `#D91816` | Texto blanco |
| Botón secundario | `#FFFFFF` | Borde `--border`, texto negro |
| Texto principal | `#131311` | Nunca gris para el dato principal |
| Texto secundario | `#6F6F67` | Ayudas, metadatos, subtítulos |
| Enlace | `#131311` subrayado | En hover, subrayado amarillo de 2 px |
| Foco | Anillo `#F9CB05` + borde `#131311` | Visible sobre blanco y sobre negro |
| Selección de texto | `#F9CB05` con texto negro | `::selection` |
| Error de campo | Borde y texto `#D91816` | Fondo `#FDECEB` derivado |
| Éxito | `#1E7A4B` | Solo estado, con texto |
| Advertencia | `#F9CB05` con texto negro | Borde `#E0B504` |
| Serie de gráfico 1 | `#131311` | Dato principal |
| Serie de gráfico 2 | `#F9CB05` | Comparación o meta |
| Serie de gráfico 3 | `#D91816` | Negativo, pérdida, egreso |
| Serie de gráfico 4 | `#6F6F67` | Referencia neutra |
| Grilla de gráfico | `#E4E2DC` | 1 px, discontinua |
| Tooltip | `#131311` | Texto blanco, valor en amarillo |
| Skeleton | `#F2F1ED` | Pulso suave, sin azul |

## 5. Prohibiciones

- Texto amarillo sobre blanco: contraste 1.55:1.
- Texto blanco sobre amarillo: mismo problema.
- Rojo como fondo de áreas extensas o como color de marca.
- Negro puro `#000000`: la identidad usa `#131311`.
- Blanco puro como fondo general: usar `--background` para separar tarjetas.
- Degradados de marca multicolor. Solo se admite un degradado sutil de blanco a
  `--surface-soft` en héroes, como máximo.
- Colores de estado sin texto o ícono que los explique.

## 6. Migración desde la demo anterior

La demo anterior usaba una paleta beige/marrón. El frontend React y el bloque
final de `styles.css` ya usan los tokens de este documento. Equivalencias:

| Variable actual | HEX actual | Token nuevo |
|---|---|---|
| `--bg` | `#f3f1ec` | `--background` `#FAFAF8` |
| `--sidebar` | `#20211f` | `--primary` `#131311` |
| `--accent` | `#8a6a43` | `--accent` `#F9CB05` |
| `--accent-dark` | `#6c5033` | `--primary` `#131311` |
| `--success` | `#51725e` | `--success` `#1E7A4B` |
| `--warning` | `#9b7742` | `--accent` `#F9CB05` |
| `--danger` | `#8a5652` | `--destructive` `#D91816` |
| `--line` | `#ded9d0` | `--border` `#E4E2DC` |

La migración se aplicó en dos pasos: el bloque `IDENTIDAD 0.0.04` al final de
`styles.css` para la demo clásica y los tokens HSL de
`frontend/src/index.css` para React.

## 7. Criterios de aceptación

- [ ] Ningún componente usa un HEX literal fuera de este documento.
- [ ] Todo texto cumple el contraste mínimo de
      [combinaciones-y-contrastes.md](combinaciones-y-contrastes.md).
- [ ] El foco es visible sobre fondo claro y oscuro.
- [ ] Los estados no dependen solo del color.
- [ ] El sidebar, las tarjetas y los gráficos usan los tokens semánticos, no
      valores sueltos.
