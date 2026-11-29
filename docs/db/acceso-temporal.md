# ACCESO TEMPORAL - NO ES SEGURO

Este archivo esta en un repo **publico**. La credencial es legible por cualquiera con el link. Se debe eliminar cuando se haga el plan de seguridad/privacidad. El acceso a MySQL sigue estando detras de SSH/Tailscale, pero igual debe rotarse la password al retirar este archivo.

## Usuarios individuales para HeidiSQL

| Usuario DB | Password |
| --- | --- |
| `jesus` | `J0KfzFtR6kLsUSnEvj3Nu2h7` |
| `carlos` | `ea3n2xCtgXyqI51kVFHMJBEG` |
| `bruno` | `X2V36SoPuLUEytGWFc0MwkzO` |
| `dogo` | `GO0EHD5VLCA3s7SWwlQfcNbZ` |
| `ferreteria_dev` (compartido, para agentes y pruebas) | `nL4fJc3AaSkql7t0XURyeQbG` |

Datos comunes para todos:

- Host MySQL (dentro del tunel SSH): `127.0.0.1`
- Puerto: `3306`
- Base: `ferreteria_mya`
- SSH LAN: `dogo@192.168.1.60`
- SSH fuera de red (Tailscale): `dogo@100.102.23.50`

En HeidiSQL, cada programador pone su usuario y password en la pestaña **Settings**. En la pestaña **SSH tunnel** el usuario sigue siendo `dogo` para todos.

Permisos: solo `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX` sobre `ferreteria_mya.*`. Sin acceso a otras bases.

No usar estos usuarios desde la pagina; la app usa `ferreteria_app`, cuyo password esta en `/home/dogo/ferreteria-mya.env` (600, fuera del repo).
