# Reglas para agentes - Ferreteria MyA

Arranque obligatorio, en este orden: `AGENTS.md` (este archivo), `PROTOCOLO-DOCUMENTACION.md`, `ROUTER.md`, `whoiam.md`, `knowledge/index.md` y `knowledge/glosario.md`. Nada más hasta detectar el scope; después scorear `knowledge/manifest.json` (top-3, ~6k tokens). El router decide la ruta directa y las desambigüaciones.

Documentación operativa, según el dominio: `contexto-nueva-app.md` (contexto operativo local, no versionado), `docs/db/README.md`, `docs/despliegue/README.md`, `docs/tuneles/README.md`, `docs/actualizacion/README.md` y `knowledge/modulos/README.md` para preguntas de pantallas. Cerrar toda tarea con `knowledge/reglas/25-mantener-el-enrutamiento.md`; si se
tocó un módulo, con `knowledge/reglas/26-sincronizar-modulos.md`; y si el usuario
dijo una palabra nueva y la asoció con la página, con
`knowledge/reglas/27-glosario-vivo.md` en la misma sesión.

## Identidad del dev — `whoiam.md`

`whoiam.md` está en la raíz, se crea vacío y **no se versiona** (`.gitignore`).
Cada dev escribe una sola línea con su nombre: `jesus`, `carlos`, `bruno` o `dogo`.

| Nombre | Contexto que habilita |
|---|---|
| `jesus` | Usuario DB individual `jesus` (`@'127.0.0.1'`) sobre `ferreteria_mya.*` |
| `carlos` | Usuario DB individual `carlos` (`@'127.0.0.1'`) sobre `ferreteria_mya.*` |
| `bruno` | Usuario DB individual `bruno` (`@'127.0.0.1'`) sobre `ferreteria_mya.*` |
| `dogo` | Usuario DB individual `dogo` y usuario SSH del túnel |

- Las passwords están en `docs/db/acceso-temporal.md`; no se repiten acá.
- Todos tienen `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX` sobre
  `ferreteria_mya.*`: el archivo no otorga permisos nuevos.
- No cambia el autor de commits (`DOGO`) ni la cuenta de pusheo.
- Si está vacío o contiene otro valor, preguntar antes de continuar. Si el pedido
  nombra a una persona, ese nombre manda sobre el archivo.

## Git y cuenta de pusheo

- La cuenta activa de GitHub puede ser `DogoVera` u otra. **No asumirla**: verificar siempre antes de pushear e informar qué cuenta quedó activa:

```sh
gh auth status
git remote -v
```

- Si la cuenta activa no tiene permiso de escritura sobre `impulsodigital411/Ferreteria`, frenar y avisar. No cambiar de cuenta sin pedirlo.
- El remote es HTTPS: `https://github.com/impulsodigital411/Ferreteria.git`. No guardar tokens en el remote ni en archivos del repo.
- Autor de commits: `DOGO <dogoverotti@gmail.com>` (config global actual; no cambiar sin pedirlo).
- **El agente no mergea por iniciativa propia.** Los devs deciden cuándo integrar; si un dev lo instruye explícitamente, el agente puede hacer el merge (preferentemente fast-forward) y pushear a `main`. Si un push es rechazado por divergencia, no forzar: avisar para que lo resuelva un dev.
- En Windows la unidad `Z:` se ve como UNC. Si git dice `dubious ownership`, agregar la excepción puntual:

```sh
git config --global --add safe.directory '//192.168.1.60/datos/CodigosYFuncionalidades/Ferreteria-MyA'
```

## Versión y flujo de actualización (comando rápido)

Detalle completo en `docs/actualizacion/README.md`. Resumen:

- El túnel Cloudflare publica **siempre `main`**, nunca otras ramas.
- Versión en `VERSION`: arranca en `0.0.00` y sube de a un paso (`0.0.01`, `0.0.02`, ...). La expone `api/health.php`. El número del sidebar (`index.html:114`) se lee desde `/VERSION` (`app.js:729`): no se edita a mano.
- Si el usuario avisa *"hay merge en main"* o *"hay una actualización nueva"*: subir `VERSION` en un commit a `main`, ejecutar en el antiX `~/bin/actualizar-ferreteria.sh main`, verificar SHA + versión + URL pública y responder con esos datos.
- Si dice *"Pushea a la main y actualiza cloudflare"*: pushear los commits pendientes de `main`, actualizar el servo y verificar. No subir versión si no se avisó un merge.
- No reiniciar el túnel si ya sirve la versión nueva. Solo reiniciar si está caído o sirve contenido viejo; la URL cambia al reiniciar.

## Base de datos

- Motor: MariaDB 10.4 en `dogoantix`, `127.0.0.1:3306`. Conectar **siempre** con `-h 127.0.0.1`: el socket local viejo da error 2002, pero TCP funciona. No reiniciar MySQL por eso.
- Base del proyecto: **solo** `ferreteria_mya`. Nunca consultar ni modificar `habbittracker`, `maria_santa_v101`, `nexus`, `meli_ordenes` ni `mysql`.
- Usuarios (todos `@'127.0.0.1'`, sin acceso a otras bases):
  - `ferreteria_app`: solo `SELECT, INSERT, UPDATE, DELETE`. Lo usa la app en runtime. Su password vive en `/home/dogo/ferreteria-mya.env` (600, fuera del repo).
  - `ferreteria_dev`: `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX`. Lo usan los agentes para ver tablas y migrar. Password temporal en `docs/db/acceso-temporal.md`.
  - Individuales: `jesus`, `carlos`, `bruno` y `dogo`, con los mismos permisos sobre `ferreteria_mya.*`. Cada programador usa el suyo en HeidiSQL; el usuario SSH del túnel sigue siendo `dogo`.
- Acceso desde afuera: **SSH/Tailscale**, nunca MySQL por Cloudflare. Ver `docs/db/README.md`.
- Esquema fuente de verdad: `database/schema.sql`. Los cambios se entregan como `database/migraciones/NNN_descripcion.sql`; el script del servo los aplica una sola vez y los registra en `_migraciones`. Tablas y columnas en español. Usar `CREATE TABLE IF NOT EXISTS` o `ALTER TABLE`; no `DROP` sobre tablas con datos.
- Hardening pendiente: el repo es público y la password temporal está en él. En una sesión futura se debe crear un plan `.md` de seguridad/privacidad y sacar `acceso-temporal.md` del repo.

## Servicio y túnel

- App: puerto `8082`, servidor embebido de PHP con `servidor-router.php`. Ver `docs/despliegue/README.md`.
- Túnel Cloudflare del proyecto: `ferreteriamya`, HTTP a `127.0.0.1:8082`. Ver `docs/tuneles/README.md`.
- **No tocar** los túneles `ssh`, `mariasanta`, `habittracker` ni el túnel de DB del ERP (otro proyecto). Agregar es sumar una línea, nunca reiniciar los otros.
- La URL `trycloudflare.com` cambia al reiniciar: leer siempre la **última** coincidencia del log con `tail -1`.
- Sin emojis en UI ni documentación; usar texto simple o SVG.
