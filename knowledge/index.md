---
scope: [AGENTS.md, knowledge/**, documentacion/**, aplicacion/**, api/**, database/**, infraestructura/**]
---

# Ferreteria MyA · Knowledge Index

Lee solo lo que hace falta. La fuente documental vigente del proyecto es `documentacion/`.
`knowledge/` guarda reglas de trabajo, glosario y referencia visual/frontend.

Aliases: ferreteria, mya, ferreteriamya, Impulso, app, antiX, servo, servidor, HeidiSQL, DB.

| dominio | alcance | scope | keywords | entra con |
|---|---|---|---|---|
| frontend/global | visual | `aplicacion/interfaz/src/**` | estilo, css, layout, pantalla, versión UI, sidebar, react | `frontend/rules.md` |
| frontend/estetica (índice) | visual | `knowledge/estetica/**` | estética, identidad visual, diseño, paleta, color, tipografía, componente, gráfico, scroll, token, responsive, mobile, PWA, APK, shadcn, tailwind, react | `estetica/README.md` |
| frontend/estetica/identidad | visual | `knowledge/estetica/identidad-visual/**` | paleta, color, blanco, negro, amarillo, rojo, contraste, tipografía, fuente, espaciado, borde, radio, sombra, foco | `estetica/identidad-visual/README.md` |
| frontend/estetica/componentes | visual | `knowledge/estetica/componentes/**` | botón, input, formulario, tabla, paginación, tarjeta, panel, modal, menú, navegación, badge, estado | `estetica/componentes/README.md` |
| frontend/estetica/responsive | visual/sistema | `knowledge/estetica/responsive-mobile/**`, `knowledge/estetica/experiencia-multidispositivo/**` | responsive, mobile first, móvil, celular, breakpoint, tablet, escritorio, PWA, instalar app, APK, Capacitor | `estetica/responsive-mobile/README.md` |
| frontend/estetica/contexto | sistema | `knowledge/estetica/contexto-tecnico/**`, `knowledge/estetica/layout/**`, `knowledge/estetica/graficos/**`, `knowledge/estetica/scrolls/**`, `knowledge/estetica/filosofia-visual/**`, `knowledge/estetica/skills/**` | stack frontend, react, shadcn, tailwind, arquitectura, dashboard, gráfico, scroll, accesibilidad, agente frontend | `estetica/contexto-tecnico/README.md` |
| modulos/admin | sistema | `aplicacion/interfaz/src/modulos/**`, `aplicacion/servidor/src/modulos/**` | acceso, login, usuario, perfil, permiso, sucursal, configuración, sesión | `../documentacion/sistema/interfaz.md` |
| infra/base-de-datos | sistema | `documentacion/sistema/base_datos.md`, `database/**`, `infraestructura/**` | base, DB, MySQL, MariaDB, tabla, migración, HeidiSQL, SSH, Tailscale, permisos | `../documentacion/sistema/base_datos.md` |
| infra/despliegue | sistema | `documentacion/sistema/infraestructura.md`, `api/health.php`, `servidor-router.php` | servicio, 8082, health, arranque, cron, router, despliegue | `../documentacion/sistema/infraestructura.md` |
| flujo/actualizacion | sistema | `VERSION`, `documentacion/sistema/infraestructura.md` | push, rama, main, merge, versión, actualizar, commit, backup | `../documentacion/sistema/infraestructura.md` |

## Transversales

| archivo | keywords | entra con |
|---|---|---|
| `glosario.md` | glosario, vocabulario, qué quiere decir, significa, palabra del usuario, asociar palabra, vivo | lectura obligatoria; se escribe en la misma sesión (regla 27) |
| `../whoiam.md` | quién soy, mi nombre, identidad, jesus, carlos, bruno, dogo | lectura obligatoria (vacío = preguntar) |
| `reglas/22-documentacion-primero.md` | doc primero, una sola fuente, sin duplicar | siempre |
| `reglas/23-escalones-de-ejecucion.md` | escalones, tests, qué hace el agente | siempre |
| `reglas/25-mantener-el-enrutamiento.md` | cierre de sesión, keywords nuevas | al terminar |
| `reglas/26-sincronizar-modulos.md` | sincronizar modulo, estado actual, próximas actualizaciones, filosofía, bloque tocado | al terminar, si se tocó un módulo |
| `reglas/27-glosario-vivo.md` | glosario vivo, palabra nueva, decir una palabra, asociar a la página | en la misma sesión que aparece la palabra |
