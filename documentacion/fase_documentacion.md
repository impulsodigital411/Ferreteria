# Fase 0 — Documentación

Tablero: Documentación (guías de referencia), Tareas, En proceso, Revisión / Testeo, Terminadas. Solo fase activa visible. Planificar fases siguientes en [roadmap](roadmap.md), no cargar tarjetas futuras aún.

| Tarea | Entregable / aceptación |
|---|---|
| Validar base e infraestructura | `infraestructura.md`: resultados reales de salud, acceso y capacidad; sin cambiar servicios. |
| Consolidar acuerdos | `relevamiento.md`, `alcance_preliminar.md`: ratificar decisiones, no asumir aprobación. |
| Cerrar requerimientos | `requerimientos.md`: prioridades, aceptación y fases; reconciliar alcance contractual. |
| Validar mapa de impacto | `mapa_impacto.md`: objetivos, actores, impactos y evidencias vinculados. |
| Validar historias y MVP | `mapa_historias.md`, `historias_usuario.md`, `roadmap.md`: cortes y trazabilidad. |
| Aprobar arquitectura | `arquitectura.md`, `infraestructura.md`: stack, transición y rutas definitivas. |
| Aprobar modelo de datos | `modelo_datos.md`: reglas de integridad, costos, lotes, roles, cajas. |
| Aprobar pruebas y roadmap | `plan_pruebas.md`, `roadmap.md`: criterios, responsables, fechas y riesgos. |
| Cerrar fase | `README.md`, guías y fase: revisión integral; solo luego preparar fase siguiente. |

## Plantilla de tarjeta
Título funcional claro. **Para el desarrollador:** qué lograr y cómo comprobarlo, breve. **Para el agente:** leer documentos pertinentes, rutas concretas, pasos, restricciones, criterios, documentación a actualizar. No crear archivos con nombres de tareas ni copias. Si falta decisión, detener esa parte. Reportar resultados y bloqueos. Mover a revisión, no a terminadas sin aprobación.

Los PDF de lectura se adjuntan a las tarjetas de referencia de Trello; no sustituyen la fuente Markdown ni se duplican en el repositorio. Las guías en Trello reproducen `contexto_proyecto.md` y `AGENTS.md`; mantener sincronizadas cuando cambie la forma de trabajo. Git es fuente de verdad. Al cerrar fase archivar listas/tarjetas anteriores sin borrar historial.
