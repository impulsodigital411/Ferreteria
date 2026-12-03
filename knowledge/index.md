---
scope: [AGENTS.md, ROUTER.md, PROTOCOLO-DOCUMENTACION.md, knowledge/**, docs/**, index.html, app.js, api/**]
---

# Ferreteria MyA · Knowledge Index — lo único que lee el router al arrancar

Reglas: nunca listar `knowledge/**` recursivo · filtrar por scope y alcance ·
nombre explícito del usuario = override · palabras que matchean varias filas se
resuelven en `ROUTER.md` · dominio localizado = ficha afectada, nunca el dominio
entero.

Aliases: ferreteria, mya, ferreteriamya, Impulso, app, demo, antiX, servo,
servidor, HeidiSQL, DB.

| dominio | alcance | scope | keywords | entra con |
|---|---|---|---|---|
| frontend/global | visual | `index.html`, `styles.css`, `app.js` | estilo, css, layout, pantalla, versión UI | `frontend/rules.md` |
| frontend/estetica (índice) | visual | `knowledge/estetica/**` | estética, identidad visual, diseño, paleta, color, tipografía, componente, gráfico, scroll, token, responsive, mobile, PWA, APK, shadcn, tailwind, react | `estetica/README.md` |
| frontend/estetica/identidad | visual | `knowledge/estetica/identidad-visual/**` | paleta, color, blanco, negro, amarillo, rojo, contraste, tipografía, fuente, espaciado, borde, radio, sombra, foco | `estetica/identidad-visual/README.md` |
| frontend/estetica/componentes | visual | `knowledge/estetica/componentes/**` | botón, input, formulario, tabla, paginación, tarjeta, panel, modal, menú, navegación, badge, estado | `estetica/componentes/README.md` |
| frontend/estetica/responsive | visual/sistema | `knowledge/estetica/responsive-mobile/**`, `knowledge/estetica/experiencia-multidispositivo/**` | responsive, mobile first, móvil, celular, breakpoint, tablet, escritorio, PWA, instalar app, APK, Capacitor | `estetica/responsive-mobile/README.md` |
| frontend/estetica/contexto | sistema | `knowledge/estetica/contexto-tecnico/**`, `knowledge/estetica/layout/**`, `knowledge/estetica/graficos/**`, `knowledge/estetica/scrolls/**`, `knowledge/estetica/filosofia-visual/**`, `knowledge/estetica/skills/**` | stack frontend, react, shadcn, tailwind, arquitectura, dashboard, gráfico, scroll, accesibilidad, agente frontend | `estetica/contexto-tecnico/README.md` |
| modulos (índice) | sistema | `index.html:62-106` | módulo, sidebar, menú, página, mapa, carpeta | `modulos/README.md` → `modulos/<modulo>/README.md` |
| modulos/* | visual | 11 `data-section` de `index.html:63-103` | dashboard, producto, categoría, movimiento, compra, venta, caja, reporte, empleado, asistencia, usuario | `modulos/<modulo>/Bloques/<bloque>.md` |
| infra/base-de-datos | sistema | `docs/db/**`, `database/**` | base, DB, MySQL, MariaDB, tabla, migración, HeidiSQL, SSH, Tailscale, permisos | `../docs/db/README.md` |
| infra/despliegue | sistema | `docs/despliegue/**`, `api/health.php`, `servidor-router.php` | servicio, 8082, health, arranque, cron, router | `../docs/despliegue/README.md` |
| infra/tunel | sistema | `docs/tuneles/**`, `~/cloudflared/**` | túnel, Cloudflare, URL, trycloudflare, activar, desactivar | `../docs/tuneles/README.md` |
| flujo/actualizacion | sistema | `docs/actualizacion/**`, `VERSION`, `~/bin/actualizar-ferreteria.sh` | push, rama, main, merge, versión, actualizar, backup, migraciones pendientes | `../docs/actualizacion/README.md` |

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
