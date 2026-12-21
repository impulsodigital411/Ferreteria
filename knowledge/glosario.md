---
scope: [aplicacion/interfaz/src/**, aplicacion/servidor/src/**, database/**, infraestructura/**]
---

# Glosario — Ferreteria MyA

Vocabulario vivo. Cuando el usuario dice una palabra y la asocia con algo de la
página, se agrega acá en la misma sesión. Se lee siempre al arrancar.

## Cómo cargar un término nuevo

1. Escribir la palabra exacta que dijo el usuario y sus variantes.
2. Asociarla a módulo, pantalla, acción o archivo real con referencia verificada.
3. Si la palabra puede significar dos cosas, preguntar.
4. Si el código contradice el sentido, gana el código y se corrige la fila.

## Vocabulario del proyecto

| Término | Sentido en este proyecto |
|---|---|
| app | Aplicación web del proyecto: frontend React (`aplicacion/interfaz`) + API Fastify (`aplicacion/servidor`) + puente PHP existente. |
| admin / administración | Interfaz administrativa actual: ingreso, usuarios, perfiles, sucursales y configuración. |
| sidebar / menú | Navegación lateral de la interfaz React (`aplicacion/interfaz/src/componentes/Navegacion.tsx`). |
| sucursal activa | Sucursal seleccionada en la sesión; se valida en servidor y se muestra en la barra superior. |
| sesión | Cookie HttpOnly + contexto de acceso consultado por `/api/v1/acceso/contexto`. |
| servo / antiX | Equipo Linux con MariaDB, la app y Cloudflare. SSH: `dogo@192.168.1.60`. |
| Z: | Unidad Windows que apunta al mismo working tree que el servo. |
| DB / base | Solo `ferreteria_mya`. Nunca otras bases del mismo MariaDB. |
| migración | Archivo `database/migraciones/NNN_descripcion.sql`; se aplica una sola vez. |
| `_migraciones` | Tabla donde se registran las migraciones ya aplicadas. |
| esquema | `database/schema.sql`, fuente de verdad de la estructura. |
| health | `/api/v1/salud`: estado del servicio y versión (`version`, `commit`). |
| versión en sidebar | Texto en el menú lateral con formato `VERSION - commit` (commit corto de 7). |
| main | Rama publicada por el túnel/servicio. |
| merge | Integrar una rama en `main`. El agente no lo hace por iniciativa propia; solo si el dev lo pide. |

## Vocabulario de la UI — palabra del usuario → página

| Palabra que dice el usuario | Va a | Referencia |
|---|---|---|
| ingresar, login, contraseña | Pantalla de ingreso | `aplicacion/interfaz/src/modulos/acceso/Ingreso.tsx` |
| inicio | Pantalla de inicio | `aplicacion/interfaz/src/Aplicacion.tsx` |
| usuarios | Administración de usuarios | `aplicacion/interfaz/src/modulos/usuarios/Usuarios.tsx` |
| perfiles | Administración de perfiles | `aplicacion/interfaz/src/modulos/perfiles/Perfiles.tsx` |
| sucursales | Administración de sucursales y asignaciones | `aplicacion/interfaz/src/modulos/sucursales/Sucursales.tsx` |
| configuración | Configuración general/sucursal | `aplicacion/interfaz/src/modulos/configuraciones/Configuraciones.tsx` |
| versión, commit | Sidebar / salud de la API | `aplicacion/interfaz/src/componentes/Navegacion.tsx`, `aplicacion/servidor/src/rutas/ruta-salud.ts` |
