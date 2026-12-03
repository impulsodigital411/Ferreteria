# Plan — Base de conocimiento estética y frontend

Fecha: 2026-12-03 · Dev: dogo · Alcance: documentación (sin código funcional)

## Contexto

El pedido define la identidad visual oficial del ERP (blanco, negro, amarillo,
rojo), la arquitectura de referencia (React + shadcn/ui + Tailwind CSS), la
estrategia mobile first y la preparación PWA/Capacitor. El repositorio hoy es una
demo estática en `index.html`, `styles.css` y `app.js`, con otra paleta
(beige/marrón) y sin React. La documentación nueva se escribe como **contrato
objetivo** y marca explícitamente qué está implementado y qué no, para no
declarar funcionando algo que todavía no existe.

## Cambios

1. Crear `knowledge/estetica/` con las secciones pedidas:
   `identidad-visual/`, `componentes/`, `scrolls/`, `graficos/`, `layout/`,
   `filosofia-visual/`, `contexto-tecnico/`, `responsive-mobile/`,
   `experiencia-multidispositivo/` y `skills/`.
2. Cada archivo declara estado (`actual` / `objetivo`), medidas, colores,
   variantes, estados de interacción y criterios de aceptación.
3. Documentar los tokens (HEX, HSL, variables Tailwind/shadcn) y la tabla de
   contraste de la paleta.
4. Documentar breakpoints, adaptación de tablas a tarjetas, navegación móvil,
   PWA y estrategia Capacitor.
5. Actualizar el enrutamiento: `knowledge/index.md`, `knowledge/manifest.json`,
   `ROUTER.md`, `knowledge/glosario.md` y `knowledge/CHANGELOG-knowledge.md`.

## Fuera de alcance

- No se crea código React, Tailwind ni componentes funcionales.
- No se modifica `index.html`, `styles.css`, `app.js`, la base de datos ni el
  túnel.
- No se toca la identidad de la demo actual: la migración es una tarea futura.

## Verificación

- Enlaces relativos entre archivos de `knowledge/estetica/` válidos.
- `manifest.json` parsea como JSON.
- Toda afirmación sobre el código actual cita `archivo:línea`.
- Ningún archivo usa emojis.
