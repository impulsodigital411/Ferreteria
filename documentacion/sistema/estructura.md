# Estructura técnica de la base

Base técnica local del monolito modular. No incluye módulos funcionales del negocio. El puente PHP existente y los archivos protegidos se conservan sin cambios.

## Versiones comprobadas

| Componente | Versión |
|---|---|
| Node.js | 26.14.0 (probado localmente; `engines` del proyecto: `>=20.19.0`) |
| npm | 11.21.3 |
| TypeScript | 5.9.3 |
| Fastify | 5.8.4 |
| @fastify/cors | 11.2.0 |
| React | 19.2.5 |
| React DOM | 19.2.5 |
| Vite | 6.4.6 |
| Tailwind CSS | 4.2.2 |
| @tailwindcss/vite | 4.2.2 |
| shadcn/ui (configuración) | estilo `new-york`, base `neutral`, sin RSC |
| Vitest | 3.2.7 |
| Playwright (dependencia instalada por lockfile) | no se ejecutaron pruebas E2E en esta etapa |
| tsx | 4.21.0 |

Las versiones quedan fijadas en `package-lock.json`.

## Árbol real incorporado

```text
aplicacion/
  servidor/
    .env.example
    package.json
    tsconfig.json
    vitest.config.ts
    src/
      inicio-servidor.ts
      servidor.ts
      servidor.test.ts
      configuracion/
        configuracion.ts
      rutas/
        ruta-salud.ts
  interfaz/
    .env.example
    components.json
    index.html
    package.json
    tsconfig.json
    tsconfig.node.json
    vite.config.ts
    vitest.config.ts
    src/
      Aplicacion.prueba.tsx
      Aplicacion.tsx
      configuracion-pruebas.ts
      estilos.css
      punto-entrada.tsx
      componentes/
        ui/
          tarjeta.tsx
      ganchos/
      utilidades/
        utilidades.ts
package.json
package-lock.json
tsconfig.base.json
```

## Responsabilidades

- `package.json` (raíz): workspaces npm (`aplicacion/servidor`, `aplicacion/interfaz`) y scripts de desarrollo, compilación y pruebas.
- `tsconfig.base.json`: opciones TypeScript comunes (strict, ES2022).
- `aplicacion/servidor/src/inicio-servidor.ts`: arranque del proceso Fastify.
- `aplicacion/servidor/src/servidor.ts`: construcción del servidor, CORS, registro de rutas, manejadores de 404 y errores.
- `aplicacion/servidor/src/configuracion/configuracion.ts`: carga y validación de variables de entorno del servidor.
- `aplicacion/servidor/src/rutas/ruta-salud.ts`: endpoint `GET /api/salud` para comprobación local.
- `aplicacion/servidor/src/servidor.test.ts`: prueba de integración con `inject` sobre la ruta de salud.
- `aplicacion/interfaz/src/punto-entrada.tsx`: montaje React y carga de estilos.
- `aplicacion/interfaz/src/Aplicacion.tsx`: pantalla inicial mínima de verificación.
- `aplicacion/interfaz/src/componentes/ui/tarjeta.tsx`: componente base estilo shadcn/ui.
- `aplicacion/interfaz/src/utilidades/utilidades.ts`: utilitario `combinarClases` (`clsx` + `tailwind-merge`).
- `aplicacion/interfaz/src/Aplicacion.prueba.tsx`: prueba de renderizado de la pantalla inicial.

## Configuración local (sin secretos)

- Servidor: copiar `aplicacion/servidor/.env.example` como `aplicacion/servidor/.env` si se necesita cambiar valores. Variables: `PUERTO_SERVIDOR` (predeterminado `3001`), `HOST_SERVIDOR` (`127.0.0.1`), `ORIGEN_INTERFAZ` (`http://127.0.0.1:5173`).
- Interfaz: `aplicacion/interfaz/.env.example` incluye `VITE_NOMBRE_APLICACION` como ejemplo; no es obligatoria para arrancar.
- No se usan credenciales de base de datos ni secretos en esta base técnica.

## Comandos comprobados

Ejecutados desde la raíz del repositorio (`C:\impulso\ferreteria 2`):

```sh
npm install
npm run compilar:servidor
npm run compilar:interfaz
npm run pruebas
npm run desarrollo:servidor
npm run desarrollo:interfaz
npm run desarrollo
npm run pruebas:extremo-a-extremo
```

Comprobaciones realizadas:
- `npm install`: instaló dependencias desde `package.json` y generó `package-lock.json`.
- `npm run compilar:servidor`: compilación TypeScript exitosa.
- `npm run compilar:interfaz`: comprobación TypeScript y build de Vite exitosos.
- `npm run pruebas`: 1 prueba de servidor y 1 prueba de interfaz aprobadas.
- `npm run desarrollo`: levanta servidor e interfaz en paralelo con `concurrently` (Windows) y permite detener ambos con `Ctrl+C` (verificado: ambos respondieron 200 y los puertos quedaron libres al detener).
- `npm run pruebas:extremo-a-extremo`: prueba Playwright configurada (`aplicacion/interfaz/pruebas-extremo-a-extremo/pantalla-inicial.spec.ts`) para abrir y renderizar la interfaz en navegador. **No aprobada por ejecución en este entorno:** se comprobó red y se intentó instalar navegadores Playwright (Chromium descargado), pero el ejecutable headless no quedó utilizable en `ms-playwright` y el lanzamiento de Edge del sistema falló bajo Playwright (`browserType.launch: Target page, context or browser has been closed`). La prueba existe y está lista para ejecutarse cuando haya un navegador Playwright/Chromium funcional.
- `npm run desarrollo:servidor`: servidor activo en `http://127.0.0.1:3001`; `GET /api/salud` respondió `200` con `ok: true`.
- `npm run desarrollo:interfaz`: Vite activo en `http://127.0.0.1:5173/`; la página inicial respondió `200`.

## Compatibilidad Node.js LTS

- Comprobado en este entorno: Node.js v26.14.0 (línea actual; Node reporta `process.release.lts = "Lithium"` en esta build) y npm 11.21.3.
- El proyecto declara `engines.node: ">=20.19.0"` para compatibilidad con Node.js LTS (20/22/24). No se cambió la versión global ni el entorno del usuario.
- **Bloqueo:** no hay otra versión de Node.js LTS instalada en el sistema (solo `C:\Program Files\nodejs\node.exe`; sin nvm/fnm/volta detectados). No se verificó ejecución real bajo Node 20/22/24 LTS en esta máquina.

## Límites

- Sin módulos de negocio, sin contratos de API funcionales y sin pantallas finales.
- No se modificaron `index.php`, `servidor-router.php`, `api/health.php`, `infraestructura/conexion_base.php`, `VERSION`, `database/schema.sql` ni `database/migraciones/`.
- No se ejecutaron despliegues, migraciones ni conexión a servicios remotos.
