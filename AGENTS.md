# Reglas para agentes - Ferreteria MyA

Leer antes de trabajar: `README.md`, `contexto-nueva-app.md` (contexto operativo local, no versionado), `docs/db/README.md`, `docs/despliegue/README.md` y `docs/tuneles/README.md`.

## Git y cuenta de pusheo

- La cuenta que debe hacer pushes es `DogoVera`. Verificar siempre antes de pushear:

```sh
gh auth status
git remote -v
```

- El remote es HTTPS: `https://github.com/impulsodigital411/Ferreteria.git`. No guardar tokens en el remote ni en archivos del repo.
- Autor de commits: `DOGO <dogoverotti@gmail.com>` (config global actual; no cambiar sin pedirlo).
- En Windows la unidad `Z:` se ve como UNC. Si git dice `dubious ownership`, agregar la excepción puntual:

```sh
git config --global --add safe.directory '//192.168.1.60/datos/CodigosYFuncionalidades/Ferreteria-MyA'
```

## Base de datos

- Motor: MariaDB 10.4 en `dogoantix`, `127.0.0.1:3306`. Conectar **siempre** con `-h 127.0.0.1`: el socket local viejo da error 2002, pero TCP funciona. No reiniciar MySQL por eso.
- Base del proyecto: **solo** `ferreteria_mya`. Nunca consultar ni modificar `habbittracker`, `maria_santa_v101`, `nexus`, `meli_ordenes` ni `mysql`.
- Usuarios (ambos `@'127.0.0.1'`, sin acceso a otras bases):
  - `ferreteria_app`: solo `SELECT, INSERT, UPDATE, DELETE`. Lo usa la app en runtime. Su password vive en `/home/dogo/ferreteria-mya.env` (600, fuera del repo).
  - `ferreteria_dev`: `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX`. Lo usan los agentes para ver tablas y migrar. Password temporal en `docs/db/acceso-temporal.md`.
  - Individuales: `jesus`, `carlos`, `bruno` y `dogo`, con los mismos permisos sobre `ferreteria_mya.*`. Cada programador usa el suyo en HeidiSQL; el usuario SSH del tunel sigue siendo `dogo`.
- Acceso desde afuera: **SSH/Tailscale**, nunca MySQL por Cloudflare. Ver `docs/db/README.md`.
- Esquema fuente de verdad: `database/schema.sql`. Tablas y columnas en español. Para cambios usar `CREATE TABLE IF NOT EXISTS` o `ALTER TABLE`; no `DROP` sobre tablas con datos. Registrar cada migración en `_migraciones`.
- Hardening pendiente: el repo es público y la password temporal está en él. En una sesión futura se debe crear un plan `.md` de seguridad/privacidad y sacar `acceso-temporal.md` del repo.

## Servicio y túnel

- App: puerto `8082`, servidor embebido de PHP con `servidor-router.php`. Ver `docs/despliegue/README.md`.
- Túnel Cloudflare del proyecto: `ferreteriamya`, HTTP a `127.0.0.1:8082`. Ver `docs/tuneles/README.md`.
- **No tocar** los túneles `ssh`, `mariasanta`, `habittracker` ni el túnel de DB del ERP (otro proyecto). Agregar es sumar una línea, nunca reiniciar los otros.
- La URL `trycloudflare.com` cambia al reiniciar: leer siempre la **última** coincidencia del log con `tail -1`.
- Sin emojis en UI ni documentación; usar texto simple o SVG.
