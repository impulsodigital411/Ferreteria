# Reglas para crear componentes

Se aplica a todo componente de `src/components/` que no exista todavía.

## 1. Verificación previa

Antes de crear:

1. Buscar en `src/components/ui` y `src/components/<modulo>`.
2. Revisar el índice de [componentes](../componentes/README.md).
3. Confirmar que no se puede resolver con una variante o composición.
4. Si existe en shadcn/ui, instalarlo con la CLI en lugar de escribirlo a mano.

## 2. Estructura mínima

```
src/components/<categoria>/<Nombre>/
  <Nombre>.tsx
  <Nombre>.variants.ts     (opcional, cva)
  <Nombre>.test.tsx        (si el proyecto tiene tests)
  index.ts
```

Reglas:

- Nombre en PascalCase.
- Un componente por archivo principal.
- Props tipadas.
- Variantes con `cva`.
- Sin estilos inline salvo valores calculados en runtime.
- Sin lógica de negocio: recibe datos y emite eventos.

## 3. Contrato de props

- `variant`: `primary | accent | secondary | outline | ghost | destructive`.
- `size`: `sm | md | lg | icon`.
- `isLoading`, `isDisabled`, `hasError` cuando aplique.
- `className` permitido para composición, nunca para cambiar colores.
- `children` cuando el componente envuelve contenido.
- Los eventos usan nombres claros (`onConfirm`, `onCancel`).

## 4. Estilos

- Solo tokens de `identidad-visual/`.
- Tailwind con clases del tema.
- Prohibido `bg-[#...]`, `text-[#...]`, `w-[437px]` y similares.
- Radios, sombras y espacios salen de la escala.
- El foco se implementa siempre.
- Los estados hover solo se aplican con `@media (hover: hover)`.

## 5. Responsive

- Se define primero la versión móvil.
- Se documenta el comportamiento en cada breakpoint.
- Las áreas táctiles miden al menos 44 x 44 px.
- Se prueban textos largos y datos reales.
- No se oculta funcionalidad sin alternativa.

## 6. Accesibilidad

- Elemento HTML semántico.
- Etiqueta accesible.
- Navegación por teclado.
- Foco visible.
- `aria-*` cuando el estado no es evidente.
- Contraste según la tabla aprobada.
- Sin dependencia exclusiva del color.

## 7. Documentación obligatoria

Crear o actualizar la ficha en `knowledge/estetica/componentes/` con:

1. Apariencia y dimensiones.
2. Colores y tokens.
3. Tipografía.
4. Variantes.
5. Estados.
6. Responsive.
7. Accesibilidad.
8. Criterios de aceptación.
9. Ejemplo de uso.

Si el componente es específico de un módulo, la ficha va en la sección del
módulo y se enlaza desde el índice de componentes.

## 8. Criterios de aceptación

- [ ] No existe un componente equivalente.
- [ ] Usa solo tokens.
- [ ] Tiene todos los estados.
- [ ] Es responsive y táctil.
- [ ] Es accesible.
- [ ] Tiene ficha y ejemplo.
- [ ] Se agregó al índice de componentes.
- [ ] Se registró en `CHANGELOG.md`.
