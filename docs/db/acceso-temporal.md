# ACCESO TEMPORAL - NO ES SEGURO

Este archivo esta en un repo **publico**. La credencial es legible por cualquiera con el link. Se debe eliminar cuando se haga el plan de seguridad/privacidad. El acceso a MySQL sigue estando detras de SSH/Tailscale, pero igual debe rotarse la password al retirar este archivo.

## Usuario para agentes y HeidiSQL

- Usuario: `ferreteria_dev`
- Password: `nL4fJc3AaSkql7t0XURyeQbG`
- Host MySQL (dentro del tunel SSH): `127.0.0.1`
- Puerto: `3306`
- Base: `ferreteria_mya`
- SSH LAN: `dogo@192.168.1.60`
- SSH fuera de red (Tailscale): `dogo@100.102.23.50`

Permisos: solo `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX` sobre `ferreteria_mya.*`. Sin acceso a otras bases.

No usar este usuario desde la pagina; la app usa `ferreteria_app`, cuyo password esta en `/home/dogo/ferreteria-mya.env` (600, fuera del repo).
