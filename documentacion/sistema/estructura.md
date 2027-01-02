# Estructura técnica de la base

Base técnica local del monolito modular. No incluye módulos funcionales del negocio. La publicación vigente usa React, Fastify y MariaDB; el puente PHP existente y los archivos protegidos se conservan como legado sin cambios. [Infraestructura y despliegue](infraestructura.md).

## Versiones comprobadas

| Componente | Versión |
|---|---|
| Node.js | 24.12.0 LTS (Krypton) |
| npm | 11.6.2 |
| TypeScript | 5.9.3 |
| Fastify | 5.12.9 |
| @fastify/cors | 11.4.3 |
| MariaDB Connector/Node.js | 3.5.5 |
| sharp | 0.35.6 |
| React | 19.3.1 |
| React DOM | 19.3.1 |
| Vite | 6.4.6 |
| @vitejs/plugin-react | 4.7.0 |
| Tailwind CSS | 4.3.5 |
| @tailwindcss/vite | 4.3.5 |
| shadcn/ui (configuración) | estilo `new-york`, base `neutral`, sin RSC |
| Vitest y @vitest/mocker | 4.1.12 en ambos workspaces |
| Playwright | 1.66.0, Chromium Headless Shell 160.0.8195.19 |
| tsx | 4.23.16 |

Las versiones de las dependencias npm quedan fijadas en `package-lock.json`.

## Árbol real incorporado

```text
despliegue/
  comun.sh
  desplegar.sh
  detener-servidor.sh
  iniciar-servidor.sh
  revertir.sh
  verificar-servidor.sh
  instalar-envoltorios.sh
  envoltorios/
    actualizar-ferreteria.sh
    iniciar-ferreteria.sh
    sincronizar-ferreteria.sh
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
        configuracion.test.ts
      interfaz/
        archivos-estaticos.ts
        archivos-estaticos.test.ts
      infraestructura/
        conexion.ts
        decimales.ts
        errores-http.ts
        identificadores.ts
        validaciones.ts
        migraciones.test.ts
      modulos/
        acceso/
          rutas-acceso.ts
          solicitud-acceso.ts
          sesiones.ts
          contrasenas.ts
          acceso.test.ts
          mariadb-pruebas.ts
        permisos/
          capacidades.ts
          catalogo.ts
          evaluador.ts
          guardas.ts
          asignaciones.ts
          rutas-asignaciones.ts
          permisos.test.ts
        usuarios/
          rutas-usuarios.ts
          usuarios.ts
          usuarios.test.ts
          administracion-pruebas.ts
        perfiles/
          rutas-perfiles.ts
          perfiles.ts
        sucursales/
          rutas-sucursales.ts
          sucursales.ts
          sucursales.test.ts
        configuraciones/
          rutas-configuraciones.ts
          configuraciones.ts
          valores.ts
        cajas/
          comunes.ts
          cajas.ts
          rutas-cajas.ts
          cajas.test.ts
        proveedores/
          rutas-proveedores.ts
          proveedores.ts
          proveedores.test.ts
        compras/
          compras.ts
          adjuntos-almacenamiento.ts
          adjuntos.ts
          procesamiento-imagenes.ts
          procesador-sharp.ts
          procesador-imagemagick.ts
          reglas-imagenes.ts
          muestras-imagenes.ts
          comprobar-imagenes.ts
          rutas-compras.ts
          compras.test.ts
          adjuntos.test.ts
        inventario/
          inventario.ts
          comunes.ts
          existencias.ts
          ajustes.ts
          conteos-iniciales.ts
          rutas-inventario.ts
          inventario.test.ts
        precios/
          comunes.ts
          precios.ts
          sugerencias.ts
          ajustes-masivos.ts
          rutas-precios.ts
          precios.test.ts
        ventas/
          comunes.ts
          articulos.ts
          calculo.ts
          confirmacion.ts
          rutas-ventas.ts
          ventas.test.ts
      servicios/
        auditoria.ts
        administrador-operativo.ts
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
    playwright.config.ts
    pruebas-extremo-a-extremo/
      administracion.spec.ts
      cajas.spec.ts
    src/
      Aplicacion.prueba.tsx
      Aplicacion.tsx
      configuracion-pruebas.ts
      estilos.css
      tema.css
      punto-entrada.tsx
      componentes/
        controles.tsx
        Navegacion.tsx
        ui/
          tarjeta.tsx
      ganchos/
        operaciones.ts
      modulos/
        acceso/
          Ingreso.tsx
        usuarios/
          Usuarios.tsx
        perfiles/
          Perfiles.tsx
        permisos/
          PermisosEntidad.tsx
        sucursales/
          Sucursales.tsx
          Asignaciones.tsx
        configuraciones/
          Configuraciones.tsx
        proveedores/
          Proveedores.tsx
        compras/
          Compras.tsx
        inventario/
          Inventario.tsx
          Existencias.tsx
          Lotes.tsx
          Movimientos.tsx
          Ajustes.tsx
          Conteos.tsx
        cajas/
          Cajas.tsx
          SesionesCaja.tsx
          DetalleSesion.tsx
          comunes.ts
          Cajas.prueba.tsx
      servicios/
        api.ts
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
- `aplicacion/servidor/src/servidor.ts` construye Fastify, configura CORS, asigna identificadores y cierra el pool al detenerse.
- `aplicacion/servidor/src/configuracion/` carga la configuración HTTP y las credenciales privadas de MariaDB, con pruebas de lectura literal y precedencia. Valida `FERRETERIA_ADJUNTOS_DIR`, `FERRETERIA_INTERFAZ_DIR`, `FERRETERIA_PROCESADOR_IMAGENES`, `FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS` y que los dos directorios no se superpongan.
- `aplicacion/servidor/src/infraestructura/` contiene el pool y el formato común de errores HTTP.
- `aplicacion/servidor/src/rutas/ruta-salud.ts` registra la salud general con `version` y `commit`, y la comprobación de MariaDB. Las pruebas de integración en `servidor.test.ts` usan `inject` y simulan indisponibilidad con un socket local. [Contrato y pruebas de la API](api.md) · [Versionado y actualización](infraestructura.md#actualizaciones).
- `aplicacion/servidor/src/interfaz/archivos-estaticos.ts` publica el build de React en el mismo origen que la API cuando `FERRETERIA_INTERFAZ_DIR` está definido: índices sin caché, assets inmutables, respaldo de rutas del cliente y rechazo de escapes, archivos ocultos, enlaces externos y rutas de API. `archivos-estaticos.test.ts` cubre esos casos.
- `despliegue/` contiene el mecanismo versionado de publicación: `desplegar.sh` exporta el commit con `git archive`, compila en staging, ejecuta el preflight del procesador de imágenes antes de detener el servidor activo, activa releases con enlace simbólico atómico y revierte si falla la verificación; `revertir.sh`, `iniciar-servidor.sh`, `detener-servidor.sh` y `verificar-servidor.sh` operan el runtime `/home/dogo/ferreteria-mya-app` sin tocar MariaDB, adjuntos ni el túnel. `comun.sh` comparte el bloqueo, validación y preflight; `instalar-envoltorios.sh` y `envoltorios/` integran los scripts de `/home/dogo/bin`. [Procedimiento](infraestructura.md#actualizaciones).
- `aplicacion/servidor/src/modulos/acceso/` implementa el ingreso, la consulta de identidad y el cierre de sesiones individuales. Incluye pruebas contra una instancia local temporal de MariaDB. [Autenticación y sesiones](autenticacion.md).
- `aplicacion/servidor/src/modulos/permisos/` contiene el catálogo, las guardas Fastify y los cambios transaccionales de concesiones. `aplicacion/servidor/src/servicios/auditoria.ts` registra los eventos de las operaciones autorizadas. [Permisos](permisos.md) y [auditoría](auditoria.md).
- `aplicacion/servidor/src/modulos/usuarios/` y `modulos/perfiles/` gestionan cuentas, perfiles personalizados y reglas explícitas de permisos. `servicios/administrador-operativo.ts` protege el acceso del último administrador en flujos de cuentas y de sedes. [Usuarios y perfiles](usuarios.md).
- `aplicacion/servidor/src/modulos/sucursales/` y `modulos/configuraciones/` gestionan sedes y asignaciones, el cambio de sucursal de una sesión y la configuración por ámbito. [Sucursales](sucursales.md) y [configuración](configuracion.md).
- `aplicacion/servidor/src/modulos/proveedores/` administra la ficha de proveedores y consulta su historial de ingresos por sucursal activa y fechas, con ocultamiento de costos sin `costos.consultar`. [Proveedores e historial](proveedores.md).
- `aplicacion/servidor/src/modulos/compras/` registra recepciones idempotentes con validación de catálogo, conversiones exactas, lotes, movimientos, existencias, conciliación de saldos y auditoría, y administra adjuntos privados con `adjuntos-almacenamiento.ts` (clave aleatoria, escritura atómica y verificación de hash), `procesamiento-imagenes.ts` (cola, tiempo máximo y selección de procesador), `procesador-sharp.ts`, `procesador-imagemagick.ts`, `reglas-imagenes.ts`, `muestras-imagenes.ts`, `comprobar-imagenes.ts` (preflight) y `adjuntos.ts` (transacción, permisos, auditoría y descarga). `modulos/inventario/` conserva la consulta de lotes y agrega existencias por sucursal, stock mínimo, ajustes trazables, movimientos y conteos iniciales conciliables; `modulos/precios/` administra precios generales y excepciones locales con versión e historial, sugerencias por margen y ajustes masivos con vista previa, idempotencia y concurrencia; `modulos/cajas/` administra cajas, sesiones, movimientos manuales, resumen por medio, arqueos y cierre, y exporta el contrato transaccional para movimientos vinculados de venta y devolución. `modulos/ventas/` implementa la consulta operativa de artículos, el cálculo previo y la confirmación transaccional de ventas con idempotencia, bloqueo de stock, pagos, movimientos de caja y consulta individual; `confirmacion.ts` reutiliza el contrato transaccional de `modulos/cajas/`. `infraestructura/decimales.ts` centraliza la aritmética decimal exacta. [Compras, lotes y adjuntos](compras.md) · [Inventario](inventario.md) · [Precios](precios.md) · [Cajas](cajas.md) · [Ventas](ventas.md).
- `aplicacion/interfaz/src/punto-entrada.tsx`: montaje React y carga de estilos.
- `aplicacion/interfaz/src/Aplicacion.tsx` monta la interfaz de administración y mantiene el contexto de sesión. [Interfaz administrativa](interfaz.md).
- `aplicacion/interfaz/src/modulos/` reúne las pantallas de acceso, usuarios, perfiles, permisos, sucursales, configuraciones, proveedores, compras, inventario y cajas. `servicios/api.ts` centraliza las solicitudes, los tipos de cajas y la consulta de salud que muestra versión y commit en la barra lateral. [Interfaz administrativa](interfaz.md).
- `aplicacion/interfaz/src/modulos/cajas/` integra la administración de cajas, el selector y listado de sesiones, el resumen por medio, el historial de movimientos y los modales de movimiento manual, arqueo y cierre. Usa las capacidades de caja, `claveIdempotencia` y aritmética `BigInt` para la diferencia de arqueo; `Cajas.prueba.tsx` simula la API con `fetch`. [Interfaz de cajas](cajas.md#interfaz-administrativa).
- `aplicacion/interfaz/src/componentes/ui/tarjeta.tsx`: componente base estilo shadcn/ui.
- `aplicacion/interfaz/src/utilidades/utilidades.ts`: utilitario `combinarClases` (`clsx` + `tailwind-merge`).
- `aplicacion/interfaz/src/Aplicacion.prueba.tsx` verifica acceso inicial, controles de lista y el tratamiento de errores HTTP.
- `aplicacion/interfaz/pruebas-extremo-a-extremo/administracion.spec.ts` ejecuta los recorridos de administración en Chromium contra Fastify y MariaDB temporal. `cajas.spec.ts` valida en una instancia aislada propia el ciclo de caja, los permisos y el aislamiento por sucursal. [Pruebas y capturas](interfaz.md#pruebas-y-capturas).

## Configuración local (sin secretos)

- Servidor: copiar `aplicacion/servidor/.env.example` como `aplicacion/servidor/.env` si se necesita cambiar valores. Variables: `PUERTO_SERVIDOR` (predeterminado `3001`), `HOST_SERVIDOR` (`127.0.0.1`), `ORIGEN_INTERFAZ` (`http://127.0.0.1:5173`), `FERRETERIA_ADJUNTOS_DIR` (`almacenamiento-privado/adjuntos-compra`, fuera de la interfaz y excluido por Git), `FERRETERIA_PROCESADOR_IMAGENES` (`sharp`; en antiX x86_64 sin SSE4.1 usar `imagemagick`), `FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS` (`20000`) y `FERRETERIA_INTERFAZ_DIR` (sin definir en desarrollo; ruta al build para publicar React desde Fastify).
- Despliegue: `despliegue/desplegar.sh` publica desde Fastify y exporta `FERRETERIA_VERSION` y `FERRETERIA_COMMIT` desde los metadatos del release. El commit no se deduce de Git en tiempo de ejecución. [Configuración de la API](api.md#conexión-y-configuración) · [Actualización segura](infraestructura.md#actualizaciones).
- Interfaz: `aplicacion/interfaz/.env.example` incluye `VITE_NOMBRE_APLICACION` como ejemplo; no es obligatoria para arrancar.
- La comprobación de MariaDB carga el `.env.local` privado de la raíz. El ejemplo del workspace documenta los ajustes del pool. [Configuración de la API](api.md#conexión-y-configuración).

## Comandos comprobados

La validación de la API comprobó MariaDB real, la respuesta 503 durante una indisponibilidad aislada y la compilación. Las 20 pruebas del servidor y la prueba de la interfaz aprobaron. [Resultados de la API](api.md#validación-del-15122026).

Validación de la actualización de Vitest del 15/12/2026 desde la raíz del repositorio en Windows, con Node.js 24.12.0 LTS y npm 11.6.2.

| Comando | Resultado observado |
|---|---|
| `npm ci` | Instalación reproducible completada con 257 paquetes. npm emitió un aviso de obsolescencia para `whatwg-encoding@3.1.1`. |
| `npm run compilar` | TypeScript del servidor y de la interfaz, y compilación de producción de Vite 6.4.6, completados. |
| `npm run pruebas` | 1 prueba de servidor y 1 de interfaz aprobadas con Vitest 4.1.12. |
| `npm audit` | 0 vulnerabilidades en el árbol instalado, incluidas las dependencias de desarrollo. |
| `npm exec --workspace @ferreteria/interfaz -- playwright install --only-shell chromium` | Chrome Headless Shell 160.0.8195.19, revisión de Playwright 1259, instalado en la caché local. |
| `npm run pruebas:extremo-a-extremo` | `pantalla-inicial.spec.ts` aprobada en Chromium headless. La ejecución completa tardó 4,4 s. |

En la validación previa de la estructura, `npm run desarrollo` levantó ambos procesos con `concurrently` y liberó los puertos al detenerlos con `Ctrl+C`. `GET /api/salud` y la página inicial de la interfaz respondieron HTTP 200.

El 17/12/2026 se verificó la API de administración en MariaDB 10.4.32 local aislada. Compilaron ambos workspaces. Aprobaron 70 pruebas de servidor y una de interfaz. La prueba adicional de CORS verificó los métodos de escritura desde el origen configurado. `npm audit` informó 0 vulnerabilidades. [Casos y evidencia](plan_pruebas.md#base-segura).

El 21/12/2026 se incorporaron la API de compras, la consulta de lotes, la API de inventario, la API de precios y los adjuntos privados de compra. `npm run compilar:servidor` compiló sin errores y `npm run pruebas:servidor` aprobó las 98 pruebas del servidor en MariaDB 10.4.32 aislada, incluidas las cinco de recepción, idempotencia, concurrencia, aislamiento por sede y reversión ante fallo de auditoría, las cinco de adjuntos, la validación de su directorio, las seis de existencias, mínimos, ajustes y conteos iniciales, y las tres de precios, sugerencias y ajustes masivos. [Evidencia de compras y adjuntos](compras.md#errores-y-pruebas) · [Evidencia de inventario](inventario.md#errores-y-pruebas) · [Evidencia de precios](precios.md#pruebas).

El 25/12/2026 se incorporó la publicación de la interfaz compilada desde Fastify y el mecanismo versionado en `despliegue/`. `npm run compilar:servidor` compiló sin errores, 43 pruebas focalizadas de configuración, archivos estáticos y salud aprobaron, `bash -n` validó la sintaxis de todos los scripts y el arranque, la verificación y la parada se probaron en un runtime temporal con un release simulado. [Publicación estática](api.md#interfaz-compilada-en-el-mismo-origen) · [Despliegue](infraestructura.md#actualizaciones).

El 28/12/2026 se actualizó el esquema y las pruebas de ventas y caja sobre la migración 007. `npm run compilar` compiló sin errores y la suite completa del servidor aprobó 136 pruebas en MariaDB 10.4.32 aislada, incluidas las siete de integridad de ventas y caja y las cuatro de instalación limpia y actualización incremental. [Evidencia de base de datos](base_datos.md#pruebas-ejecutadas).

Ese mismo día se incorporó la API de cajas con administración, apertura, movimientos manuales, resumen, arqueos y cierre. `npm run compilar` compiló servidor e interfaz sin errores y `npm run pruebas` aprobó 141 pruebas del servidor y 4 de la interfaz. Las cinco pruebas nuevas usaron MariaDB 10.4.32 aislada y la migración 007 no se aplicó a la base compartida. [Evidencia de cajas](cajas.md#errores-y-pruebas).

El 29/12/2026 se incorporó la interfaz de cajas. `npm run compilar` aprobó ambos workspaces; la suite del servidor aprobó 141 pruebas en MariaDB 10.4.32 aislada y la de interfaz 8, incluidas 4 de cajas con `fetch` simulado. La migración 007 no se aplicó a la base compartida. [Evidencia de cajas](cajas.md#errores-y-pruebas).

Ese mismo día, la ejecución focalizada de Playwright de `cajas.spec.ts` aprobó 3 recorridos en Chromium con Fastify real y MariaDB 10.4 aislada: ciclo completo de caja con arqueo y cierre, permisos de lectura, apertura y operación con respuestas 403, y aislamiento por sucursal con respuestas 404. La suite Playwright completa no se volvió a ejecutar. [Evidencia de cajas](cajas.md#errores-y-pruebas).

El 01/01/2027 se corrigió la prueba de vigencia de precios para aceptar cualquier año y se configuró `hookTimeout: 30000` en Vitest para evitar expiraciones transitorias bajo ejecución paralela. `npm.cmd run compilar` compiló servidor e interfaz; `npm.cmd run pruebas:servidor` aprobó inicialmente 145 pruebas en MariaDB 10.4.32 aislada y `npm.cmd run pruebas:interfaz` aprobó 8. La base compartida se consultó en modo lectura y mantenía la migración 007 aplicada con las tablas operativas vacías. La verificación HTTP publicada encontró salud y base de datos con 200 (`version: "0.0.03"`, `commit: "afa7548"`), pero `/api/v1/cajas`, `/api/v1/ventas/articulos` y `/api/v1/ventas/calculo-previo` devolvieron 404: el backend desplegado no incluye esos módulos y la validación pública queda bloqueada por despliegue.

Ese mismo día se incorporó `modulos/ventas/confirmacion.ts` y las rutas `POST /api/v1/ventas` y `GET /api/v1/ventas/:id`. `npm.cmd run compilar` compiló servidor e interfaz; `npm.cmd run pruebas:servidor` aprobó 151 pruebas en MariaDB 10.4.32 aislada, incluidas las diez de `ventas.test.ts`. La confirmación reutiliza el contrato de movimientos vinculados de cajas y no agregó migraciones ni dependencias. [Contrato y evidencia de ventas](ventas.md#errores-y-pruebas).

## Compatibilidad y auditoría de Vitest

- El proyecto mantiene `engines.node: ">=20.19.0"`. Vitest 4.1.12 declara Node.js 20, 22 o 24 en adelante y admite Vite 6. `npm ls` confirmó que los dos workspaces comparten Vitest 4.1.12 y Vite 6.4.6. La ejecución se verificó en Node.js 24.12.0 LTS. [Vitest 4.1.12](https://github.com/vitest-dev/vitest/releases/tag/v4.1.12).
- Antes de la actualización, la auditoría señaló `vitest`, `@vitest/mocker` y `tinypool`. Ambos workspaces quedaron con Vitest y `@vitest/mocker` 4.1.12. El nuevo árbol prescinde de `tinypool`. [Avisos de Vitest](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [@vitest/mocker](https://github.com/advisories/GHSA-qxg6-89mg-rqv8), [Tinypool CVE-2026-104848](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [Tinypool CVE-2026-104849](https://github.com/advisories/GHSA-85c8-ppgw-ccpr).

## Límites

- La API cubre la administración de accesos, sedes, configuración, proveedores e historial de ingresos, compras, adjuntos privados de compra, lotes, existencias, stock mínimo, ajustes, conteos iniciales, precios generales y locales, historial, sugerencias y ajustes masivos, administración de cajas, sesiones, movimientos manuales, resumen, arqueos y cierre, y ventas con consulta operativa de artículos, cálculo previo, confirmación transaccional con pagos y movimientos de caja, y consulta individual. La interfaz cubre administración, proveedores, compras, inventario y cajas; quedan pendientes las pantallas de productos, precios, ventas, devoluciones y comprobantes. Las rutas y servicios de devoluciones, anulaciones y comprobantes internos aún no están implementados. El puente PHP se conserva como legado y no integra la publicación vigente.
- La API de administración requiere la migración 005; proveedores, compras, inventario y precios requieren además la 006; cajas y ventas requieren la 007, que ya sostiene la confirmación de ventas con pagos y movimientos de caja. Las devoluciones y los comprobantes usarán ese mismo incremento cuando se implementen. [Esquema y actualización incremental](base_datos.md#actualización-incremental).
