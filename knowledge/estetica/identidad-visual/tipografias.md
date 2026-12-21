# Tipografías

Estado: `objetivo` para React · `actual` en la demo: Inter con fallback a Segoe UI
(`styles.css:8`).

## 1. Familia

| Rol | Familia | Fallback |
|---|---|---|
| UI y datos | Inter | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` |
| Números tabulares | Inter con `font-variant-numeric: tabular-nums` | Igual |
| Código y códigos de barras | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | Solo para SKU, códigos y logs |

No se usa una segunda familia decorativa. La jerarquía se construye con tamaño,
peso y color, no con tipografías distintas.

Inter se carga localmente o desde el bundle del frontend. No se permite una
tipografía remota que bloquee el primer render.

## 2. Escala

Base de 16 px. La escala es cerrada: no se inventan tamaños intermedios.

| Token | Tamaño | Interlineado | Uso |
|---|---|---|---|
| `text-2xs` | 10 px | 14 px | Etiquetas de tabla, metadatos mínimos |
| `text-xs` | 11 px | 16 px | Badges, ayudas, ejes de gráfico |
| `text-sm` | 12 px | 18 px | Tablas densas, texto secundario |
| `text-base` | 13 px | 20 px | Texto de UI por defecto |
| `text-md` | 14 px | 22 px | Inputs y botones |
| `text-lg` | 16 px | 24 px | Cuerpo de lectura, títulos de tarjeta |
| `text-xl` | 18 px | 26 px | Título de sección |
| `text-2xl` | 20 px | 28 px | Título de página en móvil |
| `text-3xl` | 24 px | 30 px | Título de página en escritorio |
| `text-4xl` | 28 px | 34 px | KPI grande |
| `text-5xl` | 32 px | 38 px | Cifra principal del dashboard |
| `text-6xl` | 40 px | 44 px | Login y pantallas de bienvenida |
| `text-7xl` | 48 px | 52 px | Solo hero de login, nunca en tablas |

Mínimo absoluto en móvil: 13 px para texto de UI y 16 px para campos de
formulario (evita el zoom automático de iOS).

## 3. Pesos

| Peso | Valor | Uso |
|---|---|---|
| Regular | 400 | Cuerpo, celdas, ayudas |
| Medium | 500 | Etiquetas, subtítulos |
| Semibold | 600 | Botones, títulos de tarjeta |
| Bold | 700 | Títulos de página, cifras |
| Extrabold | 800 | Solo cifras de KPI y eyebrow |

No se usa `font-weight` menor a 400 ni mayor a 800.

## 4. Jerarquía

| Nivel | Tamaño | Peso | Color | Ejemplo |
|---|---|---|---|---|
| Título de página | 24 / 20 móvil | 700 | `--foreground` | Ventas |
| Subtítulo de página | 14 | 400 | `--muted-foreground` | Historial y punto de venta |
| Título de panel | 16 | 600 | `--foreground` | Últimas ventas |
| Etiqueta de KPI | 11 | 600 | `--muted-foreground` | Ventas de hoy |
| Valor de KPI | 28 a 32 | 700 | `--foreground` | $ 1.245.000 |
| Encabezado de tabla | 10 a 11 | 600 | `--muted-foreground` | PRODUCTO |
| Celda | 12 a 13 | 400 | `--foreground` | Taladro 13 mm |
| Metadato | 11 a 12 | 400 | `--muted-foreground` | hace 5 minutos |

## 5. Reglas de composición

- Títulos con `letter-spacing: -0.02em` a `-0.03em`. Cuerpo con `0`.
- Etiquetas en mayúscula solo si son cortas (máximo 3 palabras) y con
  `letter-spacing: 0.06em`.
- No se justifica texto. Alineación a la izquierda; números a la derecha.
- Cifras monetarias con `tabular-nums` y separador de miles local.
- Un párrafo no supera los 75 caracteres por línea en escritorio.
- No se corta texto con `text-overflow` en datos críticos. Si no entra, se
  reordena el layout o se muestra en segunda línea.
- No se usan mayúsculas sostenidas en párrafos completos.

## 6. Responsive

| Contexto | Móvil | Tablet | Escritorio |
|---|---|---|---|
| Título de página | 20 px | 22 px | 24 px |
| Título de panel | 15 px | 16 px | 16 px |
| Cuerpo | 14 px | 14 px | 14 px |
| KPI | 26 px | 28 px | 32 px |
| Tabla | No aplica: tarjetas | 12 px | 12 a 13 px |
| Input | 16 px | 14 px | 14 px |

Nunca se reduce la tipografía para "hacer entrar" contenido. Se cambia la
distribución.

## 7. Accesibilidad

- El texto no baja de 12 px, salvo metadatos no esenciales.
- El zoom del navegador hasta 200 % no debe romper el layout.
- El contraste se rige por
  [combinaciones-y-contrastes.md](combinaciones-y-contrastes.md).
- No se usa color como único diferenciador de un texto.
- Se respeta `prefers-reduced-motion` en animaciones de texto.

## 8. Criterios de aceptación

- [ ] La familia es Inter con fallback de sistema.
- [ ] Los tamaños pertenecen a la escala.
- [ ] Los números usan `tabular-nums`.
- [ ] Los campos de formulario tienen 16 px en móvil.
- [ ] No hay más de tres tamaños distintos en una misma tarjeta.
