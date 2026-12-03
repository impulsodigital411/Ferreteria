# Contexto técnico

Estado: `actual` para la infraestructura · `objetivo` para el frontend React.

## 1. Estado actual del repositorio

| Capa | Hoy | Evidencia |
|---|---|---|
| Frontend | HTML, CSS y JavaScript estáticos | `index.html`, `styles.css`, `app.js` |
| Datos de la demo | `localStorage` | `app.js:4`, `app.js:66`, `app.js:99` |
| Navegación | `data-section` + `showSection()` | `index.html:62-106`, `app.js:144` |
| Render | Funciones `render*` y `renderAll()` | `app.js:648` |
| Backend | PHP con servidor embebido en el puerto 8082 | `servidor-router.php` |
| API | `api/health.php` expone base y versión | `api/health.php` |
| Base de datos | MariaDB 10.4, solo `ferreteria_mya` | `database/schema.sql`, `docs/db/README.md` |
| Acceso externo | Cloudflare Tunnel `ferreteriamya` | `docs/tuneles/README.md` |
| Versión | Archivo `VERSION`, leído por la UI | `VERSION`, `api/health.php`, `app.js:729` |
| Build | No existe `package.json` ni bundler | raíz del repo |

El repositorio **todavía no tiene React, shadcn/ui, Tailwind ni build de
frontend**. Esta sección documenta la arquitectura objetivo y el procedimiento
para incorporarla.

## 2. Stack objetivo

| Tecnología | Rol | Decisión |
|---|---|---|
| React | Librería de UI | Componentes funcionales y hooks |
| Vite | Build y dev server | Reemplaza el HTML estático en el nuevo frontend |
| TypeScript | Tipado | Recomendado para contratos de componentes y API |
| Tailwind CSS | Estilos | Solo tokens del tema; sin valores arbitrarios |
| shadcn/ui | Componentes base | Se copian al repo y se adaptan a la identidad |
| Radix UI | Primitivas accesibles | Viene con shadcn/ui |
| Recharts | Gráficos | Integrado con los charts de shadcn/ui |
| Lucide React | Íconos | Trazo de 1.5 a 2 px, 16 a 20 px |
| PHP | Backend y API | Se mantiene la infraestructura actual |
| MariaDB | Persistencia | Solo `ferreteria_mya`, migraciones versionadas |
| Cloudflare Tunnel | Publicación | Publica HTTP 8082, siempre `main` |

Versiones: se fijan en `package.json` al iniciar la migración. No se documenta
una versión que todavía no está instalada.

## 3. Arquitectura frontend / backend

```
Navegador
  React SPA (Vite)
    |  fetch JSON  /api/*
    v
PHP (servidor embebido, puerto 8082)
    |  PDO
    v
MariaDB ferreteria_mya
```

Reglas:

- El frontend no habla con MySQL. Solo con la API.
- La API responde JSON con un sobre estable:

```json
{ "ok": true, "data": {}, "error": null }
{ "ok": false, "data": null, "error": { "code": "VALIDACION", "message": "..." } }
```

- Los errores de negocio se devuelven con código y mensaje en español.
- La sesión se maneja con cookie `HttpOnly`, `Secure` y `SameSite=Lax`.
- No se guardan secretos ni cadenas de conexión en el frontend.
- El frontend configura la URL base de la API por entorno
  (`VITE_API_URL`), no hardcodeada.
- Los endpoints se agrupan por módulo: `/api/ventas`, `/api/productos`, etc.
- No se implementa lógica de negocio en el cliente; se valida y se vuelve a
  validar en el servidor.

## 4. shadcn/ui

- Se instala con la CLI y los componentes se copian a `src/components/ui`.
- Los componentes generados se adaptan a los tokens de
  [paleta-de-colores.md](../identidad-visual/paleta-de-colores.md).
- No se edita el componente generado para un caso puntual: se crea una variante
  con `cva` o un wrapper.
- Se documentan solo los componentes que el proyecto usa.
- Los componentes de `ui/` son la base; los de negocio viven en
  `src/components/<modulo>/`.

## 5. Tailwind CSS

- Configuración con tokens en `tailwind.config` o `@theme` según la versión.
- Los colores, radios, sombras y tipografías salen del tema.
- Prohibido `bg-[#...]`, `text-[#...]` y medidas arbitrarias.
- Las variantes responsive son mobile first: `base`, `sm:`, `md:`, `lg:`, `xl:`.
- No se usa `!important` salvo en una utilidad de impresión.
- El modo oscuro queda pendiente; no se activa por defecto.

## 6. Base de datos

- Motor: MariaDB 10.4 en `dogoantix`, `127.0.0.1:3306`.
- Base única: `ferreteria_mya`.
- Conexión siempre con `-h 127.0.0.1`.
- Esquema fuente: `database/schema.sql`.
- Migraciones: `database/migraciones/NNN_descripcion.sql`, aplicadas una vez y
  registradas en `_migraciones`.
- Tablas y columnas en español.
- Nunca se accede a otras bases del mismo servidor.
- MySQL no se publica por Cloudflare; el acceso remoto es por SSH/Tailscale.

## 7. Cloudflare Tunnel

- Túnel del proyecto: `ferreteriamya`.
- Publica HTTP `127.0.0.1:8082`.
- Publica siempre `main`, nunca ramas de desarrollo.
- La URL `trycloudflare.com` cambia al reiniciar; se lee la última línea del log.
- No se tocan los túneles `ssh`, `mariasanta`, `habittracker` ni el de base de
  datos del ERP.
- El túnel no publica MariaDB.

## 8. Ejecución durante el desarrollo

### Frontend React (cuando exista)

```sh
npm install
npm run dev
```

- Vite sirve en `http://localhost:5173`.
- El proxy de Vite redirige `/api` a `http://127.0.0.1:8082`.
- El backend PHP sigue corriendo en 8082.

### Backend PHP

```sh
php -S 127.0.0.1:8082 servidor-router.php
```

### Verificación

1. Abrir la app en el navegador.
2. Probar login y un módulo con datos.
3. Verificar `/api/health.php`: base y versión.
4. Probar en 360, 390, 768 y 1280 px.
5. Probar teclado: tab, enter, esc.
6. Confirmar que no hay errores en consola ni scroll horizontal.

### Publicación

- El flujo de versión y push está en `docs/actualizacion/README.md`.
- El túnel publica `main`; el número de versión se sube en `VERSION`.
- No se reinicia el túnel si ya sirve la versión nueva.

## 9. Restricciones que afectan el frontend

- No se agregan dependencias sin autorización.
- No se escribe en la base desde el frontend.
- No se suben secretos al repositorio.
- No se cambia la identidad de la demo actual en esta etapa.
- No se mergea a `main` por iniciativa propia: lo decide el dev; si lo pide explícitamente, el agente hace el merge.
- Sin emojis en la UI ni en la documentación.

## 10. Criterios de aceptación

- [ ] El frontend consume solo la API, nunca MySQL.
- [ ] La URL de la API es configurable por entorno.
- [ ] Los componentes de shadcn/ui están adaptados a los tokens.
- [ ] No hay colores ni medidas hardcodeadas.
- [ ] La ejecución local está documentada y funciona.
