# Infraestructura existente

Datos recuperados del repositorio anterior. Los servicios y scripts externos aún no se han comprobado en vivo. No modificar otros proyectos del servidor.

## Servidor y arranque

- Linux antiX, host `dogoantix`.
- Repositorio: `/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA` (unidad compartida `Z:\CodigosYFuncionalidades\Ferreteria-MyA`).
- Servicio PHP temporal: puerto `8082`, entrada `index.php`, router `servidor-router.php`.
- Inicio: `/home/dogo/bin/iniciar-ferreteria.sh`; PID `/home/dogo/ferreteria-app.pid`; autoarranque `@reboot` del usuario `dogo`.
- Logs: `/home/dogo/logs/ferreteria-app.log` y `/home/dogo/logs/ferreteria-app-reboot.log`.
- Configuración privada: `/home/dogo/ferreteria-mya.env`, fuera de Git, permisos 600.
- Variables existentes: `FERRETERIA_DB_HOST`, `FERRETERIA_DB_PORT`, `FERRETERIA_DB_NAME`, `FERRETERIA_DB_USER`, `FERRETERIA_DB_PASS`. El script de arranque debe exportarlas desde el archivo privado existente. No recrear ni publicar ese archivo.
- `infraestructura/conexion_base.php` centraliza el acceso PDO; lee las credenciales exportadas por el proceso del servidor sin depender de un archivo del repositorio; `api/health.php` conserva la URL y el formato de respuesta. Requiere PHP con PDO MySQL; comprueba la base autorizada y no muestra errores internos.
- Comprobación HTTP y conexión: `curl -I http://127.0.0.1:8082/` y `curl -s http://127.0.0.1:8082/api/health.php`. Este último consulta MariaDB y devuelve el contenido de `VERSION` si conecta.

## MariaDB y acceso de desarrolladores

- MariaDB 10.4; base exclusiva `ferreteria_mya`, host TCP `127.0.0.1`, puerto `3306`.
- SSH autorizado por Nahuel: LAN `dogo@192.168.1.60`; Tailscale `dogo@100.102.23.50`.
- CMD de Windows con Tailscale activo: `ssh -N -o ExitOnForwardFailure=yes -L 3307:127.0.0.1:3306 dogo@100.102.23.50`.
- Mantener CMD abierto. HeidiSQL: MariaDB/MySQL TCP/IP, host `127.0.0.1`, puerto `3307`, usuario individual autorizado y contraseña entregada por canal privado. Base `ferreteria_mya`.
- Para ejecutar el código PHP en una PC: desde la raíz del repositorio, en CMD, ejecutar `copy .env.example .env.local` (solo si aún no existe) y `notepad .env.local`. Completar usuario autorizado y contraseña vigente, sin comillas. El archivo está ignorado por Git; no adjuntarlo ni compartirlo. Mantener el túnel SSH en 3307 activo. No usar el puerto 3306 local de XAMPP para esta base remota.
- La conexión usa las variables del proceso si contiene alguna variable de credenciales; no mezcla credenciales de ambos orígenes. Si no contiene ninguna, carga `.env.local` cuando existe. Puerto predeterminado del servidor: 3306; del archivo local: 3307. El entorno remoto existente se conserva sin modificaciones.
- Comprobación local directa desde CMD, con PHP y pdo_mysql disponibles: `php -r "require 'infraestructura/conexion_base.php'; echo conectar_base()->query('SELECT DATABASE()')->fetchColumn(), PHP_EOL;"`. Debe devolver `ferreteria_mya`. En XAMPP, si PHP no está en PATH, usar la ruta de su `php.exe`. No imprimir variables privadas ni contraseñas.
- Dentro del servidor: `/opt/lampp/bin/mysql -h 127.0.0.1 -u ferreteria_dev -p ferreteria_mya`. Usar TCP, no el socket local antiguo.
- `ferreteria_app`: permisos de lectura y escritura de datos; `ferreteria_dev`: además CREATE, ALTER, INDEX. El documento original del repositorio no incluye DROP para estos usuarios, ni para los usuarios individuales. La eliminación de tablas requiere acceso administrativo autorizado y respaldo válido; no cambiar permisos desde la app. No utilizar root ni otras bases. No exponer 3306 públicamente.
- Esquema: `database/schema.sql`; migraciones futuras: `database/migraciones/NNN_descripcion.sql`. El actualizador registra migraciones en `_migraciones`. No reescribir migraciones aplicadas ni eliminar tablas con datos.
- Rotar las credenciales expuestas en versiones anteriores del repositorio y actualizar la configuración privada correspondiente antes de volver a compartir el proyecto. La limpieza no las revoca ni elimina el historial de Git.

## Cloudflare Tunnel

- Proyecto `ferreteriamya`, destino HTTP `http://127.0.0.1:8082`; túnel temporal, URL variable.
- Configuración externa `~/cloudflared/proyectos.conf`: `ferreteriamya|8082|ferreteria-mya|ferreteria.log|secundario|`.
- Arranque: `/home/dogo/bin/iniciar-cloudflared-ferreteria.sh`; autoarranque `@reboot`; log `~/cloudflared/ferreteria.log`.
- Consultar URL: `grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1`.
- Control autorizado: `~/bin/control-tunel.sh ferreteriamya activar` o `desactivar`. No reiniciar por cada cambio ni tocar otros túneles. No publicar MariaDB por Cloudflare.

## Actualizaciones

- El servidor publica `main`. Confirmar cuenta y permisos de GitHub; no integrar ni subir cambios sin autorización. Si se utiliza GitHub CLI, comprobar `gh auth status`.
- Script externo: `/home/dogo/bin/actualizar-ferreteria.sh main`. Según la documentación previa, hace fetch, guarda un parche de cambios locales, ejecuta reset --hard y aplica migraciones pendientes. Antes de ejecutarlo, comprobar cambios locales y archivos no versionados: el parche no los incluye.
- Comando remoto autorizado desde LAN: `ssh -o BatchMode=yes dogo@192.168.1.60 '/home/dogo/bin/actualizar-ferreteria.sh main'`.
- Verificar SHA, versión y endpoint de salud después de actualizar. El log del actualizador es `/home/dogo/logs/actualizar-ferreteria.log`. No incrementar `VERSION` por esta limpieza sin acordar el versionado. No reiniciar el túnel si sirve correctamente.
- `VERSION` conserva el valor recibido. El procedimiento anterior incrementaba su último grupo después de un merge comunicado; el versionado de la primera entrega aún debe reconciliarse con el equipo.
- Pendientes: backup externo y restauración probada, túnel permanente, validación de servicios y capacidad, y migración de la infraestructura al stack definitivo.

## Validación de la base organizada

- Se mantienen puerto del servicio, variables privadas, rutas públicas y esquema original. Se añadió carga privada local para corregir el fallo previo por ausencia de variables en Windows. No se ha verificado una conexión remota desde esta revisión ni se han eliminado tablas.
- En local: completar `.env.local` y mantener el túnel SSH activo antes de arrancar con `php -S 127.0.0.1:8082 servidor-router.php`. En el servidor, conservar el arranque existente.
- El healthcheck debe devolver HTTP 200 y `ok: true` solo si MariaDB responde. Sin configuración válida devolverá HTTP 500 y un mensaje genérico.
- El router permite únicamente `/`, `/index.php`, `/api/health.php` y `/VERSION`; verificar que documentación, SQL, `.env.local` y `.env.example` respondan 404. Nunca publicar el directorio con otro servidor sin restricciones equivalentes.
- Prueba real pendiente con Nahuel: comprobar la URL del túnel y el healthcheck, sin tocar datos. Si falla, revisar configuración privada y logs; no recrear usuarios, bases ni túneles automáticamente.
