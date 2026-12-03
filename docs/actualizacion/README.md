# Actualización de main, versión y túnel

## Reglas

- El túnel Cloudflare (`ferreteriamya`) publica **solo `main`**. Las ramas de los devs no se ven en la URL pública hasta que se integren a `main`.
- El agente **no mergea por iniciativa propia**. Los devs deciden cuándo integrar; si un dev se lo pide explícitamente, el agente hace el merge (preferentemente fast-forward) y pushea.
- La cuenta de GitHub no es fija: puede ser `DogoVera` u otra. Siempre ejecutar `gh auth status`, usar la cuenta activa e informarla. Si no tiene permiso de escritura, frenar y avisar.
- Versión: archivo `VERSION`, empieza en `0.0.00` y sube de a un paso: `0.0.01`, `0.0.02`, ... Se expone en `api/health.php` como `version`. La UI también la lee desde `/VERSION`; no hay número fijo en `index.html`.

## Frase: "hay merge en main" / "hay una actualización nueva"

1. `gh auth status`: tomar la cuenta activa, informarla y confirmar permiso de escritura.
2. `git fetch origin main`. No hacer merge. Verificar que el contenido nuevo ya esté en `main`.
3. Leer `VERSION`, sumar 1 al último grupo, escribirlo, hacer commit `Subir versión a X.Y.Z` y pushear a `main`.
4. Por SSH en el antiX:

```sh
ssh -o BatchMode=yes dogo@192.168.1.60 '/home/dogo/bin/actualizar-ferreteria.sh main'
```

5. Verificar que el `HEAD` local sea igual a `origin/main`, y que `curl -s <URL>/api/health.php` devuelva la versión nueva.
6. Responder con **SHA corto + versión + URL** y decir si ya se ven los cambios.

## Frase: "Pushea a la main y actualiza cloudflare"

1. `gh auth status` (cuenta activa, puede variar).
2. Si hay cambios pendientes en `main`: commit y `git push origin main`. Si la rama actual no es `main`, el agente puede hacer el merge cuando el dev se lo pide explícitamente; si no lo pidió, pushea esa rama y avisa que `main` no cambió. **Nunca mergear por iniciativa propia.**
3. Ejecutar el script de actualización y verificar como en los pasos 4 a 6 anteriores.
4. No subir `VERSION` salvo que también se haya avisado un merge.

## Script del servo

`/home/dogo/bin/actualizar-ferreteria.sh [rama]` (por defecto `main`):

- `git fetch origin <rama>` y `git reset --hard origin/<rama>`: fuerza el working tree y descarta cambios sin commitear. Es lo acordado porque `Z:` es compartida.
- Antes del reset guarda un parche con fecha en `/home/dogo/logs/ferreteria-local-*.patch` si había cambios locales. Los archivos nuevos sin seguimiento no entran en ese parche.
- Aplica `database/schema.sql` (idempotente) y luego las migraciones `database/migraciones/*.sql` que no estén en `_migraciones`, con `ferreteria_dev`. Su password está en `/home/dogo/ferreteria-mya-dev.env` (600, fuera del repo).
- Log: `/home/dogo/logs/actualizar-ferreteria.log`.

## Migraciones

- Nombre: `NNN_descripcion.sql` (`001`, `002`, ...). Cada una se aplica una sola vez.
- Usar `CREATE TABLE IF NOT EXISTS` o `ALTER TABLE`; nunca `DROP TABLE` sobre datos. Tablas y columnas en español.
- El script registra el nombre en `_migraciones` después de aplicarla con éxito. Si una falla, se detiene y el error queda en el log.
- Si un dev crea tablas a mano en HeidiSQL, debe agregar el mismo SQL como migración y pushearlo; si no, el cambio no se replica en el servo.

## Túnel

No reiniciar el túnel en cada actualización: la URL `trycloudflare.com` cambia al reiniciar. Verificar primero con `curl -s <URL>/api/health.php`. Recién reiniciar si está caído o sirve contenido viejo:

```sh
~/bin/control-tunel.sh ferreteriamya desactivar
~/bin/control-tunel.sh ferreteriamya activar
grep -oE 'https://[^ ]+trycloudflare\.com' ~/cloudflared/ferreteria.log | tail -1
```
