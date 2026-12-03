# Tunel Cloudflare de Ferreteria MyA

Nombre del proyecto en el panel: `ferreteriamya`. Destino: HTTP `http://127.0.0.1:8082`. Es un quick tunnel, por lo que la URL cambia al reiniciar.

## Alta

Ya agregado a `~/cloudflared/proyectos.conf`:

```text
ferreteriamya|8082|ferreteria-mya|ferreteria.log|secundario|
```

No agregar ruta publica: la app se sirve en la raiz.

## Arrancar, parar y ver la URL

```sh
~/bin/control-tunel.sh ferreteriamya activar
~/bin/control-tunel.sh ferreteriamya desactivar
~/bin/iniciar-cloudflared-ferreteria.sh
```

Script de arranque: `/home/dogo/bin/iniciar-cloudflared-ferreteria.sh`. Respeta la marca en `~/cloudflared/desactivados`; usa pidfile `ferreteria.pid` y log `ferreteria.log`.

Leer siempre la ultima URL del log:

```sh
grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1
```

## Autoarranque

Linea agregada al crontab de `dogo`:

```text
@reboot /home/dogo/bin/iniciar-cloudflared-ferreteria.sh >> /home/dogo/cloudflared/ferreteria-reboot.log 2>&1
```

## Verificacion

```sh
curl -I http://127.0.0.1:8082/
curl -s http://127.0.0.1:8082/api/health.php
```

El healthcheck devuelve `{"ok":true,"base":"ferreteria_mya","version":"0.0.02"}`. El campo `version` viene del archivo `VERSION` del repo y permite confirmar desde la URL pública qué versión de `main` se está sirviendo.

El túnel publica **solo `main`**. Los devs trabajan en sus ramas y deciden cuándo integrar; el agente hace el merge solo cuando un dev se lo pide explícitamente. El flujo completo está en `docs/actualizacion/README.md`.

No reiniciar el túnel en cada actualización: la URL cambia al reiniciar. Solo reiniciar si está caído o sirve contenido viejo.

La fila `ferreteriamya` debe aparecer como **ACTIVO** en `GET /tuneles` (el panel se actualiza cada 60 s). Si dice CAIDO, revisar el pidfile y el log del tunel, no reiniciar los demas.

## Reglas

- No tocar `ssh`, `mariasanta`, `habittracker` ni el tunel de DB del ERP (otro proyecto).
- El tunel publica solo HTTP. Nunca publicar MySQL por Cloudflare.
- La URL es publica y no tiene login: usar solo para desarrollo. Para produccion hace falta hostname propio + Cloudflare Access + token del tunel (pendiente).
