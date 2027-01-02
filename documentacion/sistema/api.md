# API base

Fastify sirve la API desde `aplicacion/servidor/src/`. El arranque local responde en `http://127.0.0.1:3001` con los valores predeterminados. Cuando `FERRETERIA_INTERFAZ_DIR` apunta a un build de Vite válido, el mismo proceso publica también la interfaz en su propio origen y puerto.

## Rutas de salud

| Ruta | Respuesta |
|---|---|
| `GET /api/salud` | HTTP 200 con `ok`, `servicio`, `version`, `commit` y `timestamp` en UTC. Conserva la ruta de salud existente. |
| `GET /api/v1/salud` | HTTP 200 con el mismo cuerpo. Informa la disponibilidad del proceso HTTP. |
| `GET /api/v1/salud/base-datos` | HTTP 200 con los mismos campos y `dependencia: "base-datos"` si la consulta confirma el esquema esperado. HTTP 503 cuando falta configuración válida o falla la comprobación de MariaDB. Incluye `Cache-Control: no-store`. |

`version` y `commit` permiten comprobar qué revisión está ejecutando el proceso. La interfaz consume `GET /api/salud` y muestra ambos valores en la barra lateral. [Configuración del versionado](infraestructura.md#actualizaciones).

El servidor genera un UUID por solicitud y lo devuelve en `X-Request-ID`. Los errores incluyen `ok: false`, `codigo`, `error` e `idSolicitud`. Las respuestas y los registros de solicitudes omiten los parámetros SQL, las credenciales, el cuerpo de la solicitud y la URL recibida.

| HTTP | Código | Uso |
|---|---|---|
| 400 | `solicitud_invalida` | Solicitud inválida |
| 401 | `no_autenticado` | Autenticación requerida |
| 403 | `acceso_denegado` | Permisos insuficientes |
| 404 | `no_encontrado` | Ruta, recurso o clave desconocidos |
| 409 | `conflicto` | Duplicado, versión desactualizada o cambio incompatible con el estado del recurso |
| 413 | `archivo_demasiado_grande` | Adjunto mayor a 10 MiB |
| 415 | `formato_no_admitido` | Tipo de adjunto fuera de JPEG, PNG o WebP |
| 429 | `demasiados_intentos` | Límite de intentos de ingreso |
| 500 | `error_interno` | Error inesperado |
| 503 | `servicio_no_disponible` | Dependencia temporalmente indisponible |

## Acceso

| Ruta | Respuesta principal |
|---|---|
| `POST /api/v1/acceso/login` | HTTP 200 con identidad, sucursal activa y cookie. HTTP 409 con sedes elegibles si se debe elegir una después de validar las credenciales. |
| `POST /api/v1/acceso/logout` | HTTP 204 después de cerrar la sesión presentada. |
| `GET /api/v1/acceso/sesion` | HTTP 200 con el contexto autenticado vigente o HTTP 401 si la sesión no es válida. |
| `GET /api/v1/acceso/contexto` | HTTP 200 con identidad, sede activa y capacidades de administración, o HTTP 401 si la sesión no es válida. |

Las rutas requieren la cabecera `X-Proteccion-CSRF`. Las operaciones POST verifican el origen configurado. [Contrato de acceso, cookies y límites](autenticacion.md#contrato-http).

## Administración

| Prefijo | Operaciones |
|---|---|
| `/api/v1/usuarios` y `/api/v1/perfiles` | Alta, búsqueda, edición, desactivación y permisos explícitos. [Contratos de usuarios y perfiles](usuarios.md). |
| `/api/v1/sucursales` | Administración de sedes y asignaciones, consulta de sedes autorizadas y cambio de sede activa. [Contratos de sucursales](sucursales.md). |
| `/api/v1/configuraciones` | Consulta y edición con versión de valores generales y por sucursal. [Contratos de configuración](configuracion.md). |
| `/api/v1/proveedores` | Alta, búsqueda, edición y desactivación de proveedores; historial de ingresos por sucursal activa y fechas. [Contratos de proveedores](proveedores.md). |
| `/api/v1/compras` | Alta idempotente de recepciones con detalles y lotes; consulta individual y listado por sucursal activa, proveedor y fechas; carga binaria, listado y descarga autorizada de adjuntos privados. [Contrato de compras](compras.md). |
| `/api/v1/inventario` | Consulta de lotes y existencias por sucursal, gestión de stock mínimo, ajustes trazables, movimientos y conteos iniciales conciliables. [Contrato de inventario](inventario.md). |
| `/api/v1/precios` | Consulta y edición de precios generales y excepciones locales con versión e historial, sugerencias por margen y ajustes masivos con vista previa, confirmación e idempotencia. [Contrato de precios](precios.md). |
| `/api/v1/cajas` | Administración lógica de cajas, sesiones, movimientos manuales, resumen por medio, arqueos y cierre inmutable con idempotencia. [Contrato de cajas](cajas.md). |
| `/api/v1/ventas` | Consulta operativa de artículos vendibles, cálculo previo valorizado, confirmación transaccional con pagos y movimientos de caja, y consulta individual de ventas. [Contrato de ventas](ventas.md). |

Estas operaciones requieren cookie de sesión y `X-Proteccion-CSRF: 1`. Las escrituras verifican el origen configurado. El navegador puede usar `PATCH`, `PUT` y `DELETE` desde ese origen, leer la cabecera `Location` de las altas y enviar `Idempotency-Key` en compras, ajustes de inventario, conteos, confirmaciones de ajustes de precios, confirmación de ventas y apertura, movimientos, arqueos y cierre de caja. Las rutas declaran su alcance en el motor de permisos y devuelven `Cache-Control: no-store`. La API de administración requiere el esquema actualizado hasta el [incremento 005](base_datos.md#actualización-incremental); proveedores, compras, inventario y precios requieren hasta el [incremento 006](base_datos.md#actualización-incremental); cajas y ventas requieren el [incremento 007](base_datos.md#actualización-incremental). Las rutas de ventas permiten consultar artículos y calcular una venta sin modificar datos, y confirmar ventas con descuento de stock, pagos y movimientos de caja en una sola transacción idempotente; las devoluciones, anulaciones y los comprobantes internos aún no existen. La API de cajas expone el contrato transaccional reutilizable para vincular movimientos conforme a las [reglas ratificadas](../analisis/acuerdos_alcance.md#reglas-ratificadas-de-ventas-y-caja).

## Interfaz compilada en el mismo origen

`FERRETERIA_INTERFAZ_DIR` es opcional. Sin definirla, Fastify solo atiende `/api` y `/api/v1` y el desarrollo local usa Vite por separado. Si se define, la configuración valida que sea un directorio existente con `index.html` cuyo destino real permanezca dentro del directorio; las rutas relativas se resuelven desde `aplicacion/servidor/` y el despliegue usa una ruta absoluta al build activo.

- `GET` y `HEAD` publican los archivos del build. `/` e `/index.html` responden con `Cache-Control: no-store`; los archivos bajo `/assets/` usan `Cache-Control: public, max-age=31536000, immutable`; el resto se revalida con `no-cache`.
- Las rutas de navegación sin extensión que no corresponden a un archivo devuelven `index.html` para el enrutamiento del cliente.
- `/api` y `/api/*` nunca caen en el respaldo de la interfaz: mantienen los errores JSON de la API. Un asset ausente también devuelve HTTP 404 JSON.
- Se rechazan segmentos ocultos o con `..`, caracteres nulos, barras invertidas, rutas con dos puntos y enlaces simbólicos que salgan del directorio raíz. No se listan directorios.
- La interfaz debe usar el mismo origen de la API en producción; `VITE_API_ORIGEN` solo es necesario para un origen explícito autorizado. [Configuración del despliegue](infraestructura.md#actualizaciones).

## Conexión y configuración

`configuracion/configuracion.ts` lee el `.env.local` privado de la raíz mediante una ruta relativa al módulo, válida también después de compilar. Reconoce `FERRETERIA_DB_HOST`, `FERRETERIA_DB_PORT`, `FERRETERIA_DB_NAME`, `FERRETERIA_DB_USER` y `FERRETERIA_DB_PASS`. Conserva el valor literal de la contraseña. Si el proceso ya define el usuario o la contraseña, la configuración de MariaDB se toma exclusivamente del entorno. El puerto predeterminado es `3307` para el archivo local y `3306` para el entorno. Usar una cuenta autorizada para `ferreteria_mya` y el túnel local documentado. [Acceso a MariaDB](infraestructura.md#mariadb-y-acceso-de-desarrolladores).

La versión del proceso se toma de `FERRETERIA_VERSION`; si falta, se lee `VERSION` y se usa `0.0.00` como último respaldo. El commit se toma solo de `FERRETERIA_COMMIT` y se recorta a sus primeros 7 caracteres; sin esa variable queda vacío. El mecanismo de arranque debe exportar ambos valores desde la revisión compilada y desplegada. No se deduce el commit desde Git en tiempo de ejecución. [Versionado y actualización segura](infraestructura.md#actualizaciones).

Los ajustes del pool se pueden exportar al proceso o definir en el `.env` del workspace del servidor. El archivo `aplicacion/servidor/.env.example` incluye los valores de referencia.

| Variable | Valor predeterminado | Aplicación |
|---|---:|---|
| `FERRETERIA_DB_POOL_MAX` | 4 | Conexiones simultáneas máximas |
| `FERRETERIA_DB_TIMEOUT_CONEXION_MS` | 2000 | Apertura de una conexión |
| `FERRETERIA_DB_TIMEOUT_ESPERA_MS` | 3000 | Espera para adquirir una conexión del pool |
| `FERRETERIA_DB_TIMEOUT_CONSULTA_MS` | 2000 | Ejecución de cada consulta en MariaDB |
| `FERRETERIA_DB_TIMEOUT_SOCKET_MS` | 5000 | Inactividad del socket establecido |

| Variable | Valor predeterminado | Aplicación |
|---|---:|---|
| `FERRETERIA_ADJUNTOS_DIR` | `almacenamiento-privado/adjuntos-compra` | Directorio privado y persistente de adjuntos. Las rutas relativas se resuelven desde `aplicacion/servidor/`; se rechazan valores vacíos, con NUL, dentro de `aplicacion/interfaz` o superpuestos con la interfaz estática. |
| `FERRETERIA_INTERFAZ_DIR` | sin definir | Directorio del build de la interfaz (`aplicacion/interfaz/dist` en producción). Sin definir, Fastify no publica archivos estáticos. Se valida al arrancar que el directorio y su `index.html` existan y sean seguros. |
| `FERRETERIA_PROCESADOR_IMAGENES` | `sharp` | Motor de procesamiento de adjuntos: `sharp` o `imagemagick`. Un valor inválido impide iniciar. En antiX x86_64 sin SSE4.1 se usa `imagemagick`. |
| `FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS` | `20000` | Límite total por imagen procesada, entero entre `100` y `60000` ms. Al vencer responde 503. |

`configuracion/configuracion.ts` valida el directorio de adjuntos, la interfaz estática y la configuración del procesador al arrancar. El valor predeterminado de adjuntos queda fuera de la carpeta pública y está excluido por `.gitignore`; tampoco se sirve como archivo estático. El respaldo debe incluir la base y ese directorio de forma coordinada; en producción el despliegue exige un `FERRETERIA_ADJUNTOS_DIR` absoluto, existente y fuera de `releases`. [Detalle de adjuntos](compras.md#adjuntos-privados-de-compra) · [Procesador de imágenes en antiX](infraestructura.md#procesador-de-imágenes-en-antix).

`infraestructura/conexion.ts` crea un pool por instancia HTTP con el conector oficial `mariadb` 3.5.5. El pool abre conexiones bajo demanda, ejecuta las consultas con marcadores `?` y devuelve cada conexión al finalizar. Fastify cierra el pool al detenerse mediante `SIGINT`, `SIGTERM` o un cierre programático. La comprobación de base usa un `SELECT` parametrizado que valida la base seleccionada. [API de promesas del conector MariaDB](https://mariadb.com/docs/connectors/mariadb-connector-nodejs/connector-nodejs-promise-api).

`servidor.ts` registra CORS, los identificadores y el ciclo de vida. `rutas/ruta-salud.ts` define las tres comprobaciones. `interfaz/archivos-estaticos.ts` registra el servidor de la interfaz compilada y el respaldo de rutas cuando `FERRETERIA_INTERFAZ_DIR` está definido. `infraestructura/errores-http.ts` da formato a los errores de Fastify y de las rutas.

## Comprobación local

```sh
npm run desarrollo:servidor
```

```sh
curl -i http://127.0.0.1:3001/api/v1/salud
curl -i http://127.0.0.1:3001/api/v1/salud/base-datos
```

## Validación del 15/12/2026

| Prueba | Resultado observado |
|---|---|
| `npm run compilar` | Compilación del servidor y de la interfaz aprobada en Node.js 24.12.0. |
| `npm run pruebas` | 20 pruebas del servidor y 1 de la interfaz aprobadas. Se verificaron la carga de configuración, los siete estados de error originales, los identificadores y el rechazo de entradas mal formadas. |
| MariaDB real | El `SELECT` parametrizado devolvió `ferreteria_mya`, versión `10.4.32-MariaDB` y el valor de prueba ligado al marcador `?`. El proceso HTTP local devolvió 200 en las tres rutas con el túnel habitual y la cuenta configurada. |
| Indisponibilidad aislada | Un socket local aceptó la conexión TCP sin iniciar el protocolo MariaDB. La comprobación de base devolvió 503 y `/api/v1/salud` respondió 200. El cierre programático completó la liberación del pool. |

El 21/12/2026 se incorporaron los códigos 413 y 415 para adjuntos y la variable `FERRETERIA_ADJUNTOS_DIR`. La suite completa del servidor aprobó 98 pruebas, incluidas las cinco de adjuntos y la validación del directorio privado; [evidencia de compras](compras.md#errores-y-pruebas).

El 25/12/2026 se incorporó la publicación de la interfaz compilada mediante `FERRETERIA_INTERFAZ_DIR`. `npm run compilar:servidor` compiló sin errores y 43 pruebas focalizadas aprobaron la configuración y la publicación estática: índice y assets con caché diferenciada, `HEAD`, respaldo de rutas, 404 JSON para API y assets ausentes, rechazo de rutas ocultas o de escape y enlaces simbólicos externos. Se usaron directorios temporales aislados, sin modificar MariaDB. [Diseño y procedimiento de despliegue](infraestructura.md#actualizaciones).

El 28/12/2026 se incorporó la API `/api/v1/cajas`. `npm run compilar` compiló servidor e interfaz sin errores y `npm run pruebas` aprobó 141 pruebas del servidor y 4 de la interfaz. Las cinco pruebas de integración de cajas se ejecutaron en MariaDB 10.4.32 aislada; la migración 007 no se aplicó a la base compartida. [Contrato y evidencia de cajas](cajas.md#errores-y-pruebas).

El 29/12/2026 se incorporó la API `/api/v1/ventas` con consulta de artículos y cálculo previo. `npm run compilar:servidor` compiló sin errores y las cuatro pruebas focalizadas de `ventas.test.ts` aprobaron en MariaDB aislada, sin aplicar migraciones ni modificar la base compartida. La suite completa no se volvió a ejecutar. [Contrato y evidencia de ventas](ventas.md#errores-y-pruebas).

El 01/01/2027 se corrigió la prueba de fechas de vigencia de precios para aceptar cualquier año y se amplió `hookTimeout` de Vitest a 30 segundos. `npm.cmd run compilar` compiló servidor e interfaz; `npm.cmd run pruebas:servidor` aprobó inicialmente 145 pruebas y `npm.cmd run pruebas:interfaz` 8. La verificación HTTP de la URL publicada confirmó salud y base de datos con `version: "0.0.03"` y `commit: "afa7548"`, pero las rutas `/api/v1/cajas`, `/api/v1/ventas/articulos` y `/api/v1/ventas/calculo-previo` devolvieron 404 `Ruta no encontrada`; el backend desplegado no contiene esos módulos y la validación pública queda bloqueada por despliegue.

Ese mismo día se incorporó la confirmación transaccional de ventas con `POST /api/v1/ventas` y su consulta `GET /api/v1/ventas/:id`. `npm.cmd run compilar` compiló servidor e interfaz; `npm.cmd run pruebas:servidor` aprobó 151 pruebas en MariaDB 10.4.32 aislada, incluidas las diez de `ventas.test.ts`, y la prueba focalizada de ventas aprobó tras agregar la consulta individual y comprobar el ocultamiento de costos y el aislamiento por sucursal. No se aplicaron migraciones ni se modificó la base compartida. [Contrato y evidencia de ventas](ventas.md#errores-y-pruebas) · [Contrato y evidencia de cajas](cajas.md#errores-y-pruebas).
