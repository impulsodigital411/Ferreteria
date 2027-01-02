# MyA – La Ferretera | Impulso

El MVP `0.0.1` incluye comprobantes internos de venta y tiene presentación prevista para el **02/01/2027**. [Acuerdos de alcance](documentacion/analisis/acuerdos_alcance.md).

## Índice documental

### Análisis

- [Relevamiento funcional](documentacion/analisis/relevamiento.md)
- [Acuerdos de alcance y decisiones](documentacion/analisis/acuerdos_alcance.md)
- [Matriz de requerimientos y preguntas](documentacion/analisis/requerimientos.md)
- [Mapa de impacto](documentacion/analisis/mapa_impacto.md)
- [Mapa de historias](documentacion/analisis/mapa_historias.md)
- [Historias de usuario](documentacion/analisis/historias_usuario.md)
- [Plan de entregas](documentacion/analisis/plan_entregas.md)
- [Cierre del análisis](documentacion/analisis/cierre_analisis.md)

### Sistema

- [Guía para desarrolladores](documentacion/sistema/contexto_proyecto.md)
- [Arquitectura](documentacion/sistema/arquitectura.md)
- [Modelo conceptual de datos](documentacion/sistema/modelo_datos.md)
- [Base de datos, diccionario y migraciones](documentacion/sistema/base_datos.md)
- [API base y conexión a MariaDB](documentacion/sistema/api.md)
- [Autenticación y sesiones](documentacion/sistema/autenticacion.md)
- [Permisos y sucursal activa](documentacion/sistema/permisos.md)
- [Auditoría transversal](documentacion/sistema/auditoria.md)
- [Usuarios y perfiles](documentacion/sistema/usuarios.md)
- [Sucursales y asignaciones](documentacion/sistema/sucursales.md)
- [Configuración del negocio](documentacion/sistema/configuracion.md)
- [Proveedores e historial de ingresos](documentacion/sistema/proveedores.md)
- [Compras, recepción y lotes](documentacion/sistema/compras.md)
- [Inventario por sucursal, ajustes y conteos iniciales](documentacion/sistema/inventario.md)
- [Precios, márgenes y ajustes masivos](documentacion/sistema/precios.md)
- [Cajas y sesiones de caja](documentacion/sistema/cajas.md)
- [Ventas: consulta, cálculo previo y confirmación](documentacion/sistema/ventas.md)
- [Interfaz administrativa](documentacion/sistema/interfaz.md)
- [Estructura técnica](documentacion/sistema/estructura.md)
- [Infraestructura y conexiones](documentacion/sistema/infraestructura.md)
- [Plan de pruebas](documentacion/sistema/plan_pruebas.md)

## Trabajo de desarrollo

Las reglas de trabajo y el plan de entregas guían el desarrollo. Registrar cada funcionalidad implementada en la documentación del sistema. [Reglas para agentes](AGENTS.md) · [Plan de entregas](documentacion/analisis/plan_entregas.md).

## Base técnica local (Node.js + Fastify + React)

El monolito modular vive en `aplicacion/servidor` y `aplicacion/interfaz`. Usa npm workspaces y un lockfile reproducible. La interfaz administrativa cubre acceso, cuentas, perfiles, permisos, sucursales, configuración, proveedores e historial de ingresos, compras con adjuntos privados, inventario con existencias, lotes, movimientos, stock mínimo, ajustes y conteos iniciales, y cajas con sesiones, movimientos manuales, resumen por medio, arqueos y cierre. La API incorpora además precios generales y locales, historial, sugerencias por margen y ajustes masivos con vista previa, y ventas con consulta operativa de artículos, cálculo previo valorizado, confirmación transaccional idempotente, pagos y movimientos de caja vinculados. Las devoluciones, los comprobantes y las pantallas de productos, precios, ventas y comprobantes quedan pendientes. [Uso y pruebas de la interfaz](documentacion/sistema/interfaz.md) · [Compras, lotes y adjuntos](documentacion/sistema/compras.md) · [Inventario y conteos](documentacion/sistema/inventario.md) · [Precios y ajustes masivos](documentacion/sistema/precios.md) · [Cajas y sesiones](documentacion/sistema/cajas.md) · [Ventas, cálculo previo y confirmación](documentacion/sistema/ventas.md).

### Requisitos

- Node.js >= 20.19 (comprobado con Node 26.14.0).
- npm >= 10 (comprobado con npm 11.21.3).

### Instalación

Desde la raíz del repositorio:

```sh
npm install
```

### Configuración local

- Servidor: copiar `aplicacion/servidor/.env.example` como `aplicacion/servidor/.env` solo si se necesita cambiar puerto, host, origen, almacenamiento o procesamiento de imágenes. Valores predeterminados: `PUERTO_SERVIDOR=3001`, `HOST_SERVIDOR=127.0.0.1`, `ORIGEN_INTERFAZ=http://127.0.0.1:5173`, `FERRETERIA_ADJUNTOS_DIR=almacenamiento-privado/adjuntos-compra`, `FERRETERIA_PROCESADOR_IMAGENES=sharp`, `FERRETERIA_IMAGENES_TIEMPO_MAXIMO_MS=20000` y `FERRETERIA_INTERFAZ_DIR` sin definir (ruta opcional al build de React para que Fastify lo publique en el mismo origen). El directorio de adjuntos queda fuera de `aplicacion/interfaz`, excluido por Git y debe incluirse en el respaldo junto con MariaDB. En Linux x86_64 sin SSE4.1/SSE4.2/AVX usar `FERRETERIA_PROCESADOR_IMAGENES=imagemagick` e instalar el paquete `imagemagick`; la [infraestructura](documentacion/sistema/infraestructura.md#procesador-de-imágenes-en-antix) detalla los comandos y el preflight de despliegue.
- Interfaz: `aplicacion/interfaz/.env.example` muestra el ajuste opcional `VITE_API_ORIGEN`. Los valores predeterminados usan la API local en desarrollo y el mismo origen en producción.
- La comprobación de MariaDB usa el `.env.local` privado de la raíz y requiere el túnel autorizado. La salud general de Fastify está disponible con la configuración HTTP predeterminada. [API base](documentacion/sistema/api.md).

### Ejecución en desarrollo

En dos terminales, desde la raíz:

```sh
npm run desarrollo:servidor
npm run desarrollo:interfaz
```

- API de salud (Fastify): http://127.0.0.1:3001/api/salud
- Interfaz (Vite): http://127.0.0.1:5173/

### Compilación y pruebas

```sh
npm run compilar
npm run pruebas
```

También existen variantes por workspace: `compilar:servidor`, `compilar:interfaz`, `pruebas:servidor`, `pruebas:interfaz`.

La prueba E2E usa Chromium de Playwright y una instancia nueva de MariaDB con el esquema consolidado. Desde Windows con XAMPP, indicar la carpeta de binarios de MariaDB. [Entorno, evidencia y capturas](documentacion/sistema/interfaz.md#pruebas-y-capturas).

```powershell
$env:FERRETERIA_PRUEBAS_MARIADB_BIN = 'F:\xampp\mysql\bin'
npm.cmd run pruebas:extremo-a-extremo
```

El script combinado `npm run desarrollo` levanta backend y frontend a la vez en Windows (usa concurrently) y se detiene con Ctrl+C.

### Despliegue en el servidor

El mecanismo versionado está en `despliegue/`. Publica el build de React desde Fastify con `FERRETERIA_INTERFAZ_DIR`, usa releases con activación atómica, verifica salud, versión, commit, MariaDB, índice y assets, y conserva la versión anterior para revertir sin tocar la base ni los adjuntos:

```sh
bash despliegue/desplegar.sh
bash despliegue/revertir.sh
```

La primera adopción, los envoltorios de `/home/dogo/bin` y las comprobaciones públicas están en [infraestructura y actualizaciones](documentacion/sistema/infraestructura.md#actualizaciones).

Detalle de estructura y versiones: [documentacion/sistema/estructura.md](documentacion/sistema/estructura.md).

## Puente PHP legado

El puente PHP existente (`index.php`, `servidor-router.php`, `api/health.php` e `infraestructura/conexion_base.php`) se conserva como legado y no forma parte de la publicación React/Fastify actual. No usar su arranque histórico para desplegar ni actualizar la aplicación; `/api/health.php` respondió HTTP 404 en la URL pública.

La API vigente se comprueba en `/api/v1/salud` y `/api/v1/salud/base-datos`. El procedimiento de actualización, la configuración privada, el túnel y las verificaciones están en [infraestructura y actualizaciones](documentacion/sistema/infraestructura.md#actualizaciones).
