# Despliegue de Ferreteria MyA

## Estado actual

La app demo es estatica (`index.html`, `styles.css`, `app.js`). Se sirve con el servidor embebido de PHP en el puerto **8082**, con `servidor-router.php` para ocultar `.git/`, `database/`, `docs/`, `scripts/`, `app/`, `tests/`, `contexto-nueva-app.md` y archivos ocultos.

- Codigo en el servidor: `/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA` (= `Z:\CodigosYFuncionalidades\Ferreteria-MyA`).
- Script de arranque: `/home/dogo/bin/iniciar-ferreteria.sh`.
- Env de la app: `/home/dogo/ferreteria-mya.env` (permisos 600, fuera del repo).
- PID: `/home/dogo/ferreteria-app.pid`.
- Logs: `/home/dogo/logs/ferreteria-app.log` y `/home/dogo/logs/ferreteria-app-reboot.log`.
- Autoarranque: linea `@reboot` en el crontab de `dogo`.

Esta instalacion se hizo sin `sudo` porque la sesion no tenia password de sudo. Por eso se usa el cron de usuario en vez de runit. Cuando se disponga de sudo, migrar a `/etc/sv/ferreteria-mya/run` siguiendo el patron de `contexto-nueva-app.md` (mismo bucle de espera de MySQL, `. /etc/ferreteria-mya/env`, `PHP_CLI_SERVER_WORKERS=4`, `chpst -u dogo:dogo`, puerto 8082).

## Comandos utiles

```sh
/home/dogo/bin/iniciar-ferreteria.sh
kill "$(cat /home/dogo/ferreteria-app.pid)"
curl -I http://127.0.0.1:8082/
curl -s http://127.0.0.1:8082/api/health.php
ss -ltnp | grep 8082
```

`api/health.php` responde `{"ok":true,"base":"ferreteria_mya","version":"0.0.00"}` cuando la app se conecta con `ferreteria_app`. El campo `version` sale del archivo `VERSION` del repo; la version inicial es `0.0.00` y sube de a un paso en cada merge avisado a `main`.

## Actualizacion desde main

El servo se actualiza bajo demanda, no con cron:

```sh
ssh -o BatchMode=yes dogo@192.168.1.60 '/home/dogo/bin/actualizar-ferreteria.sh main'
```

El script hace `fetch`, guarda un parche de los cambios locales, fuerza `reset --hard` a `origin/main` y aplica las migraciones pendientes de `database/migraciones/`. No reinicia la app ni el tunel: PHP relee los archivos en cada request. Reglas y frase de activacion en `docs/actualizacion/README.md`.

## Base de datos

Creada `ferreteria_mya` con usuarios `ferreteria_app` y `ferreteria_dev`. Detalles en `docs/db/README.md`.

## Backup

Pendiente: requiere cron de root y sudo. No asumir que el backup de HabitTracker cubre esta base. Cuando se configure, hacer dump a `/mnt/datos/CodigosYFuncionalidades/_backups/ferreteria-mya` con rotacion de 7 archivos.
