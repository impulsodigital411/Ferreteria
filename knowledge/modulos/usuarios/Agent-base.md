---
scope: [app.js:618-630, index.html:413-435]
---

# Contrato común — Usuarios

1. Estas credenciales son locales de la demo, no usuarios de `ferreteria_mya`.
2. Estado: `Activo` / `Inactivo`; baja lógica.
3. `applyRole()` (`app.js:136`) oculta lo que el rol no puede ver.
4. Nunca se escribe la contraseña en la DB del proyecto ni en un `.env`.
5. Verificación: crear usuario vendedor, ingresar con él y confirmar que no ve
   costos ni módulos administrativos.
