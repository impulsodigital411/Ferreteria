# Reglas para modificar componentes

Se aplica a cualquier cambio de apariencia, comportamiento o API de un componente
existente.

## 1. Análisis de impacto

Antes de editar:

1. Buscar todos los usos del componente.
2. Identificar módulos afectados.
3. Revisar la ficha actual en `knowledge/estetica/`.
4. Determinar si el cambio es una variante, una corrección o un rediseño.
5. Si afecta a más de 3 archivos o a más de un sistema, escribir un plan en
   `plans/`.

## 2. Tipos de cambio

| Tipo | Qué hacer |
|---|---|
| Corrección | Ajustar el componente y la ficha; no crear variante |
| Variante | Agregar prop/variante; documentar cuándo usarla |
| Rediseño | Plan, migración de usos y actualización de fichas |
| Deprecación | Marcar, documentar reemplazo y retirar en una tarea posterior |

## 3. Reglas

- No se copia el componente para un caso puntual.
- No se agregan colores ni tamaños fuera de los tokens.
- Si un cambio visual afecta a varios módulos, se aplica a todos a la vez.
- Si un módulo necesita una excepción, se documenta como excepción con motivo.
- No se rompe la API pública sin actualizar todos los usos.
- Los cambios de accesibilidad no se negocian.
- No se elimina un estado porque "no se usa": se verifica primero.

## 4. Validación

- Probar el componente en todos los módulos donde aparece.
- Verificar móvil, tablet y escritorio.
- Verificar teclado y foco.
- Verificar textos largos, números grandes y estados vacíos.
- Verificar que no haya regresiones visuales en tablas y modales.
- Revisar que el cambio no introduzca overflow horizontal.

## 5. Actualización de documentación

Actualizar en la misma sesión:

1. La ficha del componente.
2. Las fichas de los módulos afectados si cambia el comportamiento.
3. `knowledge/estetica/CHANGELOG.md`.
4. `knowledge/CHANGELOG-knowledge.md` si cambia el enrutamiento.
5. `knowledge/manifest.json` e `knowledge/index.md` si hay keywords nuevas.

## 6. Criterios de aceptación

- [ ] Se revisaron todos los usos.
- [ ] No se duplicó el componente.
- [ ] La API es compatible o se migraron todos los usos.
- [ ] La validación responsive pasó.
- [ ] La ficha refleja el nuevo estado.
- [ ] El changelog tiene su línea.
- [ ] No se introdujeron colores ni medidas arbitrarias.
