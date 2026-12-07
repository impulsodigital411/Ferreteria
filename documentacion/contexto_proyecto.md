# Guía para desarrolladores — MyA – La Ferretera

Impulso desarrolla un sistema web para dos sucursales, ampliable, que centraliza ventas, existencias y caja. Catálogo previsto: más de 20.000 productos. Prioridad: rapidez en mostrador, integridad de stock y seguridad.

## Cómo trabajamos
- Trello muestra solo la fase activa: Documentación, Tareas, En proceso, Revisión / Testeo, Terminadas.
- Leé la sección «Para el desarrollador» de tu tarjeta, entendé el resultado y entregá al agente la sección técnica completa. No improvises requisitos.
- Trabajá en una rama por cambio funcional. Revisá el diff, verificá los criterios y probá antes de integrar; una persona distinta revisa cuando sea posible.
- Nombres propios de archivos y carpetas en español, descriptivos, sin números de tarea ni versiones duplicadas; respetar nombres exigidos por herramientas.
- Actualizá la sección documental vigente; Git conserva el historial. No acumules informes ni documentación obsoleta.

## Qué estamos haciendo
Fase 0: aprobar requisitos, alcance, arquitectura, datos y pruebas. No construir módulos aún. Después, implementar el MVP por incrementos: base segura → catálogo e inventario → ventas y caja → validación integral. La presentación del 02/01/2027 es propuesta a ratificar; no equivale a habilitación fiscal.

## Dónde consultar
- [Requerimientos](requerimientos.md) y [decisiones pendientes](alcance_preliminar.md).
- [Mapa de impacto](mapa_impacto.md), [mapa de historias](mapa_historias.md) y [roadmap](roadmap.md).
- [Infraestructura](infraestructura.md): conexiones ya configuradas; puente PHP temporal. No tocar servicios ajenos ni divulgar credenciales.
- [Instrucciones para agentes](../AGENTS.md).

**Terminado:** resultado revisado, pruebas o verificaciones documentales superadas, documentación actualizada, sin cambios fuera de alcance; aprobación antes de integrar.

## Herramientas
TypeScript y Node.js comunicados como elegidos. MariaDB y Linux antiX existentes; SSH/Tailscale y Cloudflare Tunnel configurados previamente. React, Vite, Tailwind y shadcn/ui constan como propuesta previa; confirmar frameworks y versiones definitivos. Git/GitHub, Trello, agentes y Markdown. PHP es puente temporal.
