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
- [Interfaz administrativa](documentacion/sistema/interfaz.md)
- [Estructura técnica](documentacion/sistema/estructura.md)
- [Infraestructura y conexiones](documentacion/sistema/infraestructura.md)
- [Plan de pruebas](documentacion/sistema/plan_pruebas.md)

## Trabajo de desarrollo

Las reglas de trabajo y el plan de entregas guían el desarrollo. Registrar cada funcionalidad implementada en la documentación del sistema. [Reglas para agentes](AGENTS.md) · [Plan de entregas](documentacion/analisis/plan_entregas.md).

## Base técnica local (Node.js + Fastify + React)

El monolito modular vive en `aplicacion/servidor` y `aplicacion/interfaz`. Usa npm workspaces y un lockfile reproducible. La interfaz administrativa cubre acceso, cuentas, perfiles, sucursales y configuración. La API incorpora proveedores, compras idempotentes con lotes, adjuntos privados opcionales para compras, existencias por sucursal, stock mínimo, ajustes trazables, conteos iniciales conciliables, precios generales y locales, historial, sugerencias por margen y ajustes masivos con vista previa; las pantallas de productos, compras, inventario, precios y ventas quedan pendientes. [Uso y pruebas de la interfaz](documentacion/sistema/interfaz.md) · [Compras, lotes y adjuntos](documentacion/sistema/compras.md) · [Inventario y conteos](documentacion/sistema/inventario.md) · [Precios y ajustes masivos](documentacion/sistema/precios.md).

### Requisitos

- Node.js >= 20.19 (comprobado con Node 26.14.0).
- npm >= 10 (comprobado con npm 11.21.3).

### Instalación

Desde la raíz del repositorio:

```sh
npm install
```

### Configuración local

- Servidor: copiar `aplicacion/servidor/.env.example` como `aplicacion/servidor/.env` solo si se necesita cambiar puerto, host, origen o almacenamiento. Valores predeterminados: `PUERTO_SERVIDOR=3001`, `HOST_SERVIDOR=127.0.0.1`, `ORIGEN_INTERFAZ=http://127.0.0.1:5173`, `FERRETERIA_ADJUNTOS_DIR=almacenamiento-privado/adjuntos-compra`. El directorio de adjuntos queda fuera de `aplicacion/interfaz`, excluido por Git y debe incluirse en el respaldo junto con MariaDB.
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

Detalle de estructura y versiones: [documentacion/sistema/estructura.md](documentacion/sistema/estructura.md).

## Comprobar el puente PHP existente

Usar las credenciales autorizadas y la [configuración privada local](documentacion/sistema/infraestructura.md#mariadb-y-acceso-de-desarrolladores). Desde la raíz, con PHP y PDO MySQL disponibles:

```sh
php -S 127.0.0.1:8082 servidor-router.php
```

Abrir `http://127.0.0.1:8082/`. `/api/health.php` comprueba MariaDB y `/VERSION` muestra la revisión desplegada. En el servidor usar el arranque existente. El puente se conserva hasta aprobar y verificar su transición.
