# Plan de pruebas y aceptación

Casos previstos del maestro 0.4. Usar un entorno aislado, datos de prueba y cuentas autorizadas. Vitest cubre reglas e integración de API y base de datos. Playwright cubre los recorridos de usuario. Lector, impresora y cámara se validan con hardware real cuando corresponde.

Registrar por ejecución responsable, fecha, versión o commit, caso, resultado esperado, resultado observado y evidencia sin secretos. Las [pruebas de integridad SQL ejecutadas](base_datos.md#pruebas-ejecutadas) cubren la estructura inicial y la actualización sobre historial simulado. El 15/12/2026 se completó `MIG-01` sobre el historial real y se comprobó la restauración SQL de `RES-01` en una instancia aislada. Quedan pendientes los casos de los módulos por implementar y la recuperación integral en otro servidor. [Evidencia de instalación](base_datos.md#instalación-en-dogoantix).

El 21/12/2026 se completó la validación de integración pendiente contra `ferreteria_mya` en `dogoantix` a través del túnel habitual, con versión `0.0.03` y commit `d252622`, sobre el estado previo a la aplicación de `006`. Se reutilizaron las pruebas aisladas ya acreditadas y solo se verificaron contra la base compartida la salud de la API, el ingreso de preparación, el cambio de sucursal y el cierre de sesión. El cambio de sede conservó la sesión, el inicio y el límite absoluto, registró la nueva sede y el evento de auditoría con la sede anterior; el cierre revocó la sesión, limpió la cookie y dejó el contexto en HTTP 401. Ese mismo día se aplicó y verificó `006_crear_inventario.sql` en la base compartida: 31 tablas InnoDB, 13 disparadores, 27 permisos, 15 concesiones y tres unidades. [Evidencia de integración](base_datos.md#integración-con-la-base-compartida) y [estado del esquema](base_datos.md#instalación-en-dogoantix).

## Base segura

La implementación de HU-01 verificó `ACC-01` y la parte de sesiones independientes y revocación de `ACC-04` en MariaDB local aislada. También comprobó el rechazo de una sucursal ajena al iniciar sesión. [Pruebas de autenticación](autenticacion.md#pruebas-locales).

El motor de permisos verificó `ACC-02`, `ACC-03`, el rechazo de escalamiento de `ACC-06` dentro de la administración reservada y el registro de cambios de permisos de `AUD-00`. La API de administración verificó `SED-01`, `ACC-05` con escrituras concurrentes, `CFG-01` con control de versiones y `AUD-00` con reversión de escrituras ante fallos. Las pruebas ampliaron `ACC-04` con revocaciones por desactivación, cambios de credenciales y retiro de asignación. [Pruebas de usuarios](usuarios.md#integridad-errores-y-pruebas) y [pruebas de sucursales y configuración](sucursales.md#errores-y-pruebas).

| Caso | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| ACC-01 | Login válido e inválido, logout, sesión expirada | Identidad correcta, rechazo genérico, revocación efectiva |
| ACC-02 | Usuario sin permiso llama API directa de costos/administración | 403 o recurso no visible. Ningún dato sensible |
| ACC-03 | Concesión individual sobre perfil que deniega, denegación individual sobre perfil que concede y retiro de permiso durante la sesión | Aplicar primero la regla individual y denegar si faltan ambas. Mantener las acciones reservadas al Administrador y hacer efectivo el retiro en la petición siguiente. |
| SED-01 | Empleado A solicita B sin permiso. Autorizado cambia sede | Rechazo del primero. Segundo opera solo en sede activa |
| ACC-04 | Dos sesiones PC/celular, revocar una y cambiar permiso | Cada sesión se identifica por separado. Revocar una sesión y retirar un permiso según la política acordada. RNF-04 y RF-USR-04. |
| ACC-05 | Intentar desactivar o degradar al último administrador operativo, o quitar su acceso a una sede activa | HTTP 409 y reversión de la escritura que dejaría al sistema sin administrador operativo. D-02 y D-03. |
| ACC-06 | Operador delegado intenta concederse o conceder privilegios que no puede administrar | Rechazo en API y registro de cambios, sujeto a ratificación de la política de delegación. D-02. |
| AUD-00 | Alta o cambio de permisos, sede o configuración | El registro base identifica actor, fecha, sede cuando corresponde y referencia, sin secretos. RF-USR-06 y D-07/D-13. |
| CFG-01 | Cambiar configuración por sede con la versión vigente, repetir con una versión anterior e invocar sin permiso | Cambio autorizado auditado, versión desactualizada rechazada con 409 y ámbito ajeno rechazado con 403. D-13. |
| MIG-01 | Restaurar esquema aislado y aplicar línea base aprobada | Instalación limpia y actualización controlada en una base aislada, según línea base aprobada. Los registros históricos se conservan. RNF-05/06/07. |

## Catálogo e inventario

La validación de `006` en MariaDB 10.4.32 aislada cubrió instalación limpia y actualización, deduplicación concurrente de código, conversiones, integridad por sede, conciliación inicial, costeo, movimientos, precios y metadatos de adjuntos a nivel SQL. Los recorridos de interfaz, el lector y la cámara se comprobarán cuando estén implementados sus módulos. [Pruebas de inventario](base_datos.md#instalación-y-actualización-de-inventario).

La API de proveedores y su historial de ingresos se probó en MariaDB 10.4.32 aislada con tres casos: CRUD y filtros, reversión ante fallo de auditoría e historial por proveedor, sucursal y fechas con control de `compras.consultar` y `costos.consultar`. [Evidencia de proveedores](proveedores.md#errores-y-pruebas).

La API de compras y lotes se probó en MariaDB 10.4.32 aislada con cinco casos: recepción con conversiones exactas, costos, lotes, movimientos y auditoría; ocultamiento de costos según `costos.consultar`; idempotencia por cuerpo y cabecera, conflictos y concurrencia; filtros por sucursal, proveedor, fechas y paginación; y reversión completa ante fallo de auditoría. La recepción cubre la parte de ingreso de `INV-01`.

La API de inventario se probó en MariaDB 10.4.32 aislada con seis casos: existencias por sucursal, búsqueda, mínimos, auditoría del mínimo y consulta externa condicionada por permiso, asignación y configuración; ajustes por lote con validaciones, saldos, movimientos, auditoría, idempotencia y conflictos; concurrencia e idempotencia con reversión ante fallo de auditoría; conteos pendientes y conciliación con `carga_inicial`, incluida la compra, el lote, el movimiento, el stock y los conflictos de datos documentados; ocultamiento de costos; y reversión completa de la conciliación ante fallo de auditoría. Cubre la parte de ajuste de `INV-01`. [Evidencia de compras](compras.md#errores-y-pruebas) y [evidencia de inventario](inventario.md#errores-y-pruebas).

La API de precios se probó en MariaDB 10.4.32 aislada con tres casos en `aplicacion/servidor/src/modulos/precios/precios.test.ts`: listado y edición general y local con versiones, nulos, no-op, retiro, historial, auditoría y aislamiento por sede; sugerencias con último costo confirmado, margen local o general, permisos expresos y redondeo hacia arriba; y ajustes masivos con filtros de categoría, marca y ámbito, validaciones, vista previa, confirmación transaccional, idempotencia por cuerpo y cabecera, concurrencia con la misma clave y con claves distintas, reconstrucción del resultado, redondeo sin cambio omitido y reversión ante huella o versión vencida. El 21/12/2026 la suite completa del servidor aprobó 92 pruebas. [Evidencia de precios](precios.md#pruebas).

La API de adjuntos privados de compra se probó en MariaDB 10.4.32 aislada con cinco casos en `aplicacion/servidor/src/modulos/compras/adjuntos.test.ts`: dos pruebas de procesamiento de imágenes y tres de integración. Verificó JPEG, PNG y WebP, orientación y eliminación de metadatos, rechazo de tipo incoherente, animación, daño y límites de tamaño y dimensiones, carga exacta de 10 MiB, permisos de carga, consulta y descarga, aislamiento por sede, auditoría sin secretos, integridad por hash, rechazo de archivo alterado y reversión transaccional ante fallo de almacenamiento. El 21/12/2026 la suite completa del servidor aprobó 98 pruebas, incluidas las cinco de adjuntos y la validación de `FERRETERIA_ADJUNTOS_DIR`. [Evidencia de compras y adjuntos](compras.md#errores-y-pruebas).

El 25/12/2026 se agregó la prueba del procesador alternativo: muestras estáticas en `muestras-imagenes.ts`, validación de páginas/píxeles, tiempo máximo, preflight y ejecución de cada motor disponible. En Windows con `sharp` las pruebas focalizadas de `configuracion.test.ts` y `adjuntos.test.ts` aprobaron 25 casos y omitieron 3 de integración sin MariaDB; la suite completa del servidor aprobó 56 casos y omitió 73 por la misma ausencia de base aislada, y el preflight con `imagemagick` sin binarios devolvió error explícito. La ejecución real con ImageMagick, las integraciones con MariaDB y el despliegue en antiX quedan pendientes en el entorno autorizado.

| Caso | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| CAT-01 | Escanear código conocido y desconocido. Repetir alta | Reutiliza variante. Código ambiguo rechazado. No duplica |
| CAT-02 | Caja de 12 unidades, fracciones y redondeo | Conversiones exactas según regla aprobada. Unidades coherentes |
| INV-01 | Ingreso repetido con misma clave. Ajuste autorizado | Una entrada. Saldo y costo por lote concilian. Evento registrado. La recepción y los ajustes trazables están cubiertos en API. |
| PRE-01 | Precio general y excepción B. Ajuste masivo confirmado | A conserva precio general, B excepción. Venta anterior no cambia. La API de precios cubre la edición, el retiro, el ajuste general y local y la conservación de la excepción; la venta queda pendiente. |
| PROV-01 | Consultar ingresos de proveedor por sede | Historial disponible sin funciones de deuda, RF-COM-01/02, D-10 |

## Ventas y caja

| Caso | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| SED-02 | Cambiar sede con carrito/caja incompatible | Mantener las operaciones aisladas por sucursal y aplicar la política de cambio de sede aprobada. |
| INV-02 | Dos usuarios compran última unidad al mismo tiempo | Una confirma, otra recibe conflicto. Stock nunca negativo |
| INV-03 | Dos lotes $100 y $150, precio vigente $300 | Salida de lote seleccionado conserva costo real. Venta $300. Histórico intacto |
| VEN-01 | Carrito abierto. Escanear en modal consulta | Carrito idéntico antes/después. Modo venta restaurado |
| VEN-02 | Pago mixto, descuento autorizado, reintento | Total de pagos exacto. No duplica venta ni caja |
| VEN-03 | Forzar error tras descontar lote, antes de guardar pago | Rollback de todos los cambios. No confirma venta |
| CAJ-01 | Dos cajas en misma sede. Cerrar una mientras intenta cobrar | Caja identificada. Otra no afectada. Cierre y cobro no se intercalan |
| CAJ-02 | Apertura, ingreso/egreso, arqueo con diferencia y doble cierre | Conciliación por medio, motivo y responsable. No duplica cierre |
| DEV-01 | Venta de 5, devolver 2 y luego intentar 4 | Segundo exceso rechazado. Saldo original e importe preservados |
| DEV-02 | Repetir devolución. Producto dañado. Fallo de caja | Sin doble reintegro. El efecto sobre el stock vendible aplica la regla de reingreso acordada. Una falla revierte toda la operación. |
| CAJ-03 | Vendedor distinto del cobrador, pago combinado | Ambos identificados, medios exactos y caja de sede válida, RF-VEN-05/06 |
| DEV-03 | Solicitar, autorizar y ejecutar devolución parcial/total | Identidades y motivo registrados, cantidades e importe original preservados, RF-VEN-07/08 |

## Integración

| Caso | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| AUD-01 | Cambiar precio, permiso, registrar compra/venta/devolución | Actividad reproducible por actor/sede/fecha. Resumen concilia |
| ADJ-01 | Subir archivo inválido/grande, consultar imagen ajena | Rechazo validado. Sin acceso cruzado. Imagen privada válida. La API cubre carga, límites, procesamiento, autorización y descarga; la interfaz de compras y la vista de auditoría avanzada quedan pendientes. |
| RES-01 | Restaurar copia de prueba en instancia aislada | Conteos e integridad verificados. Servicio funcional. Tiempo registrado |
| DIS-01 | Lector USB, PC y celular. Comprobante interno. Impresión y cámara solo si se aprueba el medio/hardware. | Escaneo y flujo en PC y celular correctos. Comprobante interno legible. Impresión y cámara solo si se aprueba su alcance y se prueba el hardware. |
| FAL-01 | Caída de Internet/BD, timeout, reinicio | Sin confirmación falsa. Recuperar y consultar estado. Sin offline automático. Ejecutar protocolo manual y conciliar |
| REN-01 | 20.000+ variantes, 14 sesiones, tráfico de lectura y venta | Medir p95, errores, CPU/RAM/disco. Integridad intacta |
| CMP-01 | Confirmar venta de prueba y consultar el comprobante interno | Importes y referencias coinciden con la venta. Consultarlo nuevamente no duplica operaciones y la presentación identifica el documento como interno. |
| REP-01 | Comparar panel, reportes y auditoría simple/avanzada | Totales concilian y filtros de sede/permiso se aplican, RF-DAS-01–03, RF-USR-08/09 |
| CON-01 | Simular caída, aplicar protocolo manual y restablecer | Conciliar sin doble registro, RF-OFF-01, RNF-12 |
| POR-01 | Recuperar instalación en entorno separado | Aplicación, configuración, archivos y datos operativos, RNF-03/06 |

## Posterior o condicionado

| Caso | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| EXT-01 | Validar importación, remitos, promociones u offline únicamente si se aprueba su alcance. | Diseñar pruebas específicas al habilitar cada módulo. No cuentan como aceptación MVP |

## Carga y recuperación

- Escenario inicial propuesto para el piloto con más de 20.000 variantes, 14 sesiones y hasta 2.000 transacciones diarias como hipótesis por validar. Ejecutar 30 minutos sostenidos y ráfagas de 2 a 4 confirmaciones simultáneas.
- Umbrales propuestos para acordar: p95 de búsqueda y consulta en API de hasta 500 ms, confirmación de venta en API de hasta 2 s, cero duplicados, sobreventas y errores de integridad. Registrar p95, p99, errores, CPU, memoria, swap y latencia de disco.
- Frecuencia diaria de copia externa, RPO de 24 h y RTO de 4 h son propuestas iniciales. Medir la recuperación integral en otro servidor y ratificar objetivos según P-05.

La [matriz](../analisis/requerimientos.md) define los criterios por requisito y el [plan de entregas](../analisis/plan_entregas.md) los criterios de salida de cada incremento.
