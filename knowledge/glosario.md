---
scope: [index.html, app.js, knowledge/**, docs/**]
---

# Glosario — Ferreteria MyA

Vocabulario vivo. Cuando el usuario dice una palabra y la asocia con algo de la
página, se agrega acá **en la misma sesión**. Si una palabra aparece acá, se usa
con este sentido en toda la documentación. Se lee siempre al arrancar.

## Cómo cargar un término nuevo

1. Escribir la palabra exacta que dijo el usuario, con sus variantes
   (singular/plural, con o sin tilde).
2. Asociarla a un módulo, bloque, botón o pantalla con `archivo:línea`
   verificado contra el código.
3. Si la palabra puede significar dos cosas, preguntar: no elegir por defecto.
4. Si el código contradice el sentido, gana el código y se corrige la fila.
5. Cerrar con una línea en `knowledge/CHANGELOG-knowledge.md` (regla 25).

No se inventan sentidos. Si el usuario no lo explicó y no está en el código, la
fila se marca `pendiente de confirmación`.

## Vocabulario del proyecto

| Término | Sentido en este proyecto |
|---|---|
| app | La demo estática servida en el puerto 8082 (`index.html`, `styles.css`, `app.js`). |
| demo | Datos ficticios guardados en `localStorage`; se pueden restablecer desde la barra superior. |
| sidebar / menú | Navegación izquierda; fuente de verdad `index.html:62-106`. Cada ítem es un módulo. |
| módulo | Un ítem del sidebar, o sea una pantalla. |
| bloque / ficha | Sección con título dentro de una pantalla (card o panel). |
| servo / antiX | El equipo Linux con MariaDB, la app y Cloudflare. SSH: `dogo@192.168.1.60`. |
| Z: | Unidad Windows que apunta al mismo working tree que el servo. Cambios en Z: ya están en el servo. |
| DB / base | Solo `ferreteria_mya`. Nunca otras bases del mismo MariaDB. |
| ferreteria_app | Usuario de runtime de la app; solo CRUD, sin DDL. |
| ferreteria_dev | Usuario para agentes y migraciones; CRUD + CREATE/ALTER/INDEX. |
| usuarios individuales | `jesus`, `carlos`, `bruno`, `dogo`: mismo alcance que `ferreteria_dev`, para HeidiSQL. |
| HeidiSQL | Cliente Windows de DB. Se conecta por un puerto local reenviado con SSH. |
| túnel SSH | Reenvío de puerto (`ssh -L 3307:127.0.0.1:3306`). No es el túnel Cloudflare. |
| túnel Cloudflare | `ferreteriamya`, publica HTTP `127.0.0.1:8082`. Nunca publica MySQL. |
| quick tunnel | URL `trycloudflare.com` que cambia al reiniciar. Se lee la última del log. |
| main | Única rama que publica el túnel. Las ramas de los devs no se ven hasta el merge. |
| versión | Número en `VERSION`: `0.0.00`, `0.0.01`, ... Lo expone `api/health.php` y lo lee la UI. |
| merge | Integrar una rama en `main`. El agente no lo hace por iniciativa propia; solo cuando un dev se lo pide explícitamente. |
| actualizar | Traer `origin/main` al servo con `~/bin/actualizar-ferreteria.sh main`. |
| migración | Archivo `database/migraciones/NNN_descripcion.sql`; se aplica una sola vez. |
| `_migraciones` | Tabla donde se registran las migraciones ya aplicadas. |
| esquema | `database/schema.sql`, fuente de verdad de la estructura base. |
| permission / permiso | Alcance de un usuario MySQL sobre `ferreteria_mya.*`. |
| health | `api/health.php`: verifica DB y devuelve base + versión. |
| login | Ingreso a la demo con usuario y contraseña ficticios locales. |
| whoiam | Archivo local `whoiam.md` con el nombre del dev: `jesus`, `carlos`, `bruno` o `dogo`. |
| estética / estetica | Carpeta `knowledge/estetica/`: identidad visual, componentes, responsive y arquitectura de frontend del ERP. |
| paleta | Los cuatro colores oficiales: blanco `#FFFFFF`, negro `#131311`, amarillo `#F9CB05` y rojo `#D91816`. |
| token | Valor único de color, espacio, radio o sombra definido en `knowledge/estetica/identidad-visual/`; no se usan valores literales. |
| mobile first | Diseñar primero para 360 px y ampliar a tablet y escritorio, no encoger el escritorio. |
| responsive | Adaptación de la interfaz a cada tamaño de pantalla; se documenta en `knowledge/estetica/responsive-mobile/`. |
| breakpoint | Corte de ancho donde cambia la distribución: 640, 768, 1024, 1280 y 1536 px. |
| PWA | Aplicación web instalable con manifest, service worker e ícono propio; todavía no implementada. |
| Capacitor / APK | Empaquetado futuro del frontend React como app Android; no se implementa en esta etapa. |
| shadcn/ui | Componentes de interfaz copiados al repo y adaptados a la paleta; stack objetivo del frontend React. |
| Tailwind CSS | Framework de estilos del frontend objetivo; solo consume tokens del tema. |

## Vocabulario de la UI — palabra del usuario → página

| Palabra que dice el usuario | Va a | Referencia |
|---|---|---|
| nueva venta, vender, cobrar | Ventas → bloque punto de venta | `index.html:137`, `app.js:187`, `app.js:285` |
| carrito | Modal de nueva venta, bloque punto de venta | `index.html:444`, `app.js:259` |
| anular | Acción del módulo que corresponda; no borra el registro | ventas `app.js:309`, compras `app.js:484`, movimientos `app.js:456`, caja `app.js:506`, asistencias `app.js:595` |
| inventario, productos, catálogo | Módulo Productos | `index.html:70`, `index.html:194` |
| categoría, rubro | Módulo Categorías | `index.html:71`, `index.html:216` |
| stock, existencias | `state.products[].stock` | `app.js:367-417` |
| stock bajo | Criterio distinto según módulo: Dashboard y Movimientos usan `stock <= min`; el resumen de Reportes excluye agotados | `app.js:352`, `app.js:435-439`, `app.js:612` |
| sin stock, agotado | `stock === 0` | `app.js:353`, `app.js:613` |
| reponer, comprar, proveedor | Módulo Compras | `index.html:73`, `index.html:264` |
| caja, finanzas, contabilidad, saldo | Módulo Caja / Finanzas | `index.html:83`, `index.html:286` |
| reporte, informe, rentabilidad | Módulo Reportes | `index.html:84`, `index.html:317` |
| empleados, personal, DNI | Módulo Empleados | `index.html:93`, `index.html:335` |
| asistencia, huella, Entrada, Salida | Módulo Asistencias y su bloque lector de huella | `index.html:94`, `index.html:483` |
| usuarios, rol, permisos | Módulo Usuarios; roles de la demo, no DB | `index.html:103`, `index.html:414` |
| ingresar, login, contraseña demo | Pantalla de ingreso de la demo | `index.html:28`, `app.js:123`, `app.js:43-44` |
| KPI, indicador, tarjeta | Elementos `.stat-card` del módulo | `index.html:170`, `index.html:241`, `index.html:291`, `index.html:322`, `index.html:344`, `index.html:383` |
| filtros | Bloque `.filters` de cada panel | `index.html:143`, `index.html:200`, `index.html:248` |
| modal | Overlay reutilizado por los módulos | `app.js:633`, `index.html:496` |
| dashboard, resumen, inicio | Módulo Dashboard | `index.html:63`, `index.html:160` |
| versión, 0.0.02 | Archivo `VERSION`, expuesto en `api/health.php` | `VERSION`, `api/health.php` |
