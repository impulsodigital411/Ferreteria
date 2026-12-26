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
| modulos/compras-imagenes | sistema | `aplicacion/servidor/src/modulos/compras/procesamiento-imagenes.ts`, `procesador-sharp.ts`, `procesador-imagemagick.ts`, `reglas-imagenes.ts`, `muestras-imagenes.ts`, `comprobar-imagenes.ts`, `adjuntos-almacenamiento.ts`, `adjuntos.test.ts`, `documentacion/sistema/compras.md` | adjunto, adjuntos, imagen, sharp, ImageMagick, magick, identify, convert, SIGILL, SSE4.1, SSE4.2, AVX, procesador, compresión, metadatos, orientación, WebP, JPEG, PNG, 10 MiB, preflight | `../documentacion/sistema/compras.md`, `../documentacion/sistema/infraestructura.md` |
| infra/base-de-datos | sistema | `documentacion/sistema/base_datos.md`, `database/**`, `infraestructura/**` | base, DB, MySQL, MariaDB, tabla, migración, HeidiSQL, SSH, Tailscale, permisos | `../documentacion/sistema/base_datos.md` |
| infra/despliegue | sistema | `documentacion/sistema/infraestructura.md`, `documentacion/sistema/api.md`, `despliegue/**`, `aplicacion/servidor/src/servidor.ts`, `aplicacion/servidor/src/interfaz/**`, `aplicacion/servidor/src/inicio-servidor.ts`, `aplicacion/servidor/src/configuracion/configuracion.ts`, `aplicacion/servidor/src/modulos/compras/comprobar-imagenes.ts`, `aplicacion/servidor/src/modulos/compras/muestras-imagenes.ts`, `aplicacion/servidor/.env.example`, `README.md` | servicio, despliegue, arranque, producción, online, Node, Fastify, React, static, estáticos, assets, SPA, fallback, interfaz, FERRETERIA_INTERFAZ_DIR, release, symlink, rollback, revertir, Cloudflare, túnel, health, logs, variables, versión, commit, preflight, procesador, sharp, ImageMagick, SIGILL, SSE4.1 | `../documentacion/sistema/infraestructura.md`, `../documentacion/sistema/api.md` |
| flujo/actualizacion | sistema | `VERSION`, `despliegue/**`, `documentacion/sistema/infraestructura.md`, `documentacion/sistema/api.md`, `aplicacion/servidor/src/configuracion/configuracion.ts`, `aplicacion/servidor/src/interfaz/archivos-estaticos.ts`, `aplicacion/servidor/src/rutas/ruta-salud.ts`, `package.json`, `package-lock.json` | push, rama, main, merge, versión, actualizar, actualización, desplegar, commit, FERRETERIA_VERSION, FERRETERIA_COMMIT, FERRETERIA_INTERFAZ_DIR, migraciones, compilar, `npm ci`, release, rollback, revertir | `../documentacion/sistema/infraestructura.md`, `../VERSION` |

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
