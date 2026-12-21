# Changelog de conocimiento

Formato: `YYYY-MM-DD · módulo o dominio · qué cambió · archivos tocados`

- 2026-11-28 · enrutamiento · adopción del protocolo de documentación modular · PROTOCOLO-DOCUMENTACION.md, ROUTER.md, knowledge/index.md, knowledge/glosario.md, knowledge/manifest.json
- 2026-11-28 · modulos · alta del índice con 11 secciones del sidebar y dos módulos documentados · knowledge/modulos/README.md, knowledge/modulos/dashboard/**, knowledge/modulos/ventas/**
- 2026-11-28 · frontend/global · versión de la UI alineada con VERSION · index.html:114, app.js
- 2026-11-28 · infra/despliegue · rutas internas del router bloqueadas · servidor-router.php:16
- 2026-11-28 · README · credenciales de la demo corregidas según código · README.md, app.js:43-44
- 2026-11-28 · modulos · reordenados a una carpeta por módulo con un `.md` por bloque; 11 módulos completos (34 fichas) · knowledge/modulos/README.md, knowledge/modulos/*/Bloques/**, knowledge/manifest.json, knowledge/index.md, ROUTER.md
- 2026-11-28 · identidad/dev · `whoiam.md` local y vacío para identificar al dev al arrancar · whoiam.md, .gitignore, AGENTS.md, ROUTER.md, knowledge/index.md, knowledge/manifest.json, servidor-router.php
- 2026-11-28 · modulos · auditoría de los 34 bloques contra index.html/app.js; README con filosofía, estado actual y próximas actualizaciones; regla 26 de sincronización · knowledge/modulos/**/README.md, knowledge/modulos/AGENT-BASE.md, knowledge/modulos/README.md, knowledge/reglas/26-sincronizar-modulos.md, AGENTS.md, ROUTER.md, knowledge/index.md, knowledge/manifest.json
- 2026-11-28 · vocabulario/glosario · glosario vivo: palabra del usuario → módulo/bloque con referencia; regla 27 de carga en la misma sesión · knowledge/glosario.md, knowledge/reglas/27-glosario-vivo.md, AGENTS.md, ROUTER.md, knowledge/index.md, knowledge/manifest.json
- 2026-11-28 · flujo/actualizacion · versión 0.0.02; el sidebar lee /VERSION y no lleva número fijo · VERSION, AGENTS.md, ROUTER.md, docs/actualizacion/README.md
- 2026-12-03 · frontend/estetica · alta de la base visual y técnica: paleta oficial, componentes, scrolls, gráficos, layout, filosofía, contexto técnico, responsive mobile first, experiencia multidispositivo y skills · knowledge/estetica/** · knowledge/index.md, knowledge/manifest.json, ROUTER.md, knowledge/glosario.md
- 2026-12-03 · flujo/actualizacion · el agente puede mergear a main cuando el dev lo pide explícitamente; nunca por iniciativa propia · AGENTS.md, ROUTER.md, docs/actualizacion/README.md, docs/tuneles/README.md, knowledge/glosario.md, knowledge/reglas/23-escalones-de-ejecucion.md, knowledge/estetica/contexto-tecnico/README.md

- 2026-12-20 · frontend/sidebar · versión visible en sidebar como VERSION - commit; salud expone version/commit · aplicacion/interfaz/src/componentes/Navegacion.tsx, aplicacion/interfaz/src/Aplicacion.tsx, aplicacion/interfaz/src/servicios/api.ts, aplicacion/servidor/src/rutas/ruta-salud.ts, aplicacion/servidor/src/configuracion/configuracion.ts, aplicacion/servidor/src/servidor.ts
- 2026-12-20 · knowledge · reorientado de demo estática a interfaz React/Fastify; rutas rotas a docs/index.html/app.js limpiadas · knowledge/index.md, knowledge/manifest.json, knowledge/glosario.md, knowledge/frontend/rules.md, knowledge/estetica/README.md, knowledge/estetica/contexto-tecnico/README.md, knowledge/reglas/25-mantener-el-enrutamiento.md, knowledge/reglas/26-sincronizar-modulos.md, knowledge/reglas/27-glosario-vivo.md
