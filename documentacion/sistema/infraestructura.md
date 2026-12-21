# Infraestructura existente

Infraestructura de `ferreteria_mya` en `dogoantix`. La limpieza histórica se realizó el 09/12/2026, la instalación del esquema inicial el 15/12/2026, la actualización administrativa el 17/12/2026 y la actualización de inventario el 21/12/2026. La integración HTTP con la base compartida se validó el 21/12/2026.

## Servidor y arranque

- Linux antiX en `dogoantix`, con `runit` como proceso de inicio. Intel Celeron 430 a 1,80 GHz, 1 núcleo y 1 hilo. Arquitectura `x86_64` y entorno de 64 bits.
- Memoria utilizable de 1,92 GiB, con 0,72 GiB disponibles al medir. Espacio de intercambio de 6,00 GiB.
- Repositorio: `/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA` (unidad compartida `Z:\CodigosYFuncionalidades\Ferreteria-MyA`).
- Servicio PHP temporal activo en `0.0.0.0:8082`, con entrada `index.php` y router `servidor-router.php`.
- Existe `/home/dogo/bin/iniciar-ferreteria.sh`. El proceso PHP que escucha coincide con `/home/dogo/ferreteria-app.pid`. El crontab de `dogo` contiene el arranque `@reboot`.
- Logs: `/home/dogo/logs/ferreteria-app.log` y `/home/dogo/logs/ferreteria-app-reboot.log`.
- Configuración privada: `/home/dogo/ferreteria-mya.env`, fuera de Git, permisos 600.
- Variables existentes: `FERRETERIA_DB_HOST`, `FERRETERIA_DB_PORT`, `FERRETERIA_DB_NAME`, `FERRETERIA_DB_USER`, `FERRETERIA_DB_PASS`. El script de arranque debe exportarlas desde el archivo privado existente. No recrear ni publicar ese archivo.
- `infraestructura/conexion_base.php` centraliza el acceso PDO; lee las credenciales exportadas por el proceso del servidor sin depender de un archivo del repositorio; `api/health.php` conserva la URL y el formato de respuesta. Requiere PHP con PDO MySQL; comprueba la base autorizada y no muestra errores internos.
- Comprobación HTTP y conexión: `curl -I http://127.0.0.1:8082/` y `curl -s http://127.0.0.1:8082/api/health.php`. Este último consulta MariaDB y devuelve el contenido de `VERSION` si conecta.
- Desde el servidor y por Tailscale, `/` y `/api/health.php` respondieron HTTP 200. El healthcheck confirmó `ok: true`, base `ferreteria_mya` y versión `0.0.03` después de la limpieza.

| Volumen | Disco | Sistema de archivos | Disponible | Ocupación |
|---|---|---|---|---|
| `/` y `/home/dogo` | SATA rotativo Hitachi HTS541612J9SA00, 120 GB | `/dev/sdb1`, ext4 | 84,1 GiB | 19 % |
| `/mnt/datos`, repositorio | SATA rotativo WDC WD20EZRZ-00Z5HB0, 2 TB | `/dev/sda1`, fuseblk | 1,68 TiB | 8 % |

## MariaDB y acceso de desarrolladores

- MariaDB 10.4.32 verificada en `dogoantix`. Base del proyecto `ferreteria_mya`, host TCP `127.0.0.1`, puerto `3306`.
- SSH autorizado por Nahuel: LAN `dogo@192.168.1.60`; Tailscale `dogo@100.102.23.50`.
- Para administración desde Windows se verificó el acceso como `dogo` con la clave Ed25519 dedicada `ferreteria_dogoantix_ed25519`, guardada en la carpeta `.ssh` del usuario fuera de Git. Usar `IdentitiesOnly=yes` y `StrictHostKeyChecking=yes` con la huella ya verificada. Ingresar la frase de paso y, si corresponde, la contraseña de `sudo` en la terminal interactiva.
- CMD de Windows con Tailscale activo: `ssh -N -o ExitOnForwardFailure=yes -L 3307:127.0.0.1:3306 dogo@100.102.23.50`.
- Mantener CMD abierto. HeidiSQL: MariaDB/MySQL TCP/IP, host `127.0.0.1`, puerto `3307`, usuario individual autorizado y contraseña entregada por canal privado. Base `ferreteria_mya`.
- Para ejecutar el código PHP en una PC: desde la raíz del repositorio, en CMD, ejecutar `copy .env.example .env.local` (solo si aún no existe) y `notepad .env.local`. Completar usuario autorizado y contraseña vigente, sin comillas. El archivo está ignorado por Git; no adjuntarlo ni compartirlo. Mantener el túnel SSH en 3307 activo. No usar el puerto 3306 local de XAMPP para esta base remota.
- La conexión usa las variables del proceso si contiene alguna variable de credenciales; no mezcla credenciales de ambos orígenes. Si no contiene ninguna, carga `.env.local` cuando existe. Puerto predeterminado del servidor: 3306; del archivo local: 3307. El entorno remoto existente se conserva sin modificaciones.
- Comprobación local directa desde CMD, con PHP y pdo_mysql disponibles: `php -r "require 'infraestructura/conexion_base.php'; echo conectar_base()->query('SELECT DATABASE()')->fetchColumn(), PHP_EOL;"`. Debe devolver `ferreteria_mya`. En XAMPP, si PHP no está en PATH, usar la ruta de su `php.exe`. No imprimir variables privadas ni contraseñas.
- Acceso de desarrollo dentro del servidor por TCP con `/opt/lampp/bin/mysql -h 127.0.0.1 -u ferreteria_dev -p ferreteria_mya`. `ferreteria_app` tiene lectura y escritura de datos. `ferreteria_dev` tiene además `CREATE`, `ALTER` e `INDEX` según el registro de permisos. La cuenta individual probada carecía de `DROP`.
- Acceso administrativo puntual autorizado por Nahuel y comprobado por SSH a `dogoantix` y `sudo -v`. MariaDB aceptó la sesión como `root` mediante `/var/lib/mysql-xampp/mysql.sock`. Para una intervención autorizada, el cliente es `sudo /opt/lampp/bin/mysql --protocol=SOCKET --socket=/var/lib/mysql-xampp/mysql.sock --user=root ferreteria_mya`. Las cuentas de la aplicación y de desarrollo conservan su acceso habitual por TCP.
- El 09/12/2026 se confirmaron 16 tablas. Tras validar el respaldo, se eliminaron 15 en orden de dependencia con las comprobaciones de claves foráneas activas. Una nueva conexión confirmó que solo quedaba `_migraciones`, con su estructura, índices y único registro intactos, `002_crear_base_erp_ferreteria.sql`.
- El 15/12/2026 se aplicó la migración `003_crear_base_operativa.sql` por SSH y `sudo`, directamente sobre la base autorizada mediante el socket privado. Se conservó el registro de `002_crear_base_erp_ferreteria.sql`, cuyo SQL histórico sigue ausente del repositorio. El [esquema inicial instalado](base_datos.md#instalación-en-dogoantix) se verificó en MariaDB 10.4.32.
- Después de la instalación, `http://127.0.0.1:8082/api/health.php` devolvió HTTP 200, `ok: true`, base `ferreteria_mya` y versión `0.0.03`. Siguió usando la conexión habitual de la aplicación.
- El 17/12/2026 se aplicaron `004_cargar_perfiles_y_permisos.sql` a las 17:33:59 y `005_habilitar_administracion.sql` a las 17:34:25 sobre `ferreteria_mya`. Se conservaron los registros `002` y `003` y los respaldos privados previos fuera de Git.
- El 21/12/2026 se aplicó y verificó `006_crear_inventario.sql` en `ferreteria_mya` sobre `dogoantix`. La verificación registró 31 tablas InnoDB, 13 disparadores, 27 permisos, 15 concesiones de perfil y las tres unidades base (`u`, `kg`, `m`). [Estado del esquema](base_datos.md#instalación-en-dogoantix).
- El 21/12/2026 se reutilizó el túnel SSH abierto en `127.0.0.1:3307` para comprobar la integración entre la API local, la cuenta habitual de desarrollo y `ferreteria_mya` en `dogoantix` sobre el estado previo a la aplicación de `006`. La base respondió como MariaDB 10.4.32 con 11 tablas InnoDB, 11 claves foráneas, 25 restricciones `CHECK`, cuatro perfiles, 19 permisos y 15 concesiones de perfil. `/api/v1/salud/base-datos` devolvió HTTP 200. El cambio de sucursal y el cierre de sesión se validaron contra la base real con evidencia en [Pruebas ejecutadas](base_datos.md#integración-con-la-base-compartida).

## Cloudflare Tunnel

- Proyecto `ferreteriamya`, destino HTTP `http://127.0.0.1:8082`; túnel temporal, URL variable.
- Configuración externa `~/cloudflared/proyectos.conf`: `ferreteriamya|8082|ferreteria-mya|ferreteria.log|secundario|`.
- Existen `/home/dogo/bin/iniciar-cloudflared-ferreteria.sh` y `~/cloudflared/ferreteria.log`. El crontab de `dogo` contiene el arranque `@reboot` y la configuración identifica el proyecto en el puerto `8082`.
- Consultar URL: `grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1`.
- La URL HTTPS vigente en el log respondió HTTP 200 en `/api/health.php`, con `ok: true`, base `ferreteria_mya` y versión `0.0.03`.
- Control autorizado: `~/bin/control-tunel.sh ferreteriamya activar` o `desactivar`. No reiniciar por cada cambio ni tocar otros túneles. No publicar MariaDB por Cloudflare.

## Actualizaciones

- El servidor publica `main`. Confirmar cuenta y permisos de GitHub; no integrar ni subir cambios sin autorización. Si se utiliza GitHub CLI, comprobar `gh auth status`.
- Script externo: `/home/dogo/bin/actualizar-ferreteria.sh main`. Según la documentación previa, hace fetch, guarda un parche de cambios locales, ejecuta reset --hard y aplica migraciones pendientes. Antes de ejecutarlo, comprobar cambios locales y archivos no versionados: el parche no los incluye.
- Comando remoto autorizado desde LAN: `ssh -o BatchMode=yes dogo@192.168.1.60 '/home/dogo/bin/actualizar-ferreteria.sh main'`.
- Verificar SHA, versión y endpoint de salud después de actualizar. El log del actualizador es `/home/dogo/logs/actualizar-ferreteria.log`. No incrementar `VERSION` por esta limpieza sin acordar el versionado. No reiniciar el túnel si sirve correctamente.
- `VERSION` conserva el valor recibido. El procedimiento anterior incrementaba su último grupo después de un merge comunicado; el versionado de la primera entrega aún debe reconciliarse con el equipo.

## Respaldos y recuperación

- Respaldo manual privado previo a la limpieza en `/home/dogo/respaldos-ferreteria/ferreteria_mya_20261209_170614_0c768dcd.sql` en `dogoantix`. Se validaron las 16 definiciones de tablas, los recuentos de filas y la huella SHA-256 antes de eliminar. El archivo sigue presente con 35 217 bytes y permisos `600`, en un directorio con permisos `700`.
- Respaldo privado previo a la instalación del 15/12/2026 en `/home/dogo/respaldos-ferreteria/ferreteria_mya_20261215_180204_pre_base_operativa_jqicxthq.sql`. Tamaño de 2 068 bytes, permisos `600` en directorio `700` y SHA-256 `1d0d9248b095f9a18067958b8e867cb299529e2d647c540a47b347455d0f028b`. Se restauró en una instancia temporal sin TCP y se comprobó el registro de migraciones antes de ensayar el incremento. [Evidencia de restauración e instalación](base_datos.md#instalación-en-dogoantix).
- `cron` está activo. La revisión de los crontabs de `dogo` y `root` y 23 archivos de cron del sistema no identificó una tarea confirmada para `ferreteria_mya`. Tres fuentes contienen tareas genéricas cuya cobertura queda por confirmar.

## Pendientes

- Capacidad. Medir el rendimiento con el catálogo, la concurrencia y el volumen previstos en la [matriz de requerimientos](../analisis/requerimientos.md). Comprobar salud del almacenamiento, ancho de banda de subida y estabilidad del servicio. Validar compatibilidad del runtime en un entorno aislado según la [arquitectura](arquitectura.md#compatibilidad-por-comprobar).
- Recuperación. Definir y comprobar copias automáticas, retención, cifrado y una copia fuera del servidor. Ensayar la recuperación integral de la aplicación y los datos en otro servidor y acordar los tiempos de recuperación.
- Seguridad y continuidad. Rotar las credenciales expuestas en versiones anteriores y revisar los accesos por entorno y el alcance de `0.0.0.0:8082`. Mantener el puerto `3306` fuera del acceso público. Verificar HTTP 404 para documentación, SQL y archivos de entorno. Acordar el túnel permanente y comprobar la recuperación de PHP y del túnel después de un reinicio planificado.
- Migraciones. La base compartida incorporó `006` el 21/12/2026. Cualquier incremento posterior requiere autorización, respaldo privado y ensayo aislado antes de aplicarse.
