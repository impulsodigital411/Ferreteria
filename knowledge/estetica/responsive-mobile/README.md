# Responsive y Mobile First — índice

Estado: `objetivo` · Hoy la demo usa dos cortes: `1050px` y `780px`
(`styles.css:41-42`).

El cliente usa el ERP desde el celular cuando está fuera del local. La versión
móvil no es una adaptación secundaria: es una experiencia de primera clase.

## 1. Principio rector

Se diseña de 360 px hacia arriba. Cada componente se define primero en móvil y
luego se amplía. No se toma el escritorio y se encoge.

## 2. Qué se evita

- Elementos desalineados o fuera de la grilla.
- Contenido más ancho que la pantalla.
- Texto cortado, superpuesto o con zoom.
- Botones menores a 44 x 44 px.
- Tablas con scroll horizontal como única solución.
- Espacios vacíos desproporcionados.
- Componentes que cambian de coherencia entre dispositivos.

## 3. Documentos

| Archivo | Contenido |
|---|---|
| [breakpoints-y-distribucion.md](breakpoints-y-distribucion.md) | Cortes, columnas, padding y grillas |
| [tablas-graficos-formularios.md](tablas-graficos-formularios.md) | Adaptación de los componentes difíciles |
| [navegacion-mobile.md](navegacion-mobile.md) | Barra inferior, sheet, barra superior y safe areas |
| [ejemplos-y-problemas.md](ejemplos-y-problemas.md) | Wireframes y problemas detectados con solución |

## 4. Reglas por dispositivo

| Dispositivo | Prioridad |
|---|---|
| Móvil | Consulta rápida, acciones frecuentes, una mano, lectura sin zoom |
| Tablet | Consulta y edición liviana, dos columnas |
| Escritorio | Productividad, tablas, filtros, acciones masivas, paneles múltiples |

## 5. Validación obligatoria

Una tarea no está terminada hasta comprobar:

- [ ] No hay desbordamiento horizontal en 360 px.
- [ ] Los elementos mantienen alineación en 360, 390, 768, 1024 y 1280 px.
- [ ] Toda la información se lee sin zoom.
- [ ] Los controles funcionan con toque y miden al menos 44 px.
- [ ] La distribución aprovecha el espacio sin huecos excesivos.
- [ ] La experiencia móvil es cómoda con una sola mano.
- [ ] Las tablas se convierten en tarjetas o tienen una alternativa.
- [ ] Los gráficos se leen sin scroll horizontal.
- [ ] Los modales caben y su acción principal queda visible.
- [ ] La barra inferior no tapa contenido.

## 6. Herramientas de verificación

- DevTools en modo responsive: 360x800, 390x844, 414x896, 768x1024, 1280x800.
- Simulación de toque y de red lenta.
- Navegación solo con teclado.
- Zoom del navegador al 200 %.
- Prueba real en Android y, si es posible, en iOS.
- Revisión de `document.documentElement.scrollWidth` contra `clientWidth` para
  detectar overflow.
