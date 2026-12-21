# Procedimiento para actualizar la documentación

La documentación de `knowledge/estetica/` es viva. Se actualiza en la misma
sesión que el cambio, no después.

## 1. Cuándo actualizar

| Situación | Acción |
|---|---|
| Se crea un componente | Ficha nueva + índice + changelog |
| Se modifica un componente | Ficha actualizada + changelog |
| Se agrega un color, radio o sombra | Ficha de identidad + justificación + changelog |
| Cambia un breakpoint o layout | `layout/` o `responsive-mobile/` + changelog |
| Se adopta una librería | `contexto-tecnico/` + changelog |
| Se detecta un problema responsive | `responsive-mobile/ejemplos-y-problemas.md` |
| Se decide una excepción | Ficha correspondiente + justificación + aprobación |
| Se deprecia un patrón | Se marca, se indica reemplazo y se retira después |

## 2. Cómo actualizar una ficha

1. Leer la ficha completa antes de editarla.
2. Corregir los valores que cambiaron; no agregar una sección paralela.
3. Si el código contradice la ficha, gana el código y se corrige la ficha.
4. Actualizar las referencias `archivo:línea` si cambiaron.
5. Actualizar los criterios de aceptación si el comportamiento cambió.
6. Verificar que los enlaces relativos sigan siendo válidos.
7. Agregar una línea al changelog.

## 3. Formato de changelog

Archivo: `knowledge/estetica/CHANGELOG.md`

```
YYYY-MM-DD · sección · qué cambió · archivos tocados
```

Ejemplo:

```
2026-12-03 · identidad-visual · alta de la paleta oficial blanco/negro/amarillo/rojo · paleta-de-colores.md, combinaciones-y-contrastes.md
```

Reglas:

- Una línea por cambio lógico.
- Sin emojis.
- Sin detalle de implementación interna; el detalle está en la ficha.
- No se borran líneas anteriores.

## 4. Cuándo crear una ficha nueva

- El componente o patrón no tiene ficha.
- El tema es lo bastante grande para no caber en una ficha existente.
- Se va a reutilizar en más de un módulo.

No se crea una ficha por cada pantalla. Las pantallas se documentan en
`knowledge/modulos/`; la estética documenta el sistema.

## 5. Evitar duplicados y contradicciones

- Una sola fuente de verdad por tema.
- Si un dato aparece en dos fichas, una enlaza a la otra.
- No se crean archivos `V2`, `NUEVO` o `FINAL`.
- Si dos documentos se contradicen, se resuelve en el mismo cierre y se registra
  la decisión.
- Los valores se definen en `identidad-visual/` y se referencian desde el resto.

## 6. Cierre de sesión

En orden:

1. ¿Cambió un componente? → ficha + índice + changelog de estética.
2. ¿Cambió el enrutamiento o una keyword? → `knowledge/index.md`,
   `knowledge/manifest.json`, `ROUTER.md` y `knowledge/CHANGELOG-knowledge.md`.
3. ¿Se tocó un módulo? → `knowledge/modulos/<modulo>/README.md` y su bloque.
4. ¿Apareció una palabra nueva del usuario? → `knowledge/glosario.md`.
5. ¿Se detectó una decisión pendiente? → se documenta como `pendiente`, no se
   inventa.
6. ¿El código contradice la documentación? → se corrige la documentación y se
   deja la referencia.

## 7. Revisión antes de cerrar

- [ ] La ficha refleja el estado real del código.
- [ ] Los enlaces funcionan.
- [ ] No hay colores ni medidas fuera de los tokens.
- [ ] No hay contradicciones entre fichas.
- [ ] El changelog está actualizado.
- [ ] El índice de la sección incluye el archivo nuevo.
- [ ] No se usaron emojis.
