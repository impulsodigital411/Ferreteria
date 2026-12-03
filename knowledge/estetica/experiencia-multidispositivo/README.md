# Experiencia multidispositivo — índice

Estado: `objetivo` para el frontend React · `actual` solo la demo web.

El ERP ofrece dos experiencias con la misma identidad y la misma API:

- **Móvil:** Mobile App First. Rápida, táctil, minimalista, similar a una app
  nativa.
- **Escritorio:** Desktop Productivity First. Amplia, administrativa, con
  herramientas de trabajo.

No se replica la misma pantalla en todos los dispositivos. Se adapta la
distribución, las acciones y la densidad según el contexto de uso.

## 1. Diferencias funcionales

| Capacidad | Móvil | Escritorio |
|---|---|---|
| Consultar KPIs | Sí, priorizados | Sí, completos |
| Ver gráficos | Sí, simplificados | Sí, completos |
| Nueva venta | Sí, flujo guiado | Sí, POS completo |
| Editar productos | Sí, campos esenciales | Sí, formulario completo |
| Tablas | Tarjetas | Tabla con filtros y orden |
| Paginación | Anterior/siguiente | Números y tamaño de página |
| Acciones masivas | Limitadas | Sí |
| Filtros | Bottom sheet | Barra en línea |
| Paneles simultáneos | No | Sí |
| Administración avanzada | Parcial | Completa |
| Escáner de código | Sí, cámara | Sí, lector o cámara |
| Exportar | Compartir | Descargar CSV/PDF |

## 2. Lo que se comparte

- Paleta, tipografía, espaciados, radios y sombras.
- Componentes base (botones, inputs, badges, modales).
- Modelo de datos y API.
- Reglas de negocio y validaciones.
- Lenguaje y formatos de moneda y fecha.
- Estados de carga, error y vacío.

## 3. Lo que cambia

- Navegación: barra inferior y sheet en móvil; sidebar en escritorio.
- Densidad: menos datos por pantalla en móvil.
- Jerarquía: el dato más importante primero en móvil.
- Acciones: las frecuentes y táctiles en móvil; las avanzadas en escritorio.
- Presentación de tablas: tarjetas contra tabla.
- Modales: bottom sheet contra diálogo centrado.

## 4. Criterios de adaptación

1. No ocultar funcionalidad crítica: reubicarla en "Más" o en un detalle.
2. No encoger controles: reordenar.
3. No duplicar lógica: un componente, dos presentaciones.
4. No crear dos apps: un frontend responsive con variantes por breakpoint.
5. No degradar el escritorio para igualar al móvil.
6. No sobrecargar el móvil con herramientas de escritorio.

## 5. Documentos

| Archivo | Contenido |
|---|---|
| [pwa-y-capacitor.md](pwa-y-capacitor.md) | PWA, instalación, íconos, offline y preparación para APK |

## 6. Compatibilidad

| Navegador | Soporte |
|---|---|
| Chrome Android | Última y anterior |
| Safari iOS | Última y anterior |
| Chrome, Edge | Última y anterior |
| Firefox | Última y anterior |
| Samsung Internet | Última |

No se soportan navegadores sin soporte de ES2020 ni Internet Explorer.

## 7. Criterios de aceptación

- [ ] La identidad visual es la misma en móvil y escritorio.
- [ ] Cada dispositivo tiene una navegación adecuada.
- [ ] Las acciones frecuentes están a un toque en móvil.
- [ ] Las herramientas avanzadas están disponibles en escritorio.
- [ ] La misma funcionalidad no se implementa dos veces.
- [ ] La app funciona en los navegadores listados.
