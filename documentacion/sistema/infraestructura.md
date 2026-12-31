# Infraestructura existente

Infraestructura de `ferreteria_mya` en `dogoantix`. La limpieza histórica se realizó el 09/12/2026, la instalación del esquema inicial el 15/12/2026, la actualización administrativa el 17/12/2026 y la actualización de inventario el 21/12/2026. La integración HTTP con la base compartida se validó el 21/12/2026.

La publicación usa React y Vite en `aplicacion/interfaz`, Fastify y Node.js en `aplicacion/servidor`, y MariaDB 10.4.32. El mecanismo de despliegue versionado está en `despliegue/`: publica el build de React desde Fastify, activa releases por enlace simbólico atómico y conserva la versión anterior para revertir. El puente PHP se conserva como legado y no forma parte del procedimiento de actualización. La verificación pública previa a la actualización registró `version: "0.0.03"` y `commit: "7ec9cf1"`; `main` y `origin/main` contienen `4e9f891` antes de incorporar estos cambios. [API base](api.md) · [Estructura técnica](estructura.md).

## Servidor, publicación y arranque

- Linux antiX en `dogoantix`, con `runit` como proceso de inicio. Intel Celeron 430 a 1,80 GHz, 1 núcleo y 1 hilo. Arquitectura `x86_64` y entorno de 64 bits. La CPU no declara SSE4.1, SSE4.2 ni AVX; con Node.js 22.16.0, cargar `sharp` 0.35.6 provocó SIGILL. El servidor permite seleccionar `sharp` o ImageMagick para procesar adjuntos; ver [procesador de imágenes en antiX](#procesador-de-imágenes-en-antix).
- Memoria utilizable de 1,92 GiB, con 0,72 GiB disponibles al medir. Espacio de intercambio de 6,00 GiB.
- Repositorio: `/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA` (unidad compartida `Z:\CodigosYFuncionalidades\Ferreteria-MyA`).
- Runtime: `/home/dogo/ferreteria-mya-app`. Los releases inmutables se guardan en `releases/<version>-<commit>-<fecha>`; `actual` y `anterior` son enlaces simbólicos relativos a releases; `servidor.pid`, `registros/servidor.log` y `despliegue.lock` viven en la raíz del runtime. El script de arranque exporta `FERRETERIA_INTERFAZ_DIR` hacia `actual/aplicacion/interfaz/dist`.
- La API Fastify se compila en `aplicacion/servidor/dist/` y se inicia con `dist/inicio-servidor.js`. Con `FERRETERIA_INTERFAZ_DIR` publica también el build de React en el mismo origen y puerto `8082`; sin esa variable, solo registra `/api` y `/api/v1`. [Publicación estática](api.md#interfaz-compilada-en-el-mismo-origen).
- `despliegue/iniciar-servidor.sh` carga las variables privadas con `DOTENV_CONFIG_PATH=/home/dogo/ferreteria-mya.env`, exporta `FERRETERIA_VERSION` y `FERRETERIA_COMMIT` desde los metadatos del release e inicia Node en segundo plano con PID verificable. `despliegue/detener-servidor.sh` solo termina el PID registrado si su línea de comandos corresponde al servidor.
- Los scripts históricos de `/home/dogo/bin` no se editan directamente: `despliegue/instalar-envoltorios.sh` instala envoltorios versionados y conserva los originales con sufijo `.legado-<fecha>`. No reiniciar ni modificar `cloudflared` para actualizar la aplicación.
- La verificación pública previa registró `/` con HTTP 200 y el build React, `/api/salud` y `/api/v1/salud` con HTTP 200, `/api/v1/salud/base-datos` con HTTP 200 y `dependencia: "base-datos"`, y `/api/health.php` con HTTP 404. La respuesta CORS autorizada coincidió con el origen público HTTPS.
- Para la primera migración al runtime versionado, no asumir que el servicio PHP histórico del puerto `8082` sigue siendo la entrada de la aplicación. Relevar el proceso que ocupa `8082` y detenerlo por su mecanismo conocido antes de ejecutar el primer despliegue; el script aborta si el puerto sigue ocupado.

### Relevamiento previo

Desde el servidor, sin modificar archivos ni procesos:

```sh
cd /mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA
git status --short --branch
ps -eo pid,ppid,user,lstart,args | grep -E 'dist/inicio-servidor\.js|vite|cloudflared|servidor-router\.php' | grep -v grep
ss -ltnp | grep -E ':(3001|5173|8082)\b' || true
grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1
```

Para cada PID de la aplicación, comprobar el directorio de trabajo y las variables no secretas. No imprimir todas las variables de entorno ni credenciales:

```sh
readlink -f /proc/<PID>/cwd
tr '\0' '\n' < /proc/<PID>/environ | grep -E '^(PUERTO_SERVIDOR|HOST_SERVIDOR|ORIGEN_INTERFAZ|FERRETERIA_VERSION|FERRETERIA_COMMIT|FERRETERIA_ADJUNTOS_DIR)='
```

Si el proceso pertenece a otro usuario, el responsable usa su acceso administrativo autorizado. Revisar la unidad, script o contenedor asociado para conocer el comando real de detención e inicio. El repositorio no define ese mecanismo de servicio.

### Puente PHP legado

- Se conservan `index.php`, `servidor-router.php`, `api/health.php`, `infraestructura/conexion_base.php` y el archivo `VERSION`; no retirarlos sin autorización.
- La documentación previa registraba un servicio PHP temporal en `0.0.0.0:8082`, `/home/dogo/bin/iniciar-ferreteria.sh`, `/home/dogo/ferreteria-app.pid`, el arranque `@reboot` y logs en `/home/dogo/logs/ferreteria-app.log`. Esa información es histórica y no acredita la publicación actual.
- No usar `/home/dogo/bin/actualizar-ferreteria.sh` para esta actualización: el script externo documentado anteriormente ejecuta `reset --hard` y aplica migraciones pendientes. El procedimiento vigente es explícito y conserva la base y los archivos privados.

### Configuración privada

- Archivo existente: `/home/dogo/ferreteria-mya.env`, fuera de Git, permisos `600`. El servidor lo carga mediante `DOTENV_CONFIG_PATH` al arrancar; no recrearlo, reemplazarlo ni publicar su contenido.
- Variables de MariaDB existentes: `FERRETERIA_DB_HOST`, `FERRETERIA_DB_PORT`, `FERRETERIA_DB_NAME`, `FERRETERIA_DB_USER` y `FERRETERIA_DB_PASS`. El arranque las carga en el entorno del proceso sin incorporarlas a archivos del repositorio.
- Configuración HTTP y operativa: `PUERTO_SERVIDOR` (`8082` en producción), `HOST_SERVIDOR`, `ORIGEN_INTERFAZ`, `ACCESO_DURACION_MAXIMA_MINUTOS`, `ACCESO_INACTIVIDAD_MINUTOS`, `ACCESO_COOKIE_SEGURA`, los tiempos del pool y `FERRETERIA_ADJUNTOS_DIR`. El valor de `ORIGEN_INTERFAZ` debe coincidir con el origen público HTTPS de la interfaz.
- `FERRETERIA_ADJUNTOS_DIR` debe conservar el directorio privado existente. El valor predeterminado de desarrollo es `almacenamiento-privado/adjuntos-compra`, relativo a `aplicacion/servidor/`, fuera de la interfaz y excluido por Git. El despliegue exige un valor absoluto, existente y fuera de `releases` para no crear un directorio vacío por release; no mover ni borrar adjuntos durante una actualización de código.
- `FERRETERIA_INTERFAZ_DIR` no se guarda en el archivo privado: lo fija `despliegue/iniciar-servidor.sh` en `actual/aplicacion/interfaz/dist`. `FERRETERIA_VERSION` y `FERRETERIA_COMMIT` se leen de los metadatos del release y se exportan antes de iniciar Node; no se deducen de Git en tiempo de ejecución.
- `FERRETERIA_PROCESADOR_IMAGENES` acepta `sharp` (predeterminado, sin distinguir mayúsculas) o `imagemagick`. Un valor distinto impide iniciar. `FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS` es el límite total por imagen, con rango `100..60000` y valor predeterminado `20000`; si vence, la solicitud responde 503. La cola de procesamiento atiende una imagen por vez y `sharp` se importa dinámicamente solo si está seleccionado.
- En `dogoantix` debe usarse `FERRETERIA_PROCESADOR_IMAGENES=imagemagick`. No hace falta retirar `sharp` del lockfile: es una dependencia conservada para equipos compatibles y su carga no ocurre cuando el procesador alternativo está activo.

## MariaDB y acceso de desarrolladores

- MariaDB 10.4.32 verificada en `dogoantix`. Base del proyecto `ferreteria_mya`, host TCP `127.0.0.1`, puerto `3306`.
- SSH autorizado por Nahuel: LAN `dogo@192.168.1.60`; Tailscale `dogo@100.102.23.50`.
- Para administración desde Windows se verificó el acceso como `dogo` con la clave Ed25519 dedicada `ferreteria_dogoantix_ed25519`, guardada en la carpeta `.ssh` del usuario fuera de Git. Usar `IdentitiesOnly=yes` y `StrictHostKeyChecking=yes` con la huella ya verificada. Ingresar la frase de paso y, si corresponde, la contraseña de `sudo` en la terminal interactiva.
- CMD de Windows con Tailscale activo: `ssh -N -o ExitOnForwardFailure=yes -L 3307:127.0.0.1:3306 dogo@100.102.23.50`.
- Mantener CMD abierto. HeidiSQL: MariaDB/MySQL TCP/IP, host `127.0.0.1`, puerto `3307`, usuario individual autorizado y contraseña entregada por canal privado. Base `ferreteria_mya`.
- Para ejecutar el servidor o código local en una PC: desde la raíz del repositorio, en CMD, ejecutar `copy .env.example .env.local` (solo si aún no existe) y `notepad .env.local`. Completar usuario autorizado y contraseña vigente, sin comillas. El archivo está ignorado por Git; no adjuntarlo ni compartirlo. Mantener el túnel SSH en 3307 activo. No usar el puerto 3306 local de XAMPP para esta base remota.
- La conexión usa las variables del proceso si define `FERRETERIA_DB_USER` o `FERRETERIA_DB_PASS`; no mezcla credenciales de ambos orígenes. Si no las define, carga `.env.local` cuando existe. Puerto predeterminado del servidor: 3306; del archivo local: 3307. El entorno remoto existente se conserva sin modificaciones.
- Comprobación local directa del puente legado, con PHP y pdo_mysql disponibles: `php -r "require 'infraestructura/conexion_base.php'; echo conectar_base()->query('SELECT DATABASE()')->fetchColumn(), PHP_EOL;"`. Debe devolver `ferreteria_mya`. En XAMPP, si PHP no está en PATH, usar la ruta de su `php.exe`. No imprimir variables privadas ni contraseñas.
- Acceso de desarrollo dentro del servidor por TCP con `/opt/lampp/bin/mysql -h 127.0.0.1 -u ferreteria_dev -p ferreteria_mya`. `ferreteria_app` tiene lectura y escritura de datos. `ferreteria_dev` tiene además `CREATE`, `ALTER` e `INDEX` según el registro de permisos. La cuenta individual probada carecía de `DROP`.
- Acceso administrativo puntual autorizado por Nahuel y comprobado por SSH a `dogoantix` y `sudo -v`. MariaDB aceptó la sesión como `root` mediante `/var/lib/mysql-xampp/mysql.sock`. Para una intervención autorizada, el cliente es `sudo /opt/lampp/bin/mysql --protocol=SOCKET --socket=/var/lib/mysql-xampp/mysql.sock --user=root ferreteria_mya`. Las cuentas de la aplicación y de desarrollo conservan su acceso habitual por TCP.
- El 09/12/2026 se confirmaron 16 tablas. Tras validar el respaldo, se eliminaron 15 en orden de dependencia con las comprobaciones de claves foráneas activas. Una nueva conexión confirmó que solo quedaba `_migraciones`, con su estructura, índices y único registro intactos, `002_crear_base_erp_ferreteria.sql`.
- El 15/12/2026 se aplicó la migración `003_crear_base_operativa.sql` por SSH y `sudo`, directamente sobre la base autorizada mediante el socket privado. Se conservó el registro de `002_crear_base_erp_ferreteria.sql`, cuyo SQL histórico sigue ausente del repositorio. El [esquema inicial instalado](base_datos.md#instalación-en-dogoantix) se verificó en MariaDB 10.4.32.
- El 17/12/2026 se aplicaron `004_cargar_perfiles_y_permisos.sql` a las 17:33:59 y `005_habilitar_administracion.sql` a las 17:34:25 sobre `ferreteria_mya`. Se conservaron los registros `002` y `003` y los respaldos privados previos fuera de Git.
- El 21/12/2026 se aplicó y verificó `006_crear_inventario.sql` en `ferreteria_mya` sobre `dogoantix`. La verificación registró 31 tablas InnoDB, 13 disparadores, 27 permisos, 15 concesiones de perfil y las tres unidades base (`u`, `kg`, `m`). [Estado del esquema](base_datos.md#instalación-en-dogoantix).
- El 31/12/2026 se aplicó y registró `007_crear_ventas_y_caja.sql` en la base compartida; se verificaron 43 tablas, 37 disparadores y 33 permisos.
- El 21/12/2026 se reutilizó el túnel SSH abierto en `127.0.0.1:3307` para comprobar la integración entre la API local, la cuenta habitual de desarrollo y `ferreteria_mya` en `dogoantix` sobre el estado previo a la aplicación de `006`. La base respondió como MariaDB 10.4.32 con 11 tablas InnoDB, 11 claves foráneas, 25 restricciones `CHECK`, cuatro perfiles, 19 permisos y 15 concesiones de perfil. `/api/v1/salud/base-datos` devolvió HTTP 200. El cambio de sucursal y el cierre de sesión se validaron contra la base real con evidencia en [Pruebas ejecutadas](base_datos.md#integración-con-la-base-compartida).
- Entre `7ec9cf1` y `4e9f891` no hay migraciones nuevas. La actualización de código no debe ejecutar DDL ni modificar `_migraciones`; cualquier incremento posterior requiere autorización, respaldo privado y ensayo aislado.

## Cloudflare Tunnel

- Proyecto `ferreteriamya`, túnel temporal con URL variable. No publicar MariaDB por Cloudflare.
- Configuración externa histórica `~/cloudflared/proyectos.conf`: `ferreteriamya|8082|ferreteria-mya|ferreteria.log|secundario|`. El puerto `8082` debe ser atendido por Fastify con la interfaz y la API en el mismo origen; antes de reiniciar, confirmar que no queda otro proceso ocupándolo y no cambiar la configuración del túnel para una actualización de aplicación.
- Existen `/home/dogo/bin/iniciar-cloudflared-ferreteria.sh` y `~/cloudflared/ferreteria.log`. El crontab de `dogo` contiene el arranque `@reboot`.
- Consultar URL: `grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1`.
- La URL HTTPS vigente respondió HTTP 200 en `/` y en las rutas de salud, con `version: "0.0.03"` y `commit: "7ec9cf1"` antes de actualizar. El origen CORS autorizado coincidió con esa URL.
- Control autorizado: `~/bin/control-tunel.sh ferreteriamya activar` o `desactivar`. No reiniciar el túnel si sirve correctamente ni tocar otros túneles. Mantener `cloudflared` y MariaDB en ejecución durante el reinicio de interfaz y API.

## Actualizaciones

- El servidor publica `main`. Confirmar cuenta, permisos y autorización de despliegue; no integrar ni subir cambios sin autorización. Si se utiliza GitHub CLI, comprobar `gh auth status`.
- El mecanismo versionado se encuentra en `despliegue/`. Usa `git archive` de un commit de `origin/main`, instala dependencias con el lockfile, compila ambos workspaces, publica la interfaz desde Fastify y activa el release con un enlace simbólico atómico.
- Los scripts no ejecutan `git reset`, `git merge` ni migraciones, no modifican MariaDB, adjuntos ni el túnel, y no imprimen el contenido de `/home/dogo/ferreteria-mya.env`. Aunque el archivo de entorno defina `FERRETERIA_VERSION` o `FERRETERIA_COMMIT`, el arranque exporta primero los valores del release y `dotenv` no los sobrescribe.
- `desplegar.sh` ejecuta la comprobación del procesador después de compilar en staging y antes de detener el servidor activo. Prueba el procesador configurado con muestras JPEG, PNG y WebP; si la comprobación falla, aborta sin cambiar la versión activa. En `sharp` exige SSE4.1 en Linux x64 cuando `/proc/cpuinfo` declara flags y procesa las muestras; en `imagemagick` comprueba la disponibilidad de `magick` o de `identify` y `convert`, y procesa las mismas muestras. Desactiva volcados de núcleo (`ulimit -c 0`) durante el preflight. `iniciar-servidor.sh` y `revertir.sh` repiten la comprobación cuando el release incluye el ejecutable de preflight; los releases anteriores que no lo incluyen quedan exceptuados para permitir la reversión.
- Para cambios de migraciones, `desplegar.sh` llama a `despliegue/verificar-migraciones.mjs`. La verificación rechaza modificaciones, eliminaciones o renombres de migraciones existentes y solo admite archivos nuevos con nombre válido. Con una transacción de solo lectura, comprueba que todas las migraciones de la revisión estén registradas en `_migraciones` sin migraciones desconocidas, que las tablas y los disparadores coincidan con `database/schema.sql`, que estén los permisos requeridos del catálogo y las estructuras específicas de `005`, `006` y `007`. No ejecuta DDL ni modifica MariaDB. Si la cuenta configurada carece de privilegio `TRIGGER`, informa que los disparadores no son verificables en lugar de bloquear el despliegue; con ese privilegio compara el conjunto exacto. La verificación se ejecuta después de `npm ci` y antes de compilar o detener la versión activa.
- No usar el actualizador anterior `/home/dogo/bin/actualizar-ferreteria.sh` antes de instalar el envoltorio versionado: el script externo documentado anteriormente ejecuta `reset --hard` y aplica migraciones. Después de instalar los envoltorios, ese mismo nombre ejecuta `despliegue/desplegar.sh` y el original queda respaldado como `.legado-<fecha>`.

### Componentes del despliegue

| Archivo | Responsabilidad |
|---|---|
| `despliegue/desplegar.sh [revisión]` | Bloquea el runtime, verifica que la revisión pertenezca a `origin/main` y que los cambios de migraciones sean únicamente altas, exporta el commit a staging, ejecuta `npm ci --include=dev`, verifica las migraciones contra MariaDB en solo lectura, ejecuta `npm run compilar`, valida el procesador de imágenes antes de detener el servidor, activa el release y verifica; si falla, restaura la versión anterior. |
| `despliegue/verificar-migraciones.mjs` | Comprueba cambios de migraciones entre commits y el estado de MariaDB frente a la revisión: historial `_migraciones`, tablas y disparadores de `database/schema.sql`, permisos requeridos y estructuras de `005`, `006` y `007`. No aplica migraciones ni escribe en la base. |
| `despliegue/revertir.sh` | Comprueba el procesador del release anterior cuando incluye preflight, cambia `actual` por `anterior`, reinicia y verifica. Si la versión anterior falla, intenta restaurar la versión que estaba activa. |
| `despliegue/iniciar-servidor.sh` | Exige un release activo y valida el build, el archivo de entorno, `FERRETERIA_ADJUNTOS_DIR` y el procesador de imágenes cuando incluye preflight; inicia Node con `DOTENV_CONFIG_PATH`, `FERRETERIA_INTERFAZ_DIR`, `FERRETERIA_VERSION` y `FERRETERIA_COMMIT`, y espera la salud local. |
| `despliegue/detener-servidor.sh` | Detiene únicamente el PID registrado en `servidor.pid` si su línea de comandos corresponde al servidor compilado. |
| `despliegue/verificar-servidor.sh` | Comprueba salud, versión y commit; disponibilidad de MariaDB y `Cache-Control: no-store`; índice idéntico al build; assets idénticos; respaldo de rutas; y HTTP 404 de un asset ausente. |
| `despliegue/instalar-envoltorios.sh` | Conserva los scripts previos de `/home/dogo/bin` con sufijo `.legado-<fecha>` e instala `actualizar-ferreteria.sh`, `iniciar-ferreteria.sh` y `sincronizar-ferreteria.sh`. |
| `despliegue/envoltorios/` | Envoltorios versionados: actualizar ejecuta `desplegar.sh`, iniciar ejecuta `iniciar-servidor.sh` y sincronizar solo hace `git fetch origin main` e informa el commit remoto. |

### Primera adopción en `dogoantix`

1. Confirmar autorización y relevar el proceso que ocupa `8082` con el [relevamiento previo](#relevamiento-previo). Detener solo ese proceso por su mecanismo conocido antes de ejecutar el primer despliegue; conservar MariaDB, adjuntos, `cloudflared` y los archivos PHP legados.
2. Verificar que `FERRETERIA_ADJUNTOS_DIR` en `/home/dogo/ferreteria-mya.env` sea una ruta absoluta existente, fuera de `/home/dogo/ferreteria-mya-app/releases`. Si no está definida, agregarla con el valor que usa actualmente el proceso desplegado sin imprimir credenciales ni mover archivos. El despliegue se niega a continuar si falta, es relativa o cae dentro de `releases`, para no separar los adjuntos existentes.
3. Actualizar referencias e instalar los envoltorios:

```sh
cd /mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA
git fetch origin main
bash despliegue/instalar-envoltorios.sh
```

4. Ejecutar el primer despliegue versionado:

```sh
bash despliegue/desplegar.sh
```

El script crea `/home/dogo/ferreteria-mya-app`, compila antes de detener la versión anterior y no modifica el repositorio de trabajo. Si el puerto sigue ocupado por el proceso legado, se detiene sin activar el nuevo release.

### Actualización habitual

```sh
cd /mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA
git fetch origin main
git status --short --branch
git rev-parse --short=7 origin/main
bash despliegue/desplegar.sh
```

También puede usarse `/home/dogo/bin/actualizar-ferreteria.sh` después de instalar los envoltorios. El despliegue:

1. Toma el lock `despliegue.lock` y rechaza otra ejecución concurrente.
2. Comprueba que el commit solicitado sea ancestro de `origin/main`. Si existe una versión activa registrada, compara `database/migraciones` y aborta ante modificaciones, eliminaciones o renombres; las altas continúan a la verificación de solo lectura.
3. Exporta el commit con `git archive` a un staging temporal, ejecuta `npm ci --include=dev`, verifica el historial y la estructura de MariaDB contra la revisión sin escribir en la base, ejecuta `npm run compilar`, valida que existan el servidor y el índice compilados, y ejecuta el preflight del procesador de imágenes antes de tocar el servidor activo.
4. Detiene el servidor anterior, verifica que el puerto esté libre, mueve el staging a `releases/<version>-<commit>-<fecha>`, cambia `actual` con un enlace temporal y `mv -Tf`, inicia el nuevo proceso y ejecuta `verificar-servidor.sh`.
5. Si el arranque o la verificación fallan, restaura el enlace anterior, lo reinicia y lo verifica. Solo guarda `anterior` cuando el nuevo release superó la verificación.

Los releases y sus `node_modules` se conservan para diagnóstico y rollback. No borrar `actual` ni `anterior`; los releases antiguos pueden retirarse manualmente cuando ya no se necesiten, sin tocar MariaDB, adjuntos ni el túnel.

### Verificación manual

El despliegue ya ejecuta la verificación local. Para comprobarla o revisar la publicación pública:

```sh
VERSION_ACTIVA="$(tr -d '\r\n' < /home/dogo/ferreteria-mya-app/actual/.ferreteria-version)"
COMMIT_ACTIVO="$(cut -c1-7 /home/dogo/ferreteria-mya-app/actual/.ferreteria-commit)"
curl -fsS http://127.0.0.1:8082/api/v1/salud
curl -fsS http://127.0.0.1:8082/api/v1/salud/base-datos
curl -fsS http://127.0.0.1:8082/ | grep -oE '/assets/index-[^"]+\.js'
URL="$(grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1)"
curl -fsS "$URL/api/v1/salud"
curl -fsS "$URL/api/v1/salud/base-datos"
curl -fsS "$URL/" | grep -oE '/assets/index-[^"]+\.js'
curl -sS -o /dev/null -D - -H "Origin: $URL" "$URL/api/v1/salud" | grep -i '^access-control-allow-origin:'
curl -sS -o /dev/null -w '%{http_code}\n' "$URL/api/health.php"
```

Resultados esperados: HTTP 200 en salud y base de datos; `/api/v1/salud` con `ok: true`, `servicio: "servidor-ferreteria"`, `version: "$VERSION_ACTIVA"` y `commit: "$COMMIT_ACTIVO"`; `/api/v1/salud/base-datos` con `dependencia: "base-datos"` y `Cache-Control: no-store`; `/` y la URL pública con el mismo asset JS que el build activo; CORS con el origen público; y `/api/health.php` con HTTP 404. Confirmar también que el proceso tenga las variables del release:

```sh
PID_SERVIDOR="$(tr -d ' \r\n' < /home/dogo/ferreteria-mya-app/servidor.pid)"
tr '\0' '\n' < "/proc/$PID_SERVIDOR/environ" | grep -E '^(FERRETERIA_VERSION|FERRETERIA_COMMIT|FERRETERIA_INTERFAZ_DIR)='
```

`FERRETERIA_COMMIT` contiene el commit completo y la salud lo recorta a 7 caracteres. Si la URL pública no coincide con el origen CORS, el asset servido no coincide con el build o falla la base, no dar la actualización por buena.

### Reversión

```sh
cd /mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA
bash despliegue/revertir.sh
```

El script toma el mismo lock, detiene el servidor, activa `anterior` en `actual`, inicia y verifica. Si la versión anterior no supera la verificación, intenta restaurar la versión que estaba activa. No hay migraciones que deshacer ni datos que borrar. Para reintentar una actualización, volver a ejecutar `desplegar.sh` después de actualizar `origin/main` y confirmar el commit.

### Validación local del mecanismo

El 25/12/2026 se validó en Windows con Git Bash y Node.js 24.12.0: `bash -n` aceptó todos los scripts de `despliegue/` y de `despliegue/envoltorios/`; `npm run compilar:servidor` compiló sin errores; y las pruebas focalizadas de configuración, publicación estática y salud aprobaron 43 casos con directorios temporales aislados. Además, los scripts de arranque, verificación y parada se ejecutaron en un runtime temporal con un release simulado: el servidor respondió salud, interfaz estática y comprobación de MariaDB, y se detuvo por su PID. No se ejecutó el despliegue ni se modificaron procesos en `dogoantix`; la primera adopción y la verificación pública quedan para el responsable autorizado.

El 31/12/2026 se validó la verificación de migraciones con Git Bash, `node --check` y una instancia aislada de MariaDB con `database/schema.sql`. Para la revisión `23b9a84` respecto de `7ec9cf1` aceptó el estado con `007` registrada, 43 tablas InnoDB y los 33 permisos requeridos; con privilegio `TRIGGER` verificó además los 37 disparadores y sin ese privilegio informó que no eran verificables. Bloqueó una base con `007` por delante de la revisión, una migración pendiente en `_migraciones`, un permiso faltante y una clave foránea ausente de `movimientos_stock`; también rechazó una eliminación de migración en la comparación de commits. No se ejecutó el despliegue ni se modificaron la base compartida o los procesos de `dogoantix`.

### Procesador de imágenes en antiX

El Celeron 430 de `dogoantix` carece de SSE4.1/SSE4.2/AVX y Node.js 22.16.0 no puede cargar `sharp` 0.35.6 (SIGILL). El procesador alternativo es ImageMagick, seleccionado por entorno; conserva las mismas validaciones de formato, límites de lado y píxeles, 10 MiB de entrada y salida, auto-orientación, compresión y eliminación de metadatos. La ruta de adjuntos se mantiene privada y no cambia el esquema ni la base de datos.

En `dogoantix`, con autorización y desde una terminal interactiva para `sudo`:

```sh
sudo apt-get update
sudo apt-get install -y imagemagick
command -v magick || command -v identify
```

Actualizar el entorno privado sin mostrar su contenido y conservando permisos:

```sh
archivo=/home/dogo/ferreteria-mya.env
if grep -q '^FERRETERIA_PROCESADOR_IMAGENES=' "$archivo"; then
  sed -i 's/^FERRETERIA_PROCESADOR_IMAGENES=.*/FERRETERIA_PROCESADOR_IMAGENES=imagemagick/' "$archivo"
else
  printf '%s\n' 'FERRETERIA_PROCESADOR_IMAGENES=imagemagick' >> "$archivo"
fi
grep -q '^FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS=' "$archivo" \
  || printf '%s\n' 'FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS=20000' >> "$archivo"
chmod 600 "$archivo"
```

Integrar y desplegar la revisión autorizada; el preflight del nuevo release se ejecuta antes de detener el servidor activo y, si ImageMagick no está instalado o no supera las muestras, el despliegue aborta sin cambiar la versión activa:

```sh
cd /mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA
git fetch origin main
git status --short --branch
git rev-parse --short=7 origin/main
bash despliegue/desplegar.sh
```

Comprobar el release activo:

```sh
cd /home/dogo/ferreteria-mya-app/actual
DOTENV_CONFIG_PATH=/home/dogo/ferreteria-mya.env \
  node aplicacion/servidor/dist/modulos/compras/comprobar-imagenes.js
```

Resultado esperado: `OK procesador de imágenes: imagemagick (límite 20000 ms)`. Para revertir, `bash despliegue/revertir.sh` usa la versión anterior; si esa versión no contiene el preflight, continúa para no bloquear una reversión legítima. En Windows no está instalado ImageMagick: allí se ejecutó el preflight con `sharp` y se verificó que la opción `imagemagick` sin binarios devuelve un error claro sin cargar `sharp`; la suite completa del servidor aprobó 56 casos y omitió 73 al no disponer de MariaDB aislada. La validación real de la ruta ImageMagick queda pendiente en un equipo con el paquete instalado.

## Respaldos y recuperación

- Respaldo manual privado previo a la limpieza en `/home/dogo/respaldos-ferreteria/ferreteria_mya_20261209_170614_0c768dcd.sql` en `dogoantix`. Se validaron las 16 definiciones de tablas, los recuentos de filas y la huella SHA-256 antes de eliminar. El archivo sigue presente con 35 217 bytes y permisos `600`, en un directorio con permisos `700`.
- Respaldo privado previo a la instalación del 15/12/2026 en `/home/dogo/respaldos-ferreteria/ferreteria_mya_20261215_180204_pre_base_operativa_jqicxthq.sql`. Tamaño de 2 068 bytes, permisos `600` en directorio `700` y SHA-256 `1d0d9248b095f9a18067958b8e867cb299529e2d647c540a47b347455d0f028b`. Se restauró en una instancia temporal sin TCP y se comprobó el registro de migraciones antes de ensayar el incremento. [Evidencia de restauración e instalación](base_datos.md#instalación-en-dogoantix).
- La actualización `7ec9cf1` → `4e9f891` no modifica el esquema ni el directorio de adjuntos. Las copias de respaldo deben incluir coordinadamente MariaDB y `FERRETERIA_ADJUNTOS_DIR`.
- `cron` está activo. La revisión de los crontabs de `dogo` y `root` y 23 archivos de cron del sistema no identificó una tarea confirmada para `ferreteria_mya`. Tres fuentes contienen tareas genéricas cuya cobertura queda por confirmar.

## Pendientes

- Capacidad. Medir el rendimiento con el catálogo, la concurrencia y el volumen previstos en la [matriz de requerimientos](../analisis/requerimientos.md). Comprobar salud del almacenamiento, ancho de banda de subida y estabilidad del servicio. Validar compatibilidad del runtime en un entorno aislado según la [arquitectura](arquitectura.md#compatibilidad-por-comprobar).
- Recuperación. Definir y comprobar copias automáticas, retención, cifrado y una copia fuera del servidor. Ensayar la recuperación integral de la aplicación, MariaDB y adjuntos en otro servidor y acordar los tiempos de recuperación.
- Publicación y continuidad. El mecanismo versionado ya está en el repositorio; falta adoptarlo en `dogoantix`, verificar la URL pública y definir si el arranque tras reinicio se integra en `runit` o en el mecanismo de servicio elegido. Decidir con autorización el retiro del puente PHP legado.
- Seguridad. Rotar las credenciales expuestas en versiones anteriores y revisar los accesos por entorno y el alcance de los puertos de la aplicación y del proxy. Mantener el puerto `3306` fuera del acceso público. Verificar HTTP 404 para documentación, SQL, archivos de entorno y el antiguo `/api/health.php`. Mantener el túnel existente sin reemplazarlo durante las actualizaciones.
- Migraciones. La base compartida incorporó `006` el 21/12/2026 y `007` el 31/12/2026. Cualquier incremento posterior requiere autorización, respaldo privado y ensayo aislado antes de aplicarse.
