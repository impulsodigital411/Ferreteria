# Base de datos de Ferreteria MyA

MariaDB 10.4 en `dogoantix`. Base del proyecto: **solo** `ferreteria_mya`. No consultar ni modificar `habbittracker`, `maria_santa_v101`, `nexus`, `meli_ordenes` ni `mysql`.

## Datos de conexion

| Dato | Valor |
| --- | --- |
| Host MySQL dentro del tunel SSH | `127.0.0.1` |
| Puerto MySQL | `3306` |
| Base | `ferreteria_mya` |
| Usuario para agentes | `ferreteria_dev` (password en `acceso-temporal.md`) |
| Usuarios individuales | `jesus`, `carlos`, `bruno`, `dogo` (passwords en `acceso-temporal.md`) |
| Usuario de la app | `ferreteria_app` (password en `/home/dogo/ferreteria-mya.env`, fuera del repo) |

Usar siempre `-h 127.0.0.1`. El archivo `mysql.sock` local esta viejo y sin `-h` MariaDB responde error 2002; por TCP funciona. No reiniciar MySQL por esto: habria que tocar los servicios de otras apps.

## Desde la LAN con HeidiSQL

1. HeidiSQL -> **New**.
2. Pestaña MySQL: host `127.0.0.1`, puerto `3306`, usuario `ferreteria_dev`, password de `acceso-temporal.md`.
3. Pestaña **SSH tunnel**: activar "Use SSH tunnel"; SSH host `192.168.1.60`, puerto `22`, usuario `dogo` (password o clave).
4. Base a seleccionar: `ferreteria_mya`.

No abrir el puerto 3306 al exterior ni crear usuarios `@'%'`.

## Desde fuera de la red

Igual que arriba, pero con SSH host `100.102.23.50` (Tailscale). El equipo que se conecta debe tener Tailscale activo. No existe tunel publico de MySQL para este proyecto: el tunel Cloudflare publica solo HTTP.

## Alternativa por CLI desde Windows

Reenviar el puerto y conectarse localmente:

```sh
ssh -L 3307:127.0.0.1:3306 dogo@192.168.1.60
```

En otra terminal:

```sh
mysql -h 127.0.0.1 -P 3307 -u ferreteria_dev -p ferreteria_mya
```

Dentro del servidor:

```sh
/opt/lampp/bin/mysql -h 127.0.0.1 -u ferreteria_dev -p ferreteria_mya
```

## Ver tablas

```sql
SHOW TABLES;
DESCRIBE nombre_tabla;
SELECT * FROM nombre_tabla LIMIT 20;
```

## Crear y migrar tablas

El esquema fuente de verdad es `database/schema.sql` del repo. Para aplicarlo:

```sh
/opt/lampp/bin/mysql -h 127.0.0.1 -u ferreteria_dev -p ferreteria_mya < database/schema.sql
```

Ademas del esquema base, los cambios se entregan en `database/migraciones/NNN_descripcion.sql`. El script `/home/dogo/bin/actualizar-ferreteria.sh` aplica las que falten y las registra en `_migraciones`, una sola vez cada una. Detalles en `docs/actualizacion/README.md`.

Reglas:

- Usar `CREATE TABLE IF NOT EXISTS` y `ALTER TABLE`; no `DROP TABLE` sobre datos.
- Tablas y columnas en español.
- Cada migracion lleva numero correlativo (`001`, `002`, ...). No reescribir una ya aplicada: agregar una nueva.
- Despues de cada migracion, registrar el nombre del cambio en `_migraciones` (lo hace el script automaticamente).
- Si creas tablas a mano en HeidiSQL, agrega el mismo SQL como migracion y pushealo; si no, el cambio no se replica en el servo.
- La app en runtime usa `ferreteria_app`, que NO puede crear tablas.

## Permisos

| Usuario | Permisos sobre `ferreteria_mya.*` |
| --- | --- |
| `ferreteria_app` | `SELECT, INSERT, UPDATE, DELETE` |
| `ferreteria_dev` | `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX` |

Ninguno tiene `SUPER`, `FILE` ni acceso a otras bases. Nunca usar `root` de MySQL desde la app ni desde un agente.

## Estado temporal

El repo es publico y la password de `ferreteria_dev` esta en `acceso-temporal.md` mientras dure la fase inicial. Queda pendiente crear el plan `.md` de seguridad/privacidad y sacar ese archivo del repo. El acceso real sigue requiring SSH/Tailscale, pero la credencial es legible por cualquiera con el link del repo.
